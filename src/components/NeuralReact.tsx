/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'
import { createSeededRandom, DUEL_LEVEL, type RandomSource } from '../lib/mathQuestions'
import { generateNeuralReactTrial, reactionScore } from '../lib/neuralReactTrial'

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
  duelSeed?: number
  onDuelProgress?: (progress: { solved: number; mistakes: number; score: number }) => void
}

type State =
  'WAITING' | 'READY' | 'DECOY' | 'RESULTS' | 'TOO_EARLY' | 'DECOY_RESISTED' | 'DECOY_FAILED'

export default function NeuralReact({
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
  duelSeed,
  onDuelProgress,
}: NeuralReactProps) {
  const isDuel = typeof duelSeed === 'number'
  const [adaptiveLevel, setAdaptiveLevel] = useState(() =>
    isDuel ? DUEL_LEVEL : initialAdaptiveLevel,
  )
  const [gameState, setGameState] = useState<State>('WAITING')
  const [reactionTime, setReactionTime] = useState<number | null>(null)
  const [attempts, setAttempts] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [cleanStreak, setCleanStreak] = useState(0)
  const [startTime] = useState(Date.now())
  const [timeLeft, setTimeLeft] = useState(() => (isDuel ? 60 : 0))
  const [solvedCount, setSolvedCount] = useState(0)
  const [score, setScore] = useState(0)
  const timerRef = useRef<number | null>(null)
  const decoyTimerRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)
  const solvedRef = useRef(0)
  const mistakesRef = useRef(0)
  const scoreRef = useRef(0)
  const reactionTimesRef = useRef<number[]>([])
  const finishedRef = useRef(false)
  const rngRef = useRef<RandomSource>(
    typeof duelSeed === 'number' ? createSeededRandom(duelSeed) : Math.random,
  )

  const clearAllTimers = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (decoyTimerRef.current) clearTimeout(decoyTimerRef.current)
  }, [])

  const startTest = useCallback(
    (levelOverride?: number) => {
      clearAllTimers()
      if (finishedRef.current) return
      const lv = isDuel ? DUEL_LEVEL : (levelOverride ?? adaptiveLevel)
      setGameState('WAITING')
      setReactionTime(null)
      const trial = generateNeuralReactTrial(lv, rngRef.current)

      timerRef.current = window.setTimeout(() => {
        if (finishedRef.current) return
        if (trial.isDecoy) {
          setGameState('DECOY')
          decoyTimerRef.current = window.setTimeout(() => {
            if (finishedRef.current) return
            audio.playCorrect()
            solvedRef.current += 1
            setSolvedCount(solvedRef.current)
            const nextLv = isDuel ? DUEL_LEVEL : Math.min(20, lv + 1)
            if (!isDuel) setAdaptiveLevel(nextLv)
            setCleanStreak((s) => {
              const ns = s + 1
              onLiveProgress?.({ adaptiveLevel: nextLv, streak: ns })
              return ns
            })
            if (isDuel) {
              onDuelProgress?.({
                solved: solvedRef.current,
                mistakes: mistakesRef.current,
                score: scoreRef.current,
              })
            }
            setGameState('DECOY_RESISTED')
            timerRef.current = window.setTimeout(() => startTest(nextLv), 900)
          }, 1250)
        } else {
          setGameState('READY')
          startTimeRef.current = Date.now()
        }
      }, trial.delayMs)
    },
    [adaptiveLevel, isDuel, onLiveProgress, onDuelProgress, clearAllTimers],
  )

  useEffect(() => {
    startTest(initialAdaptiveLevel)
    return () => clearAllTimers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!isDuel) return
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          return 0
        }
        if (prev <= 5) audio.playTick()
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isDuel])

  useEffect(() => {
    if (!isDuel || timeLeft > 0 || finishedRef.current) return
    finishedRef.current = true
    clearAllTimers()
    audio.playComplete()
    const total = solvedRef.current + mistakesRef.current
    const accuracy = total > 0 ? solvedRef.current / total : 0
    onFinish(scoreRef.current, accuracy, Date.now() - startTime, DUEL_LEVEL)
  }, [isDuel, timeLeft, clearAllTimers, onFinish, startTime])

  const handleClick = () => {
    if (finishedRef.current) return
    if (gameState === 'WAITING') {
      clearAllTimers()
      setGameState('TOO_EARLY')
      mistakesRef.current += 1
      setMistakes(mistakesRef.current)
      setCleanStreak(0)
      audio.playWrong()
      const nextLv = isDuel ? DUEL_LEVEL : Math.max(1, adaptiveLevel - 1)
      if (!isDuel) setAdaptiveLevel(nextLv)
      if (isDuel) {
        onDuelProgress?.({
          solved: solvedRef.current,
          mistakes: mistakesRef.current,
          score: scoreRef.current,
        })
      }
      timerRef.current = window.setTimeout(() => startTest(nextLv), 1100)
    } else if (gameState === 'DECOY') {
      clearAllTimers()
      setGameState('DECOY_FAILED')
      mistakesRef.current += 1
      setMistakes(mistakesRef.current)
      setCleanStreak(0)
      audio.playWrong()
      const nextLv = isDuel ? DUEL_LEVEL : Math.max(1, adaptiveLevel - 1)
      if (!isDuel) setAdaptiveLevel(nextLv)
      if (isDuel) {
        onDuelProgress?.({
          solved: solvedRef.current,
          mistakes: mistakesRef.current,
          score: scoreRef.current,
        })
      }
      timerRef.current = window.setTimeout(() => startTest(nextLv), 1100)
    } else if (gameState === 'READY') {
      const time = Date.now() - startTimeRef.current
      setReactionTime(time)
      const nextAttempts = [...attempts, time]
      setAttempts(nextAttempts)
      reactionTimesRef.current = [...reactionTimesRef.current, time]
      setGameState('RESULTS')
      audio.playCorrect()

      let nextLv = adaptiveLevel
      if (!isDuel) {
        if (time < 290) {
          nextLv = Math.min(20, adaptiveLevel + 1)
          setAdaptiveLevel(nextLv)
        } else if (time > 520) {
          nextLv = Math.max(1, adaptiveLevel - 1)
          setAdaptiveLevel(nextLv)
        }
      }

      const nextStreak = cleanStreak + 1
      setCleanStreak(nextStreak)
      onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })

      if (isDuel) {
        solvedRef.current += 1
        setSolvedCount(solvedRef.current)
        scoreRef.current = reactionScore(reactionTimesRef.current)
        setScore(scoreRef.current)
        onDuelProgress?.({
          solved: solvedRef.current,
          mistakes: mistakesRef.current,
          score: scoreRef.current,
        })
        timerRef.current = window.setTimeout(() => startTest(DUEL_LEVEL), 1100)
        return
      }

      if (nextAttempts.length >= 5) {
        const avg = nextAttempts.reduce((a, b) => a + b, 0) / nextAttempts.length
        const finalScore = Math.max(100, Math.floor(1000 - avg))
        const totalEvents = nextAttempts.length + mistakes
        const accuracy = totalEvents > 0 ? nextAttempts.length / totalEvents : 1
        const totalElapsed = Date.now() - startTime
        timerRef.current = window.setTimeout(() => {
          audio.playComplete()
          onFinish(finalScore, accuracy, totalElapsed, nextLv)
        }, 900)
      } else {
        timerRef.current = window.setTimeout(() => startTest(nextLv), 1100)
      }
    }
  }

  return (
    <div className="flex flex-col items-center max-w-md mx-auto w-full h-[22rem] sm:h-[26rem]">
      <div className="w-full flex flex-col gap-2 mb-4 sm:mb-6">
        <div className="flex justify-between items-center gap-2">
          {isDuel ? (
            <div className="flex flex-col gap-1">
              <div className="bg-black text-white px-3 py-1.5 border-2 border-black rounded-lg shadow-[3px_3px_0_0_#2563eb] flex items-center gap-2">
                <IconMap.Timer size={14} className="text-brand-gold" />
                <span className="font-black text-lg italic tabular-nums">{timeLeft}s</span>
              </div>
              <div className="text-[9px] font-black uppercase text-brand-gold bg-black px-2 py-0.5 rounded border border-black flex items-center gap-1">
                <IconMap.Zap size={10} />
                Duelo 1v1
              </div>
            </div>
          ) : (
            <h4 className="text-base sm:text-lg font-black uppercase tracking-tight">
              Tentativa {Math.min(5, attempts.length + 1)} de 5
            </h4>
          )}

          <div className="flex items-center gap-2">
            {isDuel && (
              <div className="bg-brand-orange border-4 border-black px-2.5 py-1 rounded-lg">
                <span className="font-black text-sm text-white tabular-nums">{score} pts</span>
              </div>
            )}
            <div className="bg-brand-gold border-4 border-black px-3 py-1 rounded-lg flex items-center gap-1.5">
              <IconMap.Activity size={14} />
              <span className="font-black text-xs uppercase tabular-nums">Nv. {adaptiveLevel}</span>
            </div>
          </div>
        </div>
        {isDuel && (
          <div className="text-[10px] font-black uppercase text-gray-600 tracking-wider">
            Acertos: {solvedCount}
          </div>
        )}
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

      {!isDuel && (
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
      )}
    </div>
  )
}
