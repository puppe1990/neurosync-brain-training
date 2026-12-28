/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { IconMap } from '../icons'
import { Difficulty } from '../types'
import { audio } from '../lib/audio'

interface TimeAttackProps {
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

type Direction = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT'

type SequenceChallenge =
  | {
      kind: 'ARROWS'
      id: number
      sequence: Direction[]
      stepIndex: number
    }
  | {
      kind: 'NUMBERS'
      id: number
      tiles: number[]
      expectedOrder: number[]
      stepIndex: number
      descending: boolean
    }

const DIRECTIONS: Direction[] = ['UP', 'RIGHT', 'DOWN', 'LEFT']

export default function TimeAttack({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
}: TimeAttackProps) {
  const getInitialSeconds = () => {
    if (difficulty === 'EASY') return 25
    if (difficulty === 'HARD') return 17
    if (difficulty === 'CHAMPION') return 15
    return 20
  }

  const [adaptiveLevel, setAdaptiveLevel] = useState(initialAdaptiveLevel)
  const [timeLeftMs, setTimeLeftMs] = useState(getInitialSeconds() * 1000)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [streak, setStreak] = useState(0)
  const [sequencesCleared, setSequencesCleared] = useState(0)
  const [hits, setHits] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [challenge, setChallenge] = useState<SequenceChallenge | null>(null)
  const [bonusBanner, setBonusBanner] = useState<{
    text: string
    positive: boolean
    id: number
  } | null>(null)

  const startTimeRef = useRef(Date.now())
  const challengeCounterRef = useRef(0)
  const finishedRef = useRef(false)
  const lastTickSecondRef = useRef<number>(getInitialSeconds())

  // Refs for latest state inside interval finish check
  const scoreRef = useRef(0)
  const hitsRef = useRef(0)
  const mistakesRef = useRef(0)
  const levelRef = useRef(initialAdaptiveLevel)

  useEffect(() => {
    scoreRef.current = score
  }, [score])
  useEffect(() => {
    hitsRef.current = hits
  }, [hits])
  useEffect(() => {
    mistakesRef.current = mistakes
  }, [mistakes])
  useEffect(() => {
    levelRef.current = adaptiveLevel
  }, [adaptiveLevel])

  const generateChallenge = useCallback((lv: number, previousKind?: 'ARROWS' | 'NUMBERS') => {
    challengeCounterRef.current += 1
    const id = challengeCounterRef.current

    // Alternate or randomize between ARROWS and NUMBERS
    const kind: 'ARROWS' | 'NUMBERS' =
      previousKind === 'ARROWS' ? 'NUMBERS' : previousKind === 'NUMBERS' ? 'ARROWS' : 'ARROWS'

    if (kind === 'ARROWS') {
      const length = lv <= 3 ? 3 : lv <= 8 ? 4 : lv <= 14 ? 5 : 6
      const sequence: Direction[] = Array.from({ length }, () => {
        return DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)]
      })
      setChallenge({
        kind: 'ARROWS',
        id,
        sequence,
        stepIndex: 0,
      })
    } else {
      const count = lv <= 4 ? 4 : lv <= 11 ? 5 : 6
      const maxRange = 20 + lv * 5
      const pool = new Set<number>()
      while (pool.size < count) {
        pool.add(Math.floor(Math.random() * maxRange) + 1)
      }
      const tiles = Array.from(pool)
      const descending = lv >= 6 && Math.random() < 0.45
      const expectedOrder = [...tiles].sort((a, b) => (descending ? b - a : a - b))

      setChallenge({
        kind: 'NUMBERS',
        id,
        tiles,
        expectedOrder,
        stepIndex: 0,
        descending,
      })
    }
  }, [])

  useEffect(() => {
    generateChallenge(initialAdaptiveLevel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // High-resolution 100ms countdown
  useEffect(() => {
    let last = Date.now()
    const interval = window.setInterval(() => {
      if (finishedRef.current) return
      const now = Date.now()
      const dt = now - last
      last = now

      setTimeLeftMs((prev) => {
        const next = Math.max(0, prev - dt)
        const sec = Math.ceil(next / 1000)
        if (sec <= 4 && sec > 0 && sec !== lastTickSecondRef.current) {
          lastTickSecondRef.current = sec
          audio.playTick()
        }
        if (next <= 0 && !finishedRef.current) {
          finishedRef.current = true
          clearInterval(interval)
          audio.playComplete()
          const totalAttempts = hitsRef.current + mistakesRef.current
          const accuracy = totalAttempts > 0 ? hitsRef.current / totalAttempts : 0
          onFinish(scoreRef.current, accuracy, Date.now() - startTimeRef.current, levelRef.current)
        }
        return next
      })
    }, 100)

    return () => clearInterval(interval)
  }, [onFinish])

  const showFloatingNotice = (text: string, positive: boolean) => {
    setBonusBanner({ text, positive, id: Date.now() + Math.random() })
  }

  const completeSequence = useCallback(
    (seqLen: number, prevKind: 'ARROWS' | 'NUMBERS') => {
      const nextStreak = streak + 1
      const nextCombo = Math.min(5, 1 + Math.floor(nextStreak / 2))
      const nextCleared = sequencesCleared + 1

      let nextLv = adaptiveLevel
      if (nextStreak % 3 === 0) {
        nextLv = Math.min(20, adaptiveLevel + 1)
        setAdaptiveLevel(nextLv)
      }

      const pointsEarned = (40 + seqLen * 12 + adaptiveLevel * 6) * nextCombo
      const bonusSec = Math.max(0.8, Math.min(2.2, 2.0 - adaptiveLevel * 0.05))

      setScore((s) => s + pointsEarned)
      setStreak(nextStreak)
      setCombo(nextCombo)
      setSequencesCleared(nextCleared)
      setTimeLeftMs((t) => Math.min(45000, t + bonusSec * 1000))

      showFloatingNotice(`+${bonusSec.toFixed(1)}s · ${nextCombo}x`, true)
      onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak })
      generateChallenge(nextLv, prevKind)
    },
    [streak, sequencesCleared, adaptiveLevel, onLiveProgress, generateChallenge],
  )

  const registerMistake = useCallback(() => {
    audio.playWrong()
    setMistakes((m) => m + 1)
    setStreak(0)
    setCombo(1)
    setAdaptiveLevel((lv) => Math.max(1, lv - 1))
    setTimeLeftMs((t) => Math.max(0, t - 1000))
    showFloatingNotice('-1.0s', false)
  }, [])

  const handleDirectionInput = useCallback(
    (dir: Direction) => {
      if (!challenge || challenge.kind !== 'ARROWS' || finishedRef.current) return

      const expected = challenge.sequence[challenge.stepIndex]
      if (dir === expected) {
        audio.playCorrect()
        setHits((h) => h + 1)
        const nextStep = challenge.stepIndex + 1
        if (nextStep >= challenge.sequence.length) {
          completeSequence(challenge.sequence.length, 'ARROWS')
        } else {
          setChallenge({ ...challenge, stepIndex: nextStep })
        }
      } else {
        registerMistake()
      }
    },
    [challenge, completeSequence, registerMistake],
  )

  const handleNumberInput = useCallback(
    (num: number) => {
      if (!challenge || challenge.kind !== 'NUMBERS' || finishedRef.current) return

      const expected = challenge.expectedOrder[challenge.stepIndex]
      if (num === expected) {
        audio.playCorrect()
        setHits((h) => h + 1)
        const nextStep = challenge.stepIndex + 1
        if (nextStep >= challenge.expectedOrder.length) {
          completeSequence(challenge.expectedOrder.length, 'NUMBERS')
        } else {
          setChallenge({ ...challenge, stepIndex: nextStep })
        }
      } else {
        registerMistake()
      }
    },
    [challenge, completeSequence, registerMistake],
  )

  // Keyboard support for Arrow sequences
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!challenge || challenge.kind !== 'ARROWS') return
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault()
        handleDirectionInput('UP')
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        handleDirectionInput('RIGHT')
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault()
        handleDirectionInput('DOWN')
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault()
        handleDirectionInput('LEFT')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [challenge, handleDirectionInput])

  const renderDirIcon = (dir: Direction, size = 24) => {
    if (dir === 'UP') return <IconMap.ArrowUp size={size} />
    if (dir === 'RIGHT') return <IconMap.ArrowRight size={size} />
    if (dir === 'DOWN') return <IconMap.ArrowDown size={size} />
    return <IconMap.ArrowLeft size={size} />
  }

  const secondsDisplay = (timeLeftMs / 1000).toFixed(1)
  const isUrgent = timeLeftMs <= 5000

  return (
    <div className="flex flex-col items-center max-w-md mx-auto w-full">
      {/* Top HUD */}
      <div className="w-full flex justify-between items-center mb-4 sm:mb-6 gap-2">
        <div
          className={`px-3 py-1.5 sm:px-4 sm:py-2 border-[3px] sm:border-4 border-black rounded-xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] transition-colors ${
            isUrgent ? 'bg-brand-red text-white' : 'bg-black text-white'
          }`}
        >
          <div className="flex items-center gap-2">
            <IconMap.Timer size={16} className={isUrgent ? 'text-white' : 'text-brand-gold'} />
            <span className="font-black text-xl sm:text-2xl italic tabular-nums">
              {secondsDisplay}s
            </span>
          </div>
        </div>

        <div className="bg-brand-gold border-[3px] sm:border-4 border-black px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-center">
          <span className="block text-[9px] font-black uppercase leading-none text-black/70">
            Combo · Adapt.
          </span>
          <span className="font-black text-xs sm:text-base tabular-nums">
            {combo}x · Nv. {adaptiveLevel}
          </span>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-black uppercase text-gray-500 block">Pontos</span>
          <span className="font-black text-xl sm:text-2xl text-brand-blue tabular-nums">
            {score}
          </span>
        </div>
      </div>

      {/* Floating Bonus / Penalty Feedback */}
      <div className="h-8 mb-2 flex items-center justify-center">
        <AnimatePresence mode="wait">
          {bonusBanner && (
            <motion.span
              key={bonusBanner.id}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className={`px-3 py-1 border-2 border-black rounded-lg text-xs font-black uppercase tabular-nums ${
                bonusBanner.positive ? 'bg-brand-green text-black' : 'bg-brand-red text-white'
              }`}
            >
              {bonusBanner.text}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Active Sequence Arena */}
      {challenge?.kind === 'ARROWS' && (
        <motion.div
          key={`arrows-${challenge.id}`}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.12 }}
          className="w-full"
        >
          <div className="text-center mb-3 sm:mb-4 font-black text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest text-gray-700 border-b-4 border-black pb-2">
            Sequência Direcional · Clique ou Use as Setas
          </div>

          {/* Sequence Ribbon */}
          <div className="flex items-center justify-center gap-2 sm:gap-2.5 bg-brand-yellow border-4 border-black rounded-2xl p-3 sm:p-4 mb-4 sm:mb-6 shadow-[3px_3px_0_0_#000] sm:shadow-[6px_6px_0_0_#000] flex-wrap">
            {challenge.sequence.map((dir, idx) => {
              const isDone = idx < challenge.stepIndex
              const isCurrent = idx === challenge.stepIndex
              return (
                <div
                  key={idx}
                  className={`w-12 h-12 rounded-xl border-4 border-black flex items-center justify-center transition-all ${
                    isDone
                      ? 'bg-brand-green text-black opacity-60 scale-90'
                      : isCurrent
                        ? 'bg-brand-blue text-white scale-110 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]'
                        : 'bg-white text-gray-900'
                  }`}
                >
                  {renderDirIcon(dir, 22)}
                </div>
              )
            })}
          </div>

          {/* Directional Pad */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-[240px] sm:max-w-[260px] mx-auto">
            <div />
            <button
              onClick={() => handleDirectionInput('UP')}
              aria-label="Seta para cima"
              className="aspect-square bg-white sm:hover:bg-brand-gold border-[3px] sm:border-4 border-black rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-1 active:shadow-none transition-[transform,box-shadow,background-color]"
            >
              {renderDirIcon('UP', 28)}
            </button>
            <div />

            <button
              onClick={() => handleDirectionInput('LEFT')}
              aria-label="Seta para esquerda"
              className="aspect-square bg-white sm:hover:bg-brand-gold border-[3px] sm:border-4 border-black rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-1 active:shadow-none transition-[transform,box-shadow,background-color]"
            >
              {renderDirIcon('LEFT', 28)}
            </button>
            <button
              onClick={() => handleDirectionInput('DOWN')}
              aria-label="Seta para baixo"
              className="aspect-square bg-white sm:hover:bg-brand-gold border-[3px] sm:border-4 border-black rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-1 active:shadow-none transition-[transform,box-shadow,background-color]"
            >
              {renderDirIcon('DOWN', 28)}
            </button>
            <button
              onClick={() => handleDirectionInput('RIGHT')}
              aria-label="Seta para direita"
              className="aspect-square bg-white sm:hover:bg-brand-gold border-[3px] sm:border-4 border-black rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-1 active:shadow-none transition-[transform,box-shadow,background-color]"
            >
              {renderDirIcon('RIGHT', 28)}
            </button>
          </div>
        </motion.div>
      )}

      {challenge?.kind === 'NUMBERS' && (
        <motion.div
          key={`numbers-${challenge.id}`}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.12 }}
          className="w-full"
        >
          <div
            className={`text-center mb-4 font-black text-xs uppercase tracking-widest border-b-4 border-black pb-2 ${
              challenge.descending ? 'text-brand-red' : 'text-brand-blue'
            }`}
          >
            {challenge.descending
              ? 'Toque em Ordem DECRESCENTE (Maior → Menor)'
              : 'Toque em Ordem CRESCENTE (Menor → Maior)'}
          </div>

          {/* Progress Dots */}
          <div className="flex justify-center gap-2 mb-5">
            {challenge.expectedOrder.map((_, idx) => (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full border-2 border-black transition-colors ${
                  idx < challenge.stepIndex ? 'bg-brand-green' : 'bg-gray-200'
                }`}
              />
            ))}
          </div>

          <div
            className={`grid gap-3 w-full ${
              challenge.tiles.length <= 4 ? 'grid-cols-2' : 'grid-cols-3'
            }`}
          >
            {challenge.tiles.map((num) => {
              const completedIdx = challenge.expectedOrder.indexOf(num)
              const isAlreadyDone = completedIdx < challenge.stepIndex

              return (
                <button
                  key={num}
                  disabled={isAlreadyDone}
                  onClick={() => handleNumberInput(num)}
                  className={`min-h-14 py-4 sm:py-6 border-[3px] sm:border-4 border-black rounded-2xl font-black text-2xl sm:text-3xl tabular-nums transition-[transform,box-shadow,background-color] ${
                    isAlreadyDone
                      ? 'bg-brand-green/40 text-gray-500 shadow-none translate-y-1 cursor-default'
                      : 'bg-white hover:bg-brand-yellow shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none'
                  }`}
                >
                  {num}
                </button>
              )
            })}
          </div>
        </motion.div>
      )}

      <div className="mt-4 sm:mt-6 text-[11px] sm:text-xs font-black uppercase text-gray-600 tabular-nums">
        Sequências concluídas: {sequencesCleared}
      </div>
    </div>
  )
}
