/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'
import { createSeededRandom, DUEL_LEVEL, type RandomSource } from '../lib/mathQuestions'
import { generateStroopChallenge, STROOP_COLORS, type StroopColor } from '../lib/stroopChallenge'

interface StroopTestProps {
  difficulty: Difficulty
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

export default function StroopTest({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
  duelSeed,
  onDuelProgress,
}: StroopTestProps) {
  const isDuel = typeof duelSeed === 'number'
  const [adaptiveLevel, setAdaptiveLevel] = useState(() =>
    isDuel ? DUEL_LEVEL : initialAdaptiveLevel,
  )
  const [currentChallenge, setCurrentChallenge] = useState<{
    text: string
    colorHex: string
    correctId: string
    id: number
  } | null>(null)
  const [buttonOrder, setButtonOrder] = useState<StroopColor[]>(() => STROOP_COLORS.slice(0, 5))
  const [score, setScore] = useState(0)
  const [hits, setHits] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [streak, setStreak] = useState(0)
  const [timeLeft, setTimeLeft] = useState(() =>
    isDuel
      ? 60
      : difficulty === 'EASY'
        ? 45
        : difficulty === 'HARD'
          ? 30
          : difficulty === 'CHAMPION'
            ? 25
            : 35,
  )
  const [startTime] = useState(Date.now())
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null)
  const finishedRef = useRef(false)
  const challengeCounter = useRef(0)
  const hitsRef = useRef(0)
  const mistakesRef = useRef(0)
  const scoreRef = useRef(0)
  const rngRef = useRef<RandomSource>(isDuel ? createSeededRandom(duelSeed) : Math.random)

  const generateChallenge = useCallback(
    (levelOverride?: number) => {
      const level = isDuel ? DUEL_LEVEL : (levelOverride ?? adaptiveLevel)
      challengeCounter.current += 1
      const generated = generateStroopChallenge(level, rngRef.current, challengeCounter.current)
      setButtonOrder(generated.buttonOrder)
      setCurrentChallenge(generated.challenge)
      setFeedback(null)
    },
    [adaptiveLevel, isDuel],
  )

