/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'

interface GridMemoryProps {
  difficulty: Difficulty
  initialAdaptiveLevel?: number
  onLiveProgress?: (info: { adaptiveLevel: number; streak?: number }) => void
  onFinish: (
    score: number,
    accuracy: number,
    timeSpent: number,
    finalAdaptiveLevel?: number,
  ) => void
}

type GameState = 'MEMORIZE' | 'PLAY' | 'FEEDBACK'

export default function GridMemory({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
}: GridMemoryProps) {
  const [level, setLevel] = useState(initialAdaptiveLevel)
  const [sequence, setSequence] = useState<number[]>([])
  const [userSelection, setUserSelection] = useState<number[]>([])
  const [gameState, setGameState] = useState<GameState>('MEMORIZE')
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [streak, setStreak] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [timeLeft, setTimeLeft] = useState(
    difficulty === 'EASY' ? 75 : difficulty === 'HARD' ? 45 : difficulty === 'CHAMPION' ? 35 : 55,
  )
  const [startTime] = useState(Date.now())
  const [levelStartTime, setLevelStartTime] = useState(0)
  const timerHandleRef = useRef<number | null>(null)
  const finishedRef = useRef(false)

  const gridSide = level <= 2 ? 3 : level <= 10 ? 4 : 5
  const totalCells = gridSide * gridSide

  const startRound = useCallback((targetLevel: number) => {
    if (timerHandleRef.current) clearTimeout(timerHandleRef.current)

    const side = targetLevel <= 2 ? 3 : targetLevel <= 10 ? 4 : 5
    const cells = side * side
    const targetCount = Math.min(cells - 2, Math.max(3, 2 + Math.ceil(targetLevel * 0.6)))

    const newSequence: number[] = []
    while (newSequence.length < targetCount) {
      const idx = Math.floor(Math.random() * cells)
      if (!newSequence.includes(idx)) newSequence.push(idx)
    }

    setSequence(newSequence)
    setUserSelection([])
    setGameState('MEMORIZE')

    const memorizeMs = Math.max(900, 2100 - targetLevel * 55 + targetCount * 80)
    timerHandleRef.current = window.setTimeout(() => {
      setGameState('PLAY')
      setLevelStartTime(Date.now())
    }, memorizeMs)
  }, [])

  useEffect(() => {
    startRound(initialAdaptiveLevel)
    return () => {
      if (timerHandleRef.current) clearTimeout(timerHandleRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true
      audio.playComplete()
      const accuracy = attempts > 0 ? hits / attempts : 0
      onFinish(score, accuracy, Date.now() - startTime, level)
      return
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 5 && t > 1) audio.playTick()
        return Math.max(0, t - 1)
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [timeLeft, onFinish, score, hits, attempts, startTime, level])

  const handleTileClick = (idx: number) => {
    if (gameState !== 'PLAY' || userSelection.includes(idx) || finishedRef.current) return

    setAttempts((a) => a + 1)

    if (sequence.includes(idx)) {
      audio.playCorrect()
      setHits((h) => h + 1)
      const nextStreak = streak + 1
      setStreak(nextStreak)
      const nextSelection = [...userSelection, idx]
      setUserSelection(nextSelection)

      if (nextSelection.length === sequence.length) {
        const timeTaken = Date.now() - levelStartTime
        const isFast = timeTaken < 1400 + sequence.length * 180
        const jump = isFast ? 2 : 1
        const nextLv = Math.min(20, level + jump)

        setScore((s) => s + level * 15 * jump)
        setLevel(nextLv)
        onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })
        setGameState('FEEDBACK')
        timerHandleRef.current = window.setTimeout(() => {
          startRound(nextLv)
        }, 350)
      } else {
        onLiveProgress?.({ adaptiveLevel: level, streak: nextStreak })
      }
    } else {
      audio.playWrong()
      setStreak(0)
      setGameState('FEEDBACK')
      const nextLv = Math.max(1, level - 1)
      setLevel(nextLv)
      timerHandleRef.current = window.setTimeout(() => {
        startRound(nextLv)
      }, 950)
    }
  }

  return (
    <div className="flex flex-col items-center max-w-sm mx-auto w-full">
      <div className="w-full flex justify-between items-center mb-4 sm:mb-6 gap-2">
        <div className="bg-black text-white px-3 py-1.5 sm:px-4 sm:py-2 border-2 border-black rounded-lg shadow-[3px_3px_0_0_#2563eb] sm:shadow-[4px_4px_0_0_#2563eb]">
          <div className="flex items-center gap-2">
            <IconMap.Timer size={14} className="text-brand-gold" />
            <span className="font-black text-lg sm:text-xl italic tabular-nums">{timeLeft}s</span>
          </div>
        </div>

        <div className="bg-brand-gold border-[3px] sm:border-4 border-black px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-center">
          <span className="block text-[9px] font-black uppercase leading-none text-black/70">
            Adaptativo
          </span>
          <span className="font-black text-xs sm:text-base tabular-nums">
            Nv. {level} · {gridSide}×{gridSide}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black opacity-50 uppercase tracking-widest">
            Pontos
          </span>
          <span className="font-black text-xl sm:text-2xl text-brand-blue tabular-nums">
            {score}
          </span>
        </div>
      </div>

      <div className="text-center mb-4 sm:mb-6 min-h-9 flex items-center justify-center font-black text-[11px] sm:text-sm tracking-wider sm:tracking-widest text-gray-900 border-b-4 border-black w-full uppercase">
        {gameState === 'MEMORIZE' && (
          <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
            FOCO NO PADRÃO ({sequence.length} BLOCOS)
          </motion.span>
        )}
        {gameState === 'PLAY' && (
          <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
            RECUPERE O PADRÃO
          </motion.span>
        )}
        {gameState === 'FEEDBACK' && (
          <motion.span
            className={
              userSelection.length === sequence.length ? 'text-brand-green' : 'text-brand-red'
            }
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            {userSelection.length === sequence.length ? 'PADRÃO COMPLETO!' : 'SINAL PERDIDO!'}
          </motion.span>
        )}
      </div>

      <div
        className="grid gap-2 sm:gap-3 w-full aspect-square p-3 sm:p-5 bg-white border-4 border-black rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]"
        style={{ gridTemplateColumns: `repeat(${gridSide}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: totalCells }).map((_, i) => {
          const isHighlighted =
            sequence.includes(i) && (gameState === 'MEMORIZE' || gameState === 'FEEDBACK')
          const isSelected = userSelection.includes(i)

          return (
            <button
              key={i}
              onClick={() => handleTileClick(i)}
              disabled={gameState !== 'PLAY'}
              className={`
                aspect-square transition-all duration-150 border-2 border-black rounded-lg
                ${isHighlighted ? 'bg-brand-blue scale-95 shadow-none translate-y-1' : 'shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]'}
                ${isSelected ? 'bg-brand-green scale-95 shadow-none translate-y-1' : ''}
                ${!isHighlighted && !isSelected ? 'bg-gray-100 hover:bg-brand-yellow' : ''}
                ${gameState === 'FEEDBACK' && sequence.includes(i) && !isSelected ? 'bg-brand-orange' : ''}
              `}
            />
          )
        })}
      </div>

      <div className="mt-6 flex gap-2 items-center px-4 py-2 bg-black rounded-full">
        {sequence.map((_, i) => (
          <div
            key={i}
            className={`w-3 h-3 rounded-full border border-white/20 transition-colors ${
              i < userSelection.length ? 'bg-brand-green' : 'bg-gray-700'
            }`}
          />
        ))}
      </div>
    </div>
  )
}
