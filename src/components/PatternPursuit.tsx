/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'

interface PatternPursuitProps {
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

const POSSIBLE_ICONS = [
  'Brain',
  'Calculator',
  'Grid3X3',
  'Palette',
  'RotateCw',
  'Timer',
  'Target',
  'Zap',
  'Search',
  'History',
  'Trophy',
  'Settings',
  'X',
  'Check',
]

export default function PatternPursuit({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
}: PatternPursuitProps) {
  const [adaptiveLevel, setAdaptiveLevel] = useState(initialAdaptiveLevel)
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [streak, setStreak] = useState(0)
  const [timeLeft, setTimeLeft] = useState(
    difficulty === 'EASY' ? 55 : difficulty === 'HARD' ? 30 : difficulty === 'CHAMPION' ? 25 : 40,
  )
  const [grid, setGrid] = useState<{ icon: string; isTarget: boolean }[]>([])
  const [roundKey, setRoundKey] = useState(0)
  const [startTime] = useState(Date.now())
  const finishedRef = useRef(false)

  const gridSize = useMemo(() => {
    if (adaptiveLevel <= 3) return 3
    if (adaptiveLevel <= 8) return 4
    if (adaptiveLevel <= 14) return 5
    return 6
  }, [adaptiveLevel])

  const generateGrid = useCallback(
    (sizeOverride?: number) => {
      const size = sizeOverride ?? gridSize
      const totalCells = size * size
      const icons = [...POSSIBLE_ICONS]
      const mainIconIdx = Math.floor(Math.random() * icons.length)
      const mainIcon = icons[mainIconIdx]
      icons.splice(mainIconIdx, 1)
      const targetIcon = icons[Math.floor(Math.random() * icons.length)]

      const targetPos = Math.floor(Math.random() * totalCells)
      const newGrid = Array(totalCells)
        .fill(null)
        .map((_, i) => ({
          icon: i === targetPos ? targetIcon : mainIcon,
          isTarget: i === targetPos,
        }))

      setGrid(newGrid)
      setRoundKey((k) => k + 1)
    },
    [gridSize],
  )

  useEffect(() => {
    generateGrid(gridSize)
  }, [generateGrid, gridSize])

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        if (prev <= 5) audio.playTick()
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (timeLeft === 0 && !finishedRef.current) {
      finishedRef.current = true
      audio.playComplete()
      const total = hits + mistakes
      const accuracy = total > 0 ? hits / total : 0
      onFinish(score, accuracy, Date.now() - startTime, adaptiveLevel)
    }
  }, [timeLeft, onFinish, score, hits, mistakes, startTime, adaptiveLevel])

  const handleCellClick = (index: number) => {
    if (finishedRef.current) return

    if (grid[index].isTarget) {
      audio.playCorrect()
      const nextStreak = streak + 1
      setStreak(nextStreak)
      setHits((h) => h + 1)
      setScore((s) => s + 15 + adaptiveLevel * 5)

      let nextLv = adaptiveLevel
      if (nextStreak % 3 === 0) {
        nextLv = Math.min(20, adaptiveLevel + 1)
        setAdaptiveLevel(nextLv)
      }

      onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })
      const nextSize = nextLv <= 3 ? 3 : nextLv <= 8 ? 4 : nextLv <= 14 ? 5 : 6
      generateGrid(nextSize)
    } else {
      audio.playWrong()
      setStreak(0)
      setMistakes((m) => m + 1)
      setScore((s) => Math.max(0, s - 10))
      setAdaptiveLevel((lv) => Math.max(1, lv - 1))
    }
  }

  return (
    <div className="flex flex-col items-center max-w-md mx-auto">
      <div className="w-full flex justify-between items-center mb-6 gap-2">
        <div className="bg-black text-white px-4 py-2 border-2 border-black rounded-lg shadow-[4px_4px_0px_0px_rgba(37,99,235,1)]">
          <div className="flex items-center gap-2">
            <IconMap.Timer size={14} className="text-brand-gold" />
            <span className="font-black text-xl italic tabular-nums">{timeLeft}s</span>
          </div>
        </div>

        <div className="bg-brand-gold border-4 border-black px-3 py-1.5 rounded-lg text-center">
          <span className="block text-[9px] font-black uppercase leading-none text-black/70">
            Adaptativo
          </span>
          <span className="font-black text-base tabular-nums">
            Nv. {adaptiveLevel} · {gridSize}×{gridSize}
          </span>
        </div>

        <div className="bg-brand-orange border-4 border-black px-4 py-2 rounded-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-2">
            <IconMap.Trophy size={14} className="text-white" />
            <span className="font-black text-xl text-white tabular-nums">{score}</span>
          </div>
        </div>
      </div>

      <div
        className="grid gap-2.5 w-full aspect-square bg-gray-100 p-4 border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]"
        style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}
      >
        <AnimatePresence mode="popLayout">
          {grid.map((cell, idx) => {
            const Icon = IconMap[cell.icon as keyof typeof IconMap]
            return (
              <motion.button
                key={`${roundKey}-${idx}`}
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.12 }}
                whileHover={{ scale: 1.04, backgroundColor: '#fefce8' }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleCellClick(idx)}
                className="bg-white border-2 border-black rounded-xl flex items-center justify-center transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
              >
                <Icon
                  size={gridSize >= 6 ? 18 : gridSize >= 5 ? 22 : 28}
                  className="text-gray-800"
                />
              </motion.button>
            )
          })}
        </AnimatePresence>
      </div>

      <div className="mt-6 text-center text-xs font-black uppercase text-gray-600">
        Encontre o intruso · Sequência atual: {streak}
      </div>
    </div>
  )
}