  useEffect(() => {
    generateChallenge(initialAdaptiveLevel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true
      audio.playComplete()
      const totalAttempted = hits + mistakes
      const accuracy = totalAttempted > 0 ? hits / totalAttempted : 0
      onFinish(score, accuracy, Date.now() - startTime, adaptiveLevel)
      return
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 5 && t > 1) audio.playTick()
        return Math.max(0, t - 1)
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [timeLeft, onFinish, score, hits, mistakes, startTime, adaptiveLevel])

  const handleSelection = (selectedId: string) => {
    if (!currentChallenge || feedback || finishedRef.current) return

    if (selectedId === currentChallenge.correctId) {
      audio.playCorrect()
      const nextStreak = streak + 1
      hitsRef.current += 1
      scoreRef.current += 10 + adaptiveLevel
      setStreak(nextStreak)
      setHits(hitsRef.current)
      setScore(scoreRef.current)
      setFeedback('correct')

      let nextLv = adaptiveLevel
      if (!isDuel && nextStreak % 4 === 0) {
        nextLv = Math.min(20, adaptiveLevel + 1)
        setAdaptiveLevel(nextLv)
      }

      onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })
      if (isDuel) {
        onDuelProgress?.({
          solved: hitsRef.current,
          mistakes: mistakesRef.current,
          score: scoreRef.current,
        })
      }
      setTimeout(() => generateChallenge(nextLv), 130)
    } else {
      audio.playWrong()
      setStreak(0)
      mistakesRef.current += 1
      setMistakes(mistakesRef.current)
      setFeedback('wrong')
      let nextLv = adaptiveLevel
      if (!isDuel) {
        nextLv = Math.max(1, adaptiveLevel - 1)
        setAdaptiveLevel(nextLv)
      }
      if (isDuel) {
        onDuelProgress?.({
          solved: hitsRef.current,
          mistakes: mistakesRef.current,
          score: scoreRef.current,
        })
      }
      setTimeout(() => generateChallenge(nextLv), 700)
    }
  }

  const correctColorName = STROOP_COLORS.find(
    (color) => color.id === currentChallenge?.correctId,
  )?.name

  return (
    <div className="flex flex-col items-center max-w-sm mx-auto w-full">
      <div className="w-full flex justify-between items-center mb-4 sm:mb-6 gap-2">
        <div className="flex flex-col gap-1">
          <div className="bg-black text-white px-3 py-1.5 sm:px-4 sm:py-2 border-2 border-black rounded-lg shadow-[3px_3px_0_0_#2563eb] sm:shadow-[4px_4px_0_0_#2563eb]">
            <div className="flex items-center gap-2">
              <IconMap.Timer size={14} className="text-brand-gold" />
              <span className="font-black text-lg sm:text-xl italic tabular-nums">{timeLeft}s</span>
            </div>
          </div>
          {isDuel && (
            <div className="text-[9px] font-black uppercase text-brand-gold bg-black px-2 py-0.5 rounded border border-black flex items-center gap-1">
              <IconMap.Zap size={10} />
              Duelo 1v1
            </div>
          )}
        </div>

        <div className="bg-brand-gold border-[3px] sm:border-4 border-black px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-center">
          <span className="block text-[9px] font-black uppercase leading-none text-black/70">
            {isDuel ? 'Duelo' : 'Adaptativo'}
          </span>
          <span className="font-black text-sm sm:text-base tabular-nums">Nv. {adaptiveLevel}</span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black opacity-50 uppercase tracking-widest">
            Pontos
          </span>
          <span className="font-black text-xl sm:text-2xl text-brand-orange tabular-nums">
            {score}
          </span>
        </div>
      </div>

      <div className="text-center mb-4 sm:mb-6 min-h-9 flex items-center justify-center font-black text-[10px] sm:text-xs tracking-wider sm:tracking-widest text-gray-900 border-b-4 border-black w-full uppercase">
        {adaptiveLevel >= 9 ? 'QUAL A COR DA FONTE? · POSIÇÕES DINÂMICAS' : 'QUAL A COR DA FONTE?'}
      </div>

      <motion.div
        key={currentChallenge?.id}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{
          scale: feedback === 'wrong' ? 1.03 : 1,
          opacity: 1,
          x: feedback === 'wrong' ? [0, -8, 8, -8, 8, 0] : 0,
          backgroundColor: feedback === 'wrong' ? '#fee2e2' : '#ffffff',
        }}
        transition={{ duration: 0.14 }}
        className="bg-white border-4 border-black p-6 sm:p-10 w-full text-center rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] mb-4 sm:mb-8 overflow-hidden relative"
      >
        <AnimatePresence>
          {feedback === 'wrong' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-brand-red text-white z-10"
            >
              <div className="text-center">
                <p className="text-xs font-black uppercase tracking-widest mb-1">Deveria ser:</p>
                <p className="text-3xl font-black">{correctColorName}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <h2
          className="text-4xl sm:text-5xl font-black uppercase tracking-tighter"
          style={{ color: currentChallenge?.colorHex }}
        >
          {currentChallenge?.text}
        </h2>
      </motion.div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full">
        {buttonOrder.map((color) => (
          <button
            key={color.id}
            onClick={() => handleSelection(color.id)}
            disabled={feedback === 'wrong'}
            className={`
              min-h-12 p-3 sm:p-4 border-[3px] sm:border-4 border-black rounded-xl font-black text-[11px] sm:text-xs shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] transition-[transform,box-shadow,background-color] uppercase
              ${
                feedback === 'wrong' && color.id === currentChallenge?.correctId
                  ? 'bg-brand-green -translate-y-1'
                  : 'bg-white sm:hover:-translate-y-0.5'
              }
              active:translate-y-[2px] active:shadow-none
              disabled:cursor-not-allowed
            `}
          >
            {color.name}
          </button>
        ))}
      </div>
    </div>
  )
}
