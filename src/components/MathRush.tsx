/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'
import {
  createMathQuestion,
  createSeededRandom,
  DUEL_LEVEL,
  getMathRushSeconds,
  type RandomSource,
} from '../lib/mathQuestions'

interface MathRushProps {
  difficulty: Difficulty
  initialAdaptiveLevel?: number
  onLiveProgress?: (info: { adaptiveLevel: number; streak?: number }) => void
  onFinish: (
    score: number,
    accuracy: number,
    timeSpent: number,
    finalAdaptiveLevel?: number,
  ) => void
  isDaily?: boolean
  seed?: number
  duelSeed?: number
  onDuelProgress?: (progress: { solved: number; mistakes: number; score: number }) => void
}

export default function MathRush({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
  isDaily,
  seed,
  duelSeed,
  onDuelProgress,
}: MathRushProps) {
  const isDuel = typeof duelSeed === 'number'
  const seedValue = isDuel ? duelSeed : seed
  const [question, setQuestion] = useState<{ text: string; answer: number } | null>(null)
  const [userInput, setUserInput] = useState('')
  const [solvedCount, setSolvedCount] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const solvedRef = useRef(0)
  const mistakesRef = useRef(0)
  const [streak, setStreak] = useState(0)
  const [adaptiveLevel, setAdaptiveLevel] = useState(() =>
    isDuel ? DUEL_LEVEL : initialAdaptiveLevel,
  )

  const rngRef = useRef<RandomSource>(
    typeof seedValue === 'number' ? createSeededRandom(seedValue) : Math.random,
  )

  const [timeLeft, setTimeLeft] = useState(() =>
    isDuel ? 60 : getMathRushSeconds(difficulty, Boolean(isDaily)),
  )
  const [startTime] = useState(Date.now())
  const finishedRef = useRef(false)

  const generateQuestion = useCallback(
    (levelOverride?: number) => {
      const level = isDuel ? DUEL_LEVEL : (levelOverride ?? adaptiveLevel)
      setQuestion(createMathQuestion(level, rngRef.current))
      setUserInput('')
    },
    [adaptiveLevel, isDuel],
  )

  useEffect(() => {
    generateQuestion(initialAdaptiveLevel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true
      audio.playComplete()
      const timeSpent = Date.now() - startTime
      const totalAttempted = solvedCount + mistakes
      const accuracy = totalAttempted > 0 ? solvedCount / totalAttempted : 0
      const weightedScore = solvedCount * (90 + adaptiveLevel * 10)
      onFinish(weightedScore, accuracy, timeSpent, adaptiveLevel)
      return
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 5 && t > 1) audio.playTick()
        return Math.max(0, t - 1)
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [timeLeft, solvedCount, mistakes, startTime, onFinish, adaptiveLevel])

  const handleInput = useCallback(
    (val: string) => {
      if (!question || finishedRef.current) return

      const parsed = parseInt(val, 10)
      if (!Number.isNaN(parsed) && parsed === question.answer) {
        audio.playCorrect()
        const nextStreak = streak + 1
        solvedRef.current += 1
        setSolvedCount(solvedRef.current)
        setStreak(nextStreak)
        if (isDuel) {
          onDuelProgress?.({
            solved: solvedRef.current,
            mistakes: mistakesRef.current,
            score: solvedRef.current * (90 + adaptiveLevel * 10),
          })
        }

        let nextLv = adaptiveLevel
        if (!isDuel && nextStreak % 3 === 0) {
          nextLv = Math.min(20, adaptiveLevel + 1)
          setAdaptiveLevel(nextLv)
        }
        onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })
        generateQuestion(nextLv)
      } else {
        setUserInput(val)
        const ansStr = question.answer.toString()
        const isMismatchPrefix = val.length > 0 && !ansStr.startsWith(val) && val !== '-'
        if (val.length >= ansStr.length || isMismatchPrefix) {
          setTimeout(() => {
            if (parseInt(val, 10) !== question.answer) {
              audio.playWrong()
              setUserInput('')
              mistakesRef.current += 1
              setMistakes(mistakesRef.current)
              setStreak(0)
              if (isDuel) {
                onDuelProgress?.({
                  solved: solvedRef.current,
                  mistakes: mistakesRef.current,
                  score: solvedRef.current * (90 + adaptiveLevel * 10),
                })
              } else {
                setAdaptiveLevel((lv) => Math.max(1, lv - 1))
              }
            }
          }, 150)
        }
      }
    },
    [question, streak, adaptiveLevel, generateQuestion, onLiveProgress, isDuel, onDuelProgress],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleInput(userInput + e.key)
      } else if (e.key === '-' && userInput === '') {
        setUserInput('-')
      } else if (e.key === 'Backspace') {
        setUserInput((prev) => prev.slice(0, -1))
      } else if (e.key === 'Escape') {
        setUserInput('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleInput, userInput])

  return (
    <div className="flex flex-col items-center max-w-sm mx-auto w-full">
      <div className="w-full flex justify-between items-center mb-4 sm:mb-7 gap-2">
        <div className="flex flex-col gap-1">
          <div className="bg-black text-white px-3 py-1.5 sm:px-4 sm:py-2 border-2 border-black rounded-lg shadow-[3px_3px_0_0_#2563eb] sm:shadow-[4px_4px_0_0_#2563eb]">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <IconMap.Timer size={14} className="text-brand-gold" />
              <span className="font-black text-lg sm:text-xl italic tabular-nums">{timeLeft}s</span>
            </div>
          </div>
          {isDaily && (
            <div className="text-[9px] font-black uppercase text-orange-400 bg-black px-2 py-0.5 rounded border border-black flex items-center gap-1">
              <IconMap.Zap size={10} />
              Desafio diário
            </div>
          )}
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

        <div className="bg-brand-green border-[3px] sm:border-4 border-black px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <IconMap.Target size={14} className="text-black" />
            <span className="font-black text-lg sm:text-xl tabular-nums">{solvedCount}</span>
          </div>
        </div>
      </div>

      <motion.div
        key={question?.text}
        initial={{ scale: 0.94, opacity: 0.6 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.12 }}
        className="bg-white border-4 border-black px-4 py-5 sm:p-10 w-full text-center rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] mb-3 sm:mb-5 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-16 h-16 sm:w-20 sm:h-20 bg-brand-gold/20 rounded-full -translate-y-1/2 translate-x-1/2" />
        <span className="text-[10px] sm:text-xs font-black tracking-[0.14em] sm:tracking-[0.2em] text-gray-600 mb-1.5 sm:mb-2 block uppercase">
          Agilidade Mental · Sequência {streak}
        </span>
        <h2 className="text-4xl sm:text-5xl font-black tabular-nums tracking-tighter text-gray-900">
          {question?.text}
        </h2>
      </motion.div>

      <div className="w-full bg-brand-yellow border-[3px] sm:border-4 border-black rounded-xl h-12 sm:h-14 mb-3 sm:mb-4 flex items-center justify-center gap-2 shadow-[3px_3px_0_0_#000] tabular-nums">
        <span className="text-[10px] font-black uppercase text-gray-600">Resposta</span>
        <span className="font-black italic text-2xl sm:text-3xl text-brand-blue leading-none">
          {userInput || '??'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, '-', 0, 'CLR'].map((btn) => (
          <button
            key={btn}
            onClick={() => {
              if (btn === 'CLR') setUserInput('')
              else if (btn === '-') setUserInput((prev) => (prev === '' ? '-' : prev))
              else handleInput(userInput + btn)
            }}
            className={`
              min-h-[52px] sm:min-h-14 p-0 border-[3px] sm:border-4 border-black rounded-xl font-black text-xl sm:text-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] transition-[transform,box-shadow,background-color] active:translate-y-[2px] active:shadow-none
              ${btn === 'CLR' ? 'bg-brand-red text-white' : 'bg-white sm:hover:bg-brand-yellow'}
            `}
          >
            {btn}
          </button>
        ))}
      </div>
    </div>
  )
}
