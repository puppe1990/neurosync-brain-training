/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'

interface NeuralReactProps {
  difficulty?: Difficulty
  initialAdaptiveLevel?: number
  onLiveProgress?: (info: { adaptiveLevel: number; streak?: number }) => void
  onFinish: (
    score: number,
    accuracy: number,
    timeSpent: number,
    finalAdaptiveLevel?: number,
  ) => void
}

type State =
  'WAITING' | 'READY' | 'DECOY' | 'RESULTS' | 'TOO_EARLY' | 'DECOY_RESISTED' | 'DECOY_FAILED'

export default function NeuralReact({
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
}: NeuralReactProps) {
  const [adaptiveLevel, setAdaptiveLevel] = useState(initialAdaptiveLevel)
  const [gameState, setGameState] = useState<State>('WAITING')
  const [reactionTime, setReactionTime] = useState<number | null>(null)
  const [attempts, setAttempts] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [cleanStreak, setCleanStreak] = useState(0)
  const [startTime] = useState(Date.now())
  const timerRef = useRef<number | null>(null)
  const decoyTimerRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)

  const clearAllTimers = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (decoyTimerRef.current) clearTimeout(decoyTimerRef.current)
  }

  const startTest = useCallback(
    (levelOverride?: number) => {
      clearAllTimers()
      const lv = levelOverride ?? adaptiveLevel
      setGameState('WAITING')
      setReactionTime(null)
      const delay = Math.max(800, 1100 + Math.random() * Math.max(1200, 2800 - lv * 70))

      // At adaptive level >= 4, 35% chance to show an inhibitory control decoy signal
      const isDecoy = lv >= 4 && Math.random() < 0.35

      timerRef.current = window.setTimeout(() => {
        if (isDecoy) {
          setGameState('DECOY')
          decoyTimerRef.current = window.setTimeout(() => {
            audio.playCorrect()
            const nextLv = Math.min(20, lv + 1)
            setAdaptiveLevel(nextLv)
            setCleanStreak((s) => {
              const ns = s + 1
              onLiveProgress?.({ adaptiveLevel: nextLv, streak: ns })
              return ns
            })
            setGameState('DECOY_RESISTED')
            timerRef.current = window.setTimeout(() => startTest(nextLv), 900)
          }, 1250)
        } else {
          setGameState('READY')
          startTimeRef.current = Date.now()
        }
      }, delay)
    },
    [adaptiveLevel, onLiveProgress],
  )

  useEffect(() => {
    startTest(initialAdaptiveLevel)
    return () => clearAllTimers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleClick = () => {
    if (gameState === 'WAITING') {
      clearAllTimers()
      setGameState('TOO_EARLY')
      setMistakes((m) => m + 1)
      setCleanStreak(0)
      const nextLv = Math.max(1, adaptiveLevel - 1)
      setAdaptiveLevel(nextLv)
      audio.playWrong()
      timerRef.current = window.setTimeout(() => startTest(nextLv), 1100)
    } else if (gameState === 'DECOY') {
      clearAllTimers()
      setGameState('DECOY_FAILED')
      setMistakes((m) => m + 1)
      setCleanStreak(0)
      const nextLv = Math.max(1, adaptiveLevel - 1)
      setAdaptiveLevel(nextLv)
      audio.playWrong()
      timerRef.current = window.setTimeout(() => startTest(nextLv), 1100)
    } else if (gameState === 'READY') {
      const time = Date.now() - startTimeRef.current
      setReactionTime(time)
      const nextAttempts = [...attempts, time]
      setAttempts(nextAttempts)
      setGameState('RESULTS')
      audio.playCorrect()

      let nextLv = adaptiveLevel
      if (time < 290) {
        nextLv = Math.min(20, adaptiveLevel + 1)
        setAdaptiveLevel(nextLv)
      } else if (time > 520) {
        nextLv = Math.max(1, adaptiveLevel - 1)
        setAdaptiveLevel(nextLv)
      }

      const nextStreak = cleanStreak + 1
      setCleanStreak(nextStreak)
      onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })

      if (nextAttempts.length >= 5) {
        const avg = nextAttempts.reduce((a, b) => a + b, 0) / nextAttempts.length
        const score = Math.max(100, Math.floor(1000 - avg))
        const totalEvents = nextAttempts.length + mistakes
        const accuracy = totalEvents > 0 ? nextAttempts.length / totalEvents : 1
        const totalElapsed = Date.now() - startTime
        timerRef.current = window.setTimeout(() => {
          audio.playComplete()
          onFinish(score, accuracy, totalElapsed, nextLv)
        }, 900)
      } else {
        timerRef.current = window.setTimeout(() => startTest(nextLv), 1100)
      }
    }
  }

  return (
    <div className="flex flex-col items-center max-w-md mx-auto w-full h-[22rem] sm:h-[26rem]">
      <div className="w-full flex justify-between items-center mb-4 sm:mb-6 gap-2">
        <h4 className="text-base sm:text-lg font-black uppercase tracking-tight">
          Tentativa {Math.min(5, attempts.length + 1)} de 5
        </h4>
        <div className="bg-brand-gold border-4 border-black px-3 py-1 rounded-lg flex items-center gap-1.5">
          <IconMap.Activity size={14} />
          <span className="font-black text-xs uppercase tabular-nums">Nv. {adaptiveLevel}</span>
        </div>
      </div>

      <motion.button
        onClick={handleClick}
        whileTap={{ scale: 0.98 }}
        className={`w-full flex-1 border-8 border-black rounded-3xl flex flex-col items-center justify-center p-6 transition-colors shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] active:translate-y-[4px] active:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] ${
          gameState === 'WAITING'
            ? 'bg-brand-orange'
            : gameState === 'READY'
              ? 'bg-brand-green'
              : gameState === 'DECOY'
                ? 'bg-purple-600'
                : gameState === 'DECOY_RESISTED'
                  ? 'bg-brand-blue'
                  : gameState === 'TOO_EARLY' || gameState === 'DECOY_FAILED'
                    ? 'bg-red-500'
                    : 'bg-brand-blue'
        }`}
      >
        <span className="text-2xl sm:text-4xl font-black text-white uppercase italic text-balance">
          {gameState === 'WAITING' && 'ESPERE O VERDE...'}
          {gameState === 'READY' && 'CLIQUE AGORA!'}
          {gameState === 'DECOY' && 'SINAL FALSO — NÃO CLIQUE!'}
          {gameState === 'DECOY_RESISTED' && 'CONTROLE PERFEITO!'}
          {gameState === 'DECOY_FAILED' && 'CAIU NA ARMADILHA!'}
          {gameState === 'TOO_EARLY' && 'MUITO CEDO!'}
          {gameState === 'RESULTS' && reactionTime && `${reactionTime}ms`}
        </span>
        {gameState === 'WAITING' && adaptiveLevel >= 4 && (
          <span className="mt-3 text-xs font-black uppercase text-white/90">
            Cuidado com sinais roxos falsos
          </span>
        )}
      </motion.button>

      <div className="mt-6 flex gap-2">
        {Array(5)
          .fill(0)
          .map((_, i) => (
            <div
              key={i}
              className={`w-4 h-4 border-2 border-black rounded-full ${
                i < attempts.length ? 'bg-black' : 'bg-gray-200'
              }`}
            />
          ))}
      </div>
    </div>
  )
}
