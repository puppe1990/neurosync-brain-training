/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { IconMap } from './icons'
import {
  COGNITIVE_CATEGORIES,
  Difficulty,
  GameRating,
  PUZZLES,
  PuzzleConfig,
  PuzzleResult,
  UserProfile,
  UserStats,
} from './types'
import {
  ACHIEVEMENTS,
  calculateCategoryScores,
  calculateOverallPbs,
  computeNextAdaptiveLevel,
  computeSessionPbs,
  createInitialStats,
  evaluateAchievements,
  evaluateLiveAchievements,
  getCohortBenchmarks,
  getCohortPercentile,
  getRankForPbs,
  loadAndMigrateStats,
  resolveStartAdaptiveLevel,
  saveStats,
  updateGameRating,
} from './lib/pbs'
import MathRush from './components/MathRush'
import GridMemory from './components/GridMemory'
import StroopTest from './components/StroopTest'
import ShapeStack from './components/ShapeStack'
import TutorialOverlay from './components/TutorialOverlay'
import PatternPursuit from './components/PatternPursuit'
import NeuralReact from './components/NeuralReact'
import CognitiveRadar from './components/CognitiveRadar'
import CalibrationModal from './components/CalibrationModal'
import ProfileConfigModal from './components/ProfileConfigModal'
import RankingModal, { type RankingTab } from './components/RankingModal'
import DuelView from './components/DuelView'
import AchievementToast, { ToastAchievementItem } from './components/AchievementToast'
import PbsEvolutionChart from './components/PbsEvolutionChart'
import TimeAttack from './components/TimeAttack'
import { audio } from './lib/audio'
import { readDuelInviteCode } from './lib/duelApi'
import { syncPlayerStats } from './lib/rankingsApi'

type View = 'MENU' | 'TRAINING' | 'STATS' | 'PUZZLE_DETAIL' | 'RESULTS' | 'DUEL'

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string }[] = [
  { id: 'ADAPTIVE', label: 'ADAPTATIVO' },
  { id: 'EASY', label: 'FÁCIL' },
  { id: 'NORMAL', label: 'NORMAL' },
  { id: 'HARD', label: 'DIFÍCIL' },
  { id: 'CHAMPION', label: 'CAMPEÃO' },
]

export default function App() {
  const [duelInviteCode] = useState(() => readDuelInviteCode(window.location.search))
  const [currentView, setCurrentView] = useState<View>(() => (duelInviteCode ? 'DUEL' : 'MENU'))
  const [selectedPuzzle, setSelectedPuzzle] = useState<PuzzleConfig | null>(null)
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('ADAPTIVE')
  const [lastResult, setLastResult] = useState<PuzzleResult | null>(null)
  const [showTutorial, setShowTutorial] = useState(false)
  const [showCalibration, setShowCalibration] = useState(false)
  const [rankingModalTab, setRankingModalTab] = useState<RankingTab | null>(null)
  const [showConfig, setShowConfig] = useState(false)
  const [musicEnabled, setMusicEnabled] = useState(false)
  const [isDailyChallenge, setIsDailyChallenge] = useState(false)
  const [circuitQueue, setCircuitQueue] = useState<PuzzleConfig[]>([])
  const [circuitIndex, setCircuitIndex] = useState(0)
  const [stats, setStats] = useState<UserStats>(() => loadAndMigrateStats())
  const [achievementToasts, setAchievementToasts] = useState<ToastAchievementItem[]>([])
  const [pdfExported, setPdfExported] = useState(false)
  const seenAchievementsRef = useRef<Set<string>>(new Set(stats.unlockedAchievements))

  const getDailySeed = () => {
    const date = new Date()
    return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  }

  const todayStr = new Date().toISOString().split('T')[0]
  const isChallengeDoneToday = stats.lastChallengeDate === todayStr

  useEffect(() => {
    saveStats(stats)
  }, [stats])

  useEffect(() => {
    // Local storage stays authoritative; the public ranking snapshot syncs in the
    // background and silently retries on the next change if the network is down.
    const timer = window.setTimeout(() => {
      void syncPlayerStats(stats).catch(() => {})
    }, 700)
    return () => window.clearTimeout(timer)
  }, [stats])

  useEffect(() => {
    const newlyUnlocked = stats.unlockedAchievements.filter(
      (id) => !seenAchievementsRef.current.has(id),
    )
    if (newlyUnlocked.length === 0) return

    newlyUnlocked.forEach((id) => seenAchievementsRef.current.add(id))

    const newItems: ToastAchievementItem[] = newlyUnlocked
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a))
      .map((achievement) => ({
        instanceId: `${achievement.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        achievement,
      }))

    if (newItems.length > 0) {
      audio.playAchievement()
      setAchievementToasts((prev) => {
        const existingIds = new Set(prev.map((t) => t.achievement.id))
        const deduped = newItems.filter((item) => !existingIds.has(item.achievement.id))
        return [...prev, ...deduped]
      })
    }
  }, [stats.unlockedAchievements])

  const dismissToast = useCallback((instanceId: string) => {
    setAchievementToasts((prev) => prev.filter((t) => t.instanceId !== instanceId))
  }, [])

  const handleLiveProgress = useCallback(
    (startAdaptiveLevel: number, info: { adaptiveLevel: number; streak?: number }) => {
      setStats((prev) => {
        const nextUnlocked = evaluateLiveAchievements(prev.unlockedAchievements, {
          startAdaptiveLevel,
          adaptiveLevel: info.adaptiveLevel,
          streak: info.streak,
        })
        if (nextUnlocked.length === prev.unlockedAchievements.length) {
          return prev
        }
        return {
          ...prev,
          unlockedAchievements: nextUnlocked,
        }
      })
    },
    [],
  )

  useEffect(() => {
    audio.setMusicMode(currentView === 'TRAINING' ? 'upbeat' : 'calm')
  }, [currentView])

  const toggleMusic = () => {
    const newState = !musicEnabled
    setMusicEnabled(newState)
    audio.setMusicEnabled(newState)
  }

  const categoryScores = calculateCategoryScores(stats.gameRatings)
  const cohortBenchmarks = getCohortBenchmarks(stats.profile)
  const cohortPercentile = getCohortPercentile(stats.overallPbs, cohortBenchmarks.overallAvg)
  const overallRank = getRankForPbs(stats.overallPbs)

  const handleCalibrationComplete = (updatedProfile: UserProfile, calibratedLevel: number) => {
    setStats((prev) => {
      const nextRatings: Record<string, GameRating> = { ...prev.gameRatings }
      for (const puzzle of PUZZLES) {
        const existing = nextRatings[puzzle.id]
        if (!existing) {
          nextRatings[puzzle.id] = {
            puzzleId: puzzle.id,
            pbs: 0,
            bestPbs: 0,
            adaptiveLevel: calibratedLevel,
            gamesPlayed: 0,
            history: [],
            lastDelta: 0,
          }
        } else {
          nextRatings[puzzle.id] = {
            ...existing,
            adaptiveLevel: Math.max(existing.adaptiveLevel, calibratedLevel),
          }
        }
      }

      const draft: UserStats = {
        ...prev,
        profile: updatedProfile,
        gameRatings: nextRatings,
      }
      return {
        ...draft,
        unlockedAchievements: evaluateAchievements(draft),
      }
    })
    setShowCalibration(false)
  }

  const handleFinishPuzzle = (
    rawScore: number,
    accuracy: number,
    timeSpent: number,
    finalAdaptiveLevel?: number,
  ) => {
    if (!selectedPuzzle) return

    const clampedAccuracy = Math.max(0, Math.min(1, accuracy))
    const existingRating = stats.gameRatings[selectedPuzzle.id]
    const startAdaptiveLv = resolveStartAdaptiveLevel(selectedDifficulty, existingRating)
    const effectiveEndLv = finalAdaptiveLevel ?? startAdaptiveLv

    const sessionPbs = computeSessionPbs(
      selectedPuzzle.id,
      rawScore,
      clampedAccuracy,
      effectiveEndLv,
      selectedDifficulty,
    )

    const nextAdaptiveLevel =
      selectedDifficulty === 'ADAPTIVE'
        ? computeNextAdaptiveLevel(effectiveEndLv, sessionPbs, clampedAccuracy)
        : existingRating?.adaptiveLevel || startAdaptiveLv

    const updatedRating = updateGameRating(
      existingRating,
      selectedPuzzle.id,
      sessionPbs,
      nextAdaptiveLevel,
    )

    const nextGameRatings = {
      ...stats.gameRatings,
      [selectedPuzzle.id]: updatedRating,
    }

    const nextOverallPbs = calculateOverallPbs(nextGameRatings)
    const overallDelta = stats.overallPbs > 0 ? nextOverallPbs - stats.overallPbs : nextOverallPbs

    const result: PuzzleResult = {
      puzzleId: selectedPuzzle.id,
      category: selectedPuzzle.category,
      categories: selectedPuzzle.categories,
      difficulty: selectedDifficulty,
      adaptiveLevelStart: startAdaptiveLv,
      adaptiveLevelEnd: nextAdaptiveLevel,
      score: rawScore,
      sessionPbs,
      pbsDelta: overallDelta,
      gamePbsDelta: updatedRating.lastDelta,
      timeSpent,
      accuracy: clampedAccuracy,
      timestamp: new Date().toISOString(),
    }

    setLastResult(result)
    setStats((prev) => {
      const bestScores = { ...prev.bestScores }
      if ((bestScores[result.puzzleId] || 0) < rawScore) {
        bestScores[result.puzzleId] = rawScore
      }

      const isDaily = isDailyChallenge && selectedPuzzle.id === 'math-rush'
      const streakUpdate =
        isDaily && prev.lastChallengeDate !== todayStr ? prev.dailyStreak + 1 : prev.dailyStreak

      const updated: UserStats = {
        ...prev,
        bestScores,
        gameRatings: nextGameRatings,
        overallPbs: nextOverallPbs,
        dailyStreak: streakUpdate,
        lastChallengeDate: isDaily ? todayStr : prev.lastChallengeDate,
        sessions: [
          ...prev.sessions,
          {
            id: Math.random().toString(36).slice(2, 11),
            timestamp: result.timestamp,
            results: [result],
            overallPbsAfter: nextOverallPbs,
          },
        ],
      }

      return {
        ...updated,
        unlockedAchievements: evaluateAchievements(updated, result),
      }
    })

    setIsDailyChallenge(false)
    setCurrentView('RESULTS')
  }

  const startCircuit = () => {
    // Pick 3 puzzles prioritizing unplayed or lowest PBS to balance all 6 cognitive areas
    const sorted = [...PUZZLES].sort((a, b) => {
      const aPbs = stats.gameRatings[a.id]?.pbs || 0
      const bPbs = stats.gameRatings[b.id]?.pbs || 0
      return aPbs - bPbs
    })
    const queue = sorted.slice(0, 3)
    setCircuitQueue(queue)
    setCircuitIndex(0)
    setSelectedPuzzle(queue[0])
    setSelectedDifficulty('ADAPTIVE')
    setIsDailyChallenge(false)
    setCurrentView('TRAINING')
  }

  const handleNextInCircuit = () => {
    const nextIdx = circuitIndex + 1
    if (nextIdx < circuitQueue.length) {
      setCircuitIndex(nextIdx)
      setSelectedPuzzle(circuitQueue[nextIdx])
      setSelectedDifficulty('ADAPTIVE')
      setCurrentView('TRAINING')
    } else {
      setCircuitQueue([])
      setCircuitIndex(0)
      setCurrentView('STATS')
    }
  }

  const hasMoreInCircuit = circuitQueue.length > 0 && circuitIndex + 1 < circuitQueue.length
  const isCircuitFinished = circuitQueue.length > 0 && circuitIndex + 1 === circuitQueue.length

  return (
    <div className="min-h-screen flex flex-col font-sans overflow-x-hidden p-4 md:p-8">
      {/* Header */}
      <header className="flex flex-wrap justify-between items-center gap-4 mb-10 max-w-5xl mx-auto w-full">
        <div
          className="flex items-center gap-4 cursor-pointer"
          onClick={() => {
            setCircuitQueue([])
            setCurrentView('MENU')
          }}
        >
          <motion.div
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="bg-brand-blue w-14 h-14 border-4 border-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] shrink-0"
          >
            <IconMap.Brain size={28} className="text-white" />
          </motion.div>
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-900 tracking-tight uppercase leading-none">
              NeuroSync
            </h1>
            <p className="text-xs font-bold text-gray-500 mt-1">
              {stats.profile.name} · Faixa {stats.profile.ageGroup}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleMusic}
            aria-label={musicEnabled ? 'Desativar som' : 'Ativar som'}
            className={`w-12 h-12 bg-white border-4 border-black rounded-xl flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all active:translate-y-[1px] ${
              musicEnabled ? 'text-brand-orange' : 'text-gray-400'
            }`}
          >
            {musicEnabled ? <IconMap.Volume2 size={20} /> : <IconMap.VolumeX size={20} />}
          </button>

          <button
            onClick={() => setCurrentView('STATS')}
            className={`flex items-center gap-4 bg-white border-4 border-black py-2 px-5 rounded-full shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all ${
              currentView === 'STATS' ? 'ring-2 ring-brand-orange' : ''
            }`}
          >
            <div className="text-left leading-tight">
              <span className="block text-[10px] font-black uppercase text-gray-500">
                Peak Brain Score
              </span>
              <span className="text-lg font-black tabular-nums text-brand-blue">
                {stats.overallPbs} <span className="text-xs text-gray-400">/ 1000</span>
              </span>
            </div>
            <div className="h-7 w-0.5 bg-black/15" />
            <div className="text-right leading-tight">
              <span className="block text-[10px] font-black uppercase text-gray-500">Streak</span>
              <span className="text-lg font-black tabular-nums">{stats.dailyStreak}d</span>
            </div>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full relative z-10 flex flex-col">
        <AnimatePresence mode="wait">
          {currentView === 'MENU' && (
            <motion.div
              key="menu"
              initial="initial"
              animate="animate"
              exit="exit"
              variants={{
                initial: { opacity: 0 },
                animate: {
                  opacity: 1,
                  transition: {
                    staggerChildren: 0.08,
                    delayChildren: 0.1,
                    when: 'beforeChildren',
                  },
                },
                exit: {
                  opacity: 0,
                  transition: {
                    staggerChildren: 0.04,
                    staggerDirection: -1,
                    when: 'afterChildren',
                  },
                },
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-8"
            >
              {/* Left Column: PBS Scoreboard + 6 Cognitive Categories */}
              <motion.div
                variants={{
                  initial: { opacity: 0, x: -24 },
                  animate: { opacity: 1, x: 0 },
                  exit: { opacity: 0, x: -16, transition: { duration: 0.18 } },
                }}
                className="md:col-span-4 flex flex-col gap-6"
              >
                {/* PBS Hero Card */}
                <div className="bg-brand-blue border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden flex flex-col text-white">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-widest text-blue-100 block">
                        Peak Brain Score
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-5xl font-black italic tabular-nums leading-none">
                          {stats.overallPbs}
                        </span>
                        <span className="text-sm font-black opacity-75">/ 1000</span>
                      </div>
                    </div>
                    <div className="bg-brand-gold text-black border-2 border-black px-2.5 py-1 rounded-lg text-[10px] font-black uppercase">
                      {overallRank.tier.name}
                    </div>
                  </div>

                  <p className="text-xs font-bold text-blue-100 mb-4">
                    {stats.overallPbs > 0
                      ? `Média da faixa ${stats.profile.ageGroup}: ${cohortBenchmarks.overallAvg} · Top ${100 - cohortPercentile + 1}%`
                      : 'Jogue os desafios para calcular seu PBS pela média dos jogos.'}
                  </p>

                  <div className="bg-white text-gray-900 border-2 border-black p-3.5 rounded-xl mb-4">
                    <p className="text-xs font-black uppercase text-brand-orange mb-1">
                      Desafio Hoje · Neural Prime
                    </p>
                    <p className="text-sm font-bold leading-snug">
                      {isChallengeDoneToday
                        ? 'Desafio diário concluído! Sua sequência foi registrada.'
                        : 'Partida cronometrada com semente diária para elevar seu PBS.'}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5 mt-auto">
                    <button
                      disabled={isChallengeDoneToday}
                      onClick={() => {
                        setCircuitQueue([])
                        setSelectedPuzzle(PUZZLES.find((p) => p.id === 'math-rush') || PUZZLES[0])
                        setSelectedDifficulty('ADAPTIVE')
                        setIsDailyChallenge(true)
                        setCurrentView('TRAINING')
                      }}
                      className={`brutalist-button w-full text-center ${
                        isChallengeDoneToday ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      {isChallengeDoneToday ? 'Desafio Concluído' : 'Jogar Desafio Diário'}
                    </button>

                    {!stats.profile.calibrated && (
                      <button
                        onClick={() => setShowCalibration(true)}
                        className="w-full bg-brand-gold text-black border-4 border-black rounded-xl py-2.5 font-black text-xs uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
                      >
                        Calibrar Nível Inicial
                      </button>
                    )}
                  </div>
                </div>

                {/* 6 Cognitive Categories Breakdown */}
                <div className="bg-white border-4 border-black p-5 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-black uppercase text-xs text-gray-500 tracking-widest">
                      6 Áreas Cognitivas
                    </h3>
                    <button
                      onClick={() => setCurrentView('STATS')}
                      className="text-xs font-black uppercase text-brand-blue underline underline-offset-4"
                    >
                      Ver Radar
                    </button>
                  </div>

                  <div className="space-y-3">
                    {COGNITIVE_CATEGORIES.map((cat) => {
                      const val = categoryScores[cat] || 0
                      const cohortVal = cohortBenchmarks.categories[cat]
                      return (
                        <div key={cat}>
                          <div className="flex justify-between items-center text-[11px] font-black mb-1">
                            <span className="truncate">{cat}</span>
                            <span className="tabular-nums text-gray-700">
                              {val > 0 ? val : '—'}{' '}
                              <span className="text-[10px] text-gray-400 font-bold">
                                / {cohortVal}
                              </span>
                            </span>
                          </div>
                          <div className="relative h-2.5 bg-gray-100 border-2 border-black rounded-full overflow-hidden">
                            <div
                              className="absolute top-0 bottom-0 w-0.5 bg-brand-orange z-10"
                              style={{ left: `${cohortVal / 10}%` }}
                              title={`Média da faixa: ${cohortVal}`}
                            />
                            <div
                              className="h-full bg-brand-blue transition-all duration-300"
                              style={{ width: `${val / 10}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </motion.div>

              {/* Right Column: Game Cards + Extra Mode + Adaptive Circuit Banner */}
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6 content-start">
                {PUZZLES.filter((p) => p.id !== 'time-attack').map((puzzle, idx) => {
                  const colors = [
                    'bg-brand-red',
                    'bg-brand-green',
                    'bg-brand-gold',
                    'bg-brand-orange',
                    'bg-brand-blue',
                    'bg-amber-300',
                  ]
                  const color = colors[idx % colors.length]
                  const isLightBg = idx === 1 || idx === 2 || idx === 5
                  const Icon = IconMap[puzzle.icon as keyof typeof IconMap]
                  const rating = stats.gameRatings[puzzle.id]
                  const gamePbs = rating?.pbs || 0
                  const adaptiveLv = rating?.adaptiveLevel || 3
                  const { tier } = getRankForPbs(gamePbs)

                  return (
                    <motion.div
                      key={puzzle.id}
                      variants={{
                        initial: { opacity: 0, y: 20, scale: 0.96 },
                        animate: { opacity: 1, y: 0, scale: 1 },
                        exit: { opacity: 0, scale: 0.95, transition: { duration: 0.15 } },
                      }}
                      whileHover={{
                        translateY: -6,
                        scale: 1.015,
                        transition: { type: 'spring', stiffness: 400, damping: 18 },
                      }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        setCircuitQueue([])
                        setSelectedPuzzle(puzzle)
                        setSelectedDifficulty('ADAPTIVE')
                        setCurrentView('PUZZLE_DETAIL')
                      }}
                      className={`group cursor-pointer ${color} border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] transition-shadow hover:shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] flex flex-col`}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-12 h-12 bg-white border-4 border-black rounded-xl flex items-center justify-center">
                          {Icon && <Icon size={22} className="text-gray-900" />}
                        </div>
                        <div className="text-right tabular-nums">
                          <span
                            className={`text-[10px] font-black uppercase block ${
                              isLightBg ? 'text-gray-800/75' : 'text-white/80'
                            }`}
                          >
                            PBS Jogo
                          </span>
                          <span
                            className={`text-2xl font-black leading-none ${
                              isLightBg ? 'text-gray-900' : 'text-white'
                            }`}
                          >
                            {gamePbs > 0 ? gamePbs : '—'}
                          </span>
                        </div>
                      </div>

                      <p
                        className={`text-[11px] font-black uppercase tracking-wide mb-1 ${
                          isLightBg ? 'text-gray-800/80' : 'text-white/90'
                        }`}
                      >
                        {puzzle.categories.join(' · ')}
                      </p>

                      <h3
                        className={`text-2xl font-black uppercase leading-tight ${
                          isLightBg ? 'text-gray-900' : 'text-white'
                        }`}
                      >
                        {puzzle.name}
                      </h3>

                      <p
                        className={`font-bold text-sm mt-1.5 mb-5 ${
                          isLightBg ? 'text-gray-900/85' : 'text-white/90'
                        }`}
                      >
                        {puzzle.description}
                      </p>

                      <div
                        className={`mt-auto pt-3 border-t-2 flex items-center justify-between text-xs font-black uppercase tabular-nums ${
                          isLightBg ? 'border-black/15 text-gray-900' : 'border-white/25 text-white'
                        }`}
                      >
                        <span>{rating && rating.gamesPlayed > 0 ? tier.name : 'Sem patente'}</span>
                        <span>Nv. Adaptativo {adaptiveLv}</span>
                      </div>
                    </motion.div>
                  )
                })}

                {(() => {
                  const timeAttackPuzzle = PUZZLES.find((p) => p.id === 'time-attack')
                  if (!timeAttackPuzzle) return null
                  const taRating = stats.gameRatings['time-attack']
                  const taPbs = taRating?.pbs || 0
                  const taLv = taRating?.adaptiveLevel || 3
                  const { tier: taTier } = getRankForPbs(taPbs)

                  return (
                    <motion.div
                      variants={{
                        initial: { opacity: 0, y: 20, scale: 0.98 },
                        animate: { opacity: 1, y: 0, scale: 1 },
                        exit: { opacity: 0, y: 14, transition: { duration: 0.16 } },
                      }}
                      whileHover={{
                        translateY: -4,
                        transition: { type: 'spring', stiffness: 400, damping: 18 },
                      }}
                      className="sm:col-span-2 bg-brand-red border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 bg-white border-4 border-black rounded-2xl flex items-center justify-center shrink-0">
                          <IconMap.Gauge size={28} className="text-gray-900" />
                        </div>
                        <div>
                          <span className="text-[11px] font-black uppercase tracking-wider text-brand-yellow block">
                            Modo Extra · {timeAttackPuzzle.categories.join(' · ')}
                          </span>
                          <h4 className="text-2xl sm:text-3xl font-black uppercase leading-tight">
                            Time Attack
                          </h4>
                          <p className="text-sm font-bold text-white/90 mt-1 max-w-md">
                            {timeAttackPuzzle.description}
                          </p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-black uppercase text-white/95 tabular-nums">
                            <span>PBS: {taPbs > 0 ? taPbs : '—'}</span>
                            <span>
                              {taRating && taRating.gamesPlayed > 0 ? taTier.name : 'Sem patente'}
                            </span>
                            <span>Nv. Adaptativo {taLv}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col gap-2.5 w-full sm:w-auto shrink-0">
                        <button
                          onClick={() => {
                            setCircuitQueue([])
                            setSelectedPuzzle(timeAttackPuzzle)
                            setSelectedDifficulty('ADAPTIVE')
                            setCurrentView('TRAINING')
                          }}
                          className="flex-1 bg-brand-gold text-black border-4 border-black px-6 py-2.5 rounded-2xl font-black text-sm uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all whitespace-nowrap"
                        >
                          Jogar Agora
                        </button>
                        <button
                          onClick={() => {
                            setCircuitQueue([])
                            setSelectedPuzzle(timeAttackPuzzle)
                            setSelectedDifficulty('ADAPTIVE')
                            setCurrentView('PUZZLE_DETAIL')
                          }}
                          className="flex-1 bg-white text-black border-4 border-black px-6 py-2 rounded-2xl font-black text-xs uppercase hover:bg-brand-yellow transition-colors whitespace-nowrap"
                        >
                          Detalhes
                        </button>
                      </div>
                    </motion.div>
                  )
                })()}

                <div className="sm:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <motion.div
                    variants={{
                      initial: { opacity: 0, y: 24, scale: 0.98 },
                      animate: { opacity: 1, y: 0, scale: 1 },
                      exit: { opacity: 0, y: 16, transition: { duration: 0.18 } },
                    }}
                    className="bg-gray-900 border-4 border-black p-6 rounded-3xl flex flex-col justify-between items-start gap-4 shadow-[8px_8px_0px_0px_rgba(249,115,22,0.45)]"
                  >
                    <div className="flex flex-col text-left">
                      <span className="text-brand-orange font-black uppercase text-sm">
                        Circuito Adaptativo · 3 Jogos
                      </span>
                      <h4 className="text-white text-2xl sm:text-3xl font-black tracking-tight uppercase italic">
                        Copa Bio-Sensorial
                      </h4>
                      <p className="text-gray-300 text-xs font-bold mt-1">
                        Treina suas áreas menos desenvolvidas em sequência para equilibrar o PBS.
                      </p>
                    </div>
                    <button
                      onClick={startCircuit}
                      className="w-full bg-white border-4 border-black px-6 py-3 rounded-2xl font-black text-base hover:bg-brand-orange hover:text-white transition-colors"
                    >
                      JOGAR CIRCUITO
                    </button>
                  </motion.div>

                  <motion.div
                    variants={{
                      initial: { opacity: 0, y: 24, scale: 0.98 },
                      animate: { opacity: 1, y: 0, scale: 1 },
                      exit: { opacity: 0, y: 16, transition: { duration: 0.18 } },
                    }}
                    className="bg-brand-blue border-4 border-black p-6 rounded-3xl flex flex-col justify-between items-start gap-4 shadow-[8px_8px_0px_0px_rgba(250,204,21,0.7)]"
                  >
                    <div className="flex flex-col text-left">
                      <span className="text-brand-gold font-black uppercase text-sm">
                        Multiplayer · 1v1 · 60s
                      </span>
                      <h4 className="text-white text-2xl sm:text-3xl font-black tracking-tight uppercase italic">
                        Duelo de Cálculo
                      </h4>
                      <p className="text-blue-100 text-xs font-bold mt-1">
                        Desafie um amigo na mesma sequência de contas: quem fizer mais pontos vence.
                      </p>
                    </div>
                    <button
                      onClick={() => setCurrentView('DUEL')}
                      className="w-full bg-brand-gold text-black border-4 border-black px-6 py-3 rounded-2xl font-black text-base hover:bg-white transition-colors"
                    >
                      CRIAR OU ENTRAR
                    </button>
                  </motion.div>
                </div>
              </div>
            </motion.div>
          )}

          {currentView === 'PUZZLE_DETAIL' && selectedPuzzle && (
            <motion.div
              key="puzzle-detail"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="max-w-2xl mx-auto w-full"
            >
              <button
                onClick={() => setCurrentView('MENU')}
                className="brutalist-button mb-8 inline-flex items-center gap-2"
              >
                <IconMap.ChevronLeft size={14} />
                <span>Voltar</span>
              </button>

              {(() => {
                const rating = stats.gameRatings[selectedPuzzle.id]
                const gamePbs = rating?.pbs || 0
                const bestPbs = rating?.bestPbs || 0
                const adaptiveLv = rating?.adaptiveLevel || 3
                const { tier, progressToNext } = getRankForPbs(gamePbs)

                return (
                  <div className="bg-white brutalist-card p-6 sm:p-8">
                    <div className="flex items-center gap-5 mb-6">
                      <div className="w-20 h-20 bg-brand-blue border-4 border-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] shrink-0">
                        {(() => {
                          const Icon = IconMap[selectedPuzzle.icon as keyof typeof IconMap]
                          return Icon ? <Icon size={38} className="text-white" /> : null
                        })()}
                      </div>
                      <div>
                        <span className="text-xs font-black uppercase text-brand-orange tracking-wider block">
                          {selectedPuzzle.categories.join(' · ')}
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase">
                          {selectedPuzzle.name}
                        </h2>
                      </div>
                    </div>

                    <p className="text-lg font-bold leading-relaxed mb-6 text-gray-600">
                      {selectedPuzzle.description}
                    </p>

                    {/* PBS & Rank Status */}
                    <div className="grid grid-cols-3 gap-4 mb-6">
                      <div className="p-4 bg-brand-yellow border-4 border-black rounded-2xl">
                        <span className="block text-[10px] font-black uppercase text-gray-500 mb-1">
                          PBS do Jogo
                        </span>
                        <span className="text-3xl font-black tabular-nums">{gamePbs}</span>
                        <span className="text-[11px] font-bold text-gray-500 block">
                          Melhor: {bestPbs}
                        </span>
                      </div>

                      <div
                        className={`p-4 border-4 border-black rounded-2xl ${tier.bgClass} ${tier.textClass}`}
                      >
                        <span className="block text-[10px] font-black uppercase opacity-75 mb-1">
                          Patente
                        </span>
                        <span className="text-lg font-black uppercase leading-tight block">
                          {tier.name}
                        </span>
                        <span className="text-[11px] font-bold opacity-80 block">
                          Medalha {tier.medal}
                        </span>
                      </div>

                      <div className="p-4 bg-brand-green/25 border-4 border-black rounded-2xl">
                        <span className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                          Nível Adaptativo
                        </span>
                        <span className="text-3xl font-black tabular-nums">Nv. {adaptiveLv}</span>
                        <span className="text-[11px] font-bold text-gray-600 block">de 20</span>
                      </div>
                    </div>

                    {/* Progress to next medal */}
                    <div className="mb-8 bg-gray-50 border-2 border-black rounded-2xl p-4">
                      <div className="flex justify-between text-xs font-black uppercase mb-1.5">
                        <span>Progresso para próxima patente</span>
                        <span className="tabular-nums">
                          {tier.nextMinPbs
                            ? `${gamePbs} / ${tier.nextMinPbs} PBS`
                            : 'Patente Máxima!'}
                        </span>
                      </div>
                      <div className="h-3 bg-white border-2 border-black rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-blue transition-all"
                          style={{ width: `${progressToNext}%` }}
                        />
                      </div>
                    </div>

                    <div className="mb-8">
                      <span className="block text-[10px] font-black uppercase text-gray-500 mb-3">
                        Modo de Dificuldade
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => setSelectedDifficulty(opt.id)}
                            className={`py-2.5 px-2 border-4 border-black rounded-xl font-black text-[10px] transition-all ${
                              selectedDifficulty === opt.id
                                ? 'bg-brand-blue text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5'
                                : 'bg-white hover:bg-brand-yellow'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4">
                      <button
                        className="flex-1 bg-white border-4 border-black rounded-2xl py-5 font-black text-base tracking-wide uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2"
                        onClick={() => setShowTutorial(true)}
                      >
                        <IconMap.HelpCircle size={20} />
                        Como Jogar
                      </button>
                      <button
                        className="flex-[2] bg-brand-blue text-white border-4 border-black rounded-2xl py-5 font-black text-lg tracking-wide uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all"
                        onClick={() => setCurrentView('TRAINING')}
                      >
                        Começar Treino
                      </button>
                    </div>
                  </div>
                )
              })()}

              <AnimatePresence>
                {showTutorial && selectedPuzzle?.tutorial && (
                  <TutorialOverlay
                    steps={selectedPuzzle.tutorial}
                    onClose={() => setShowTutorial(false)}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {currentView === 'DUEL' && (
            <DuelView
              key="duel"
              stats={stats}
              initialCode={duelInviteCode}
              onExit={() => {
                if (duelInviteCode) window.history.replaceState({}, '', window.location.pathname)
                setCurrentView('MENU')
              }}
            />
          )}

          {currentView === 'TRAINING' && selectedPuzzle && (
            <motion.div
              key={`active-puzzle-${selectedPuzzle.id}-${circuitIndex}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.03 }}
              transition={{ type: 'spring', damping: 20, stiffness: 200 }}
              className="w-full"
            >
              {circuitQueue.length > 0 && (
                <div className="mb-4 bg-gray-900 text-white border-4 border-black rounded-2xl px-5 py-3 flex items-center justify-between">
                  <span className="font-black uppercase text-xs text-brand-orange">
                    Copa Bio-Sensorial · Circuito Adaptativo
                  </span>
                  <span className="font-black text-xs uppercase tabular-nums">
                    Etapa {circuitIndex + 1} de {circuitQueue.length}: {selectedPuzzle.name}
                  </span>
                </div>
              )}

              <div className="bg-white border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-6 sm:p-8 mb-4">
                {(() => {
                  const startLv = resolveStartAdaptiveLevel(
                    selectedDifficulty,
                    stats.gameRatings[selectedPuzzle.id],
                  )
                  const liveCallback = (info: { adaptiveLevel: number; streak?: number }) =>
                    handleLiveProgress(startLv, info)

                  if (selectedPuzzle.id === 'math-rush') {
                    return (
                      <MathRush
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                        isDaily={isDailyChallenge}
                        seed={isDailyChallenge ? getDailySeed() : undefined}
                      />
                    )
                  }
                  if (selectedPuzzle.id === 'grid-memory') {
                    return (
                      <GridMemory
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                      />
                    )
                  }
                  if (selectedPuzzle.id === 'stroop-test') {
                    return (
                      <StroopTest
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                      />
                    )
                  }
                  if (selectedPuzzle.id === 'shape-stack') {
                    return (
                      <ShapeStack
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                      />
                    )
                  }
                  if (selectedPuzzle.id === 'pattern-pursuit') {
                    return (
                      <PatternPursuit
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                      />
                    )
                  }
                  if (selectedPuzzle.id === 'neural-react') {
                    return (
                      <NeuralReact
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                      />
                    )
                  }
                  if (selectedPuzzle.id === 'time-attack') {
                    return (
                      <TimeAttack
                        difficulty={selectedDifficulty}
                        initialAdaptiveLevel={startLv}
                        onLiveProgress={liveCallback}
                        onFinish={handleFinishPuzzle}
                      />
                    )
                  }
                  return null
                })()}
              </div>

              <button
                onClick={() => {
                  setCircuitQueue([])
                  setCircuitIndex(0)
                  setCurrentView('MENU')
                }}
                className="brutalist-button"
              >
                Cancelar
              </button>
            </motion.div>
          )}

          {currentView === 'RESULTS' && lastResult && (
            <motion.div
              key="results"
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ type: 'spring', damping: 18, stiffness: 220 }}
              className="max-w-lg mx-auto w-full text-center"
            >
              {(() => {
                const updatedRating = stats.gameRatings[lastResult.puzzleId]
                const gameRank = getRankForPbs(updatedRating?.pbs || lastResult.sessionPbs)

                return (
                  <>
                    <div className="bg-brand-blue border-4 border-black p-8 sm:p-10 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-6 relative overflow-hidden text-white">
                      <span className="text-xs font-black tracking-[0.2em] opacity-85 mb-2 block uppercase">
                        PBS da Partida · {selectedPuzzle?.name}
                      </span>
                      <h2 className="text-7xl font-black tracking-tighter mb-2 italic tabular-nums">
                        {lastResult.sessionPbs}
                      </h2>
                      <div className="flex items-center justify-center gap-3 text-sm font-black uppercase">
                        <span className="bg-black/25 px-3 py-1 rounded-lg tabular-nums">
                          PBS Jogo: {updatedRating?.pbs || lastResult.sessionPbs}{' '}
                          <span
                            className={
                              lastResult.gamePbsDelta >= 0 ? 'text-brand-green' : 'text-brand-red'
                            }
                          >
                            ({lastResult.gamePbsDelta >= 0 ? '+' : ''}
                            {lastResult.gamePbsDelta})
                          </span>
                        </span>
                        <span className="bg-black/25 px-3 py-1 rounded-lg tabular-nums">
                          PBS Geral: {stats.overallPbs}{' '}
                          <span
                            className={
                              lastResult.pbsDelta >= 0 ? 'text-brand-gold' : 'text-brand-red'
                            }
                          >
                            ({lastResult.pbsDelta >= 0 ? '+' : ''}
                            {lastResult.pbsDelta})
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                      <div className="bg-white border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                        <span className="text-[10px] font-black uppercase text-gray-500 block mb-1">
                          Precisão
                        </span>
                        <span className="text-2xl font-black tabular-nums">
                          {(lastResult.accuracy * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="bg-white border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                        <span className="text-[10px] font-black uppercase text-gray-500 block mb-1">
                          Tempo
                        </span>
                        <span className="text-2xl font-black tabular-nums">
                          {(lastResult.timeSpent / 1000).toFixed(1)}s
                        </span>
                      </div>
                      <div className="bg-brand-yellow border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                        <span className="text-[10px] font-black uppercase text-gray-500 block mb-1">
                          Nível Adaptativo
                        </span>
                        <span className="text-xl font-black tabular-nums">
                          Nv. {lastResult.adaptiveLevelStart} → {lastResult.adaptiveLevelEnd}
                        </span>
                      </div>
                      <div
                        className={`border-4 border-black p-4 rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${gameRank.tier.bgClass} ${gameRank.tier.textClass}`}
                      >
                        <span className="text-[10px] font-black uppercase opacity-75 block mb-1">
                          Patente
                        </span>
                        <span className="text-sm font-black uppercase block">
                          {gameRank.tier.name}
                        </span>
                      </div>
                    </div>

                    <div className="bg-white border-4 border-black rounded-2xl p-4 mb-6 text-left">
                      <span className="text-[10px] font-black uppercase text-gray-500 block mb-2">
                        Áreas Cognitivas Alimentadas
                      </span>
                      <div className="flex flex-wrap gap-3 text-sm font-black">
                        {lastResult.categories.map((cat) => (
                          <span key={cat} className="text-brand-blue">
                            {cat}: {categoryScores[cat]} / 1000
                          </span>
                        ))}
                      </div>
                    </div>

                    {hasMoreInCircuit ? (
                      <button
                        onClick={handleNextInCircuit}
                        className="w-full bg-brand-orange border-4 border-black p-5 rounded-2xl font-black text-xl text-white uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
                      >
                        Próximo Jogo do Circuito ({circuitIndex + 2}/{circuitQueue.length})
                      </button>
                    ) : isCircuitFinished ? (
                      <button
                        onClick={handleNextInCircuit}
                        className="w-full bg-brand-green border-4 border-black p-5 rounded-2xl font-black text-xl text-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
                      >
                        Circuito Concluído · Ver Neuro Perfil
                      </button>
                    ) : (
                      <div className="flex gap-3">
                        <button
                          onClick={() => setCurrentView('TRAINING')}
                          className="flex-1 bg-white border-4 border-black p-4 rounded-2xl font-black text-base uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
                        >
                          Jogar Novamente
                        </button>
                        <button
                          onClick={() => setCurrentView('MENU')}
                          className="flex-1 bg-brand-orange border-4 border-black p-4 rounded-2xl font-black text-base text-white uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
                        >
                          Menu Principal
                        </button>
                      </div>
                    )}
                  </>
                )
              })()}
            </motion.div>
          )}

          {currentView === 'STATS' && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -24 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="max-w-5xl mx-auto w-full space-y-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <button onClick={() => setCurrentView('MENU')} className="brutalist-button">
                    <IconMap.ChevronLeft size={16} />
                  </button>
                  <div>
                    <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase">
                      Neuro Perfil · {stats.profile.name}
                    </h2>
                    <p className="text-xs font-bold text-gray-500">
                      {cohortBenchmarks.label} · {stats.profile.occupation}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button onClick={() => setShowCalibration(true)} className="brutalist-button">
                    Calibrar
                  </button>
                  <button onClick={() => setRankingModalTab('public')} className="brutalist-button">
                    Ranking Público
                  </button>
                  <button onClick={() => setRankingModalTab('cohort')} className="brutalist-button">
                    Comparar Faixa
                  </button>
                  <button
                    onClick={async () => {
                      const { exportCognitiveProfilePdf } = await import('./lib/pdfExport')
                      exportCognitiveProfilePdf(stats)
                      setPdfExported(true)
                      window.setTimeout(() => setPdfExported(false), 2500)
                    }}
                    className={`border-4 border-black rounded-xl px-5 py-2 font-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] uppercase text-xs active:translate-y-[2px] active:shadow-none transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      pdfExported
                        ? 'bg-brand-green text-black'
                        : 'bg-brand-gold text-black hover:-translate-y-0.5'
                    }`}
                  >
                    <IconMap.FileDown size={15} />
                    <span>{pdfExported ? 'PDF Exportado!' : 'Exportar PDF'}</span>
                  </button>
                </div>
              </div>

              {/* Top KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-brand-blue text-white border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-xs font-black uppercase opacity-80 block mb-1">
                    Peak Brain Score (PBS)
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-6xl font-black italic tabular-nums">
                      {stats.overallPbs}
                    </span>
                    <span className="text-sm font-black opacity-75">/ 1000</span>
                  </div>
                  <span className="text-xs font-bold block mt-2">
                    Patente: {overallRank.tier.name} · Medalha {overallRank.tier.medal}
                  </span>
                </div>

                <div className="bg-brand-gold border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-xs font-black uppercase text-gray-800/70 block mb-1">
                    Comparação Etária
                  </span>
                  <span className="text-5xl font-black italic tabular-nums block">
                    {stats.overallPbs > 0 ? `Top ${100 - cohortPercentile + 1}%` : '--'}
                  </span>
                  <span className="text-xs font-bold text-gray-900 block mt-2">
                    Média da faixa {stats.profile.ageGroup}: {cohortBenchmarks.overallAvg} PBS
                  </span>
                </div>

                <div className="bg-brand-red border-4 border-black p-6 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-white">
                  <span className="text-xs font-black uppercase opacity-80 block mb-1">
                    Sessões & Sequência
                  </span>
                  <span className="text-5xl font-black italic tabular-nums block">
                    {stats.sessions.length} jogos
                  </span>
                  <span className="text-xs font-bold block mt-2">
                    Streak diário: {stats.dailyStreak} dias
                  </span>
                </div>
              </div>

              {/* PBS Evolution Over Days / Sessions */}
              <PbsEvolutionChart
                sessions={stats.sessions}
                currentOverallPbs={stats.overallPbs}
                cohortOverallAvg={cohortBenchmarks.overallAvg}
                cohortLabel={cohortBenchmarks.label}
                gameRatings={stats.gameRatings}
              />

              {/* Radar + 6 Categories */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border-4 border-black rounded-3xl p-6 sm:p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <div className="lg:col-span-5 flex flex-col items-center justify-center">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-3">
                    Mapa Cognitivo (Você vs Faixa Etária)
                  </h3>
                  <CognitiveRadar
                    userScores={categoryScores}
                    cohortScores={cohortBenchmarks.categories}
                    size={270}
                  />
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 content-center">
                  {COGNITIVE_CATEGORIES.map((cat) => {
                    const score = categoryScores[cat] || 0
                    const avg = cohortBenchmarks.categories[cat]
                    const diff = score - avg
                    return (
                      <div key={cat} className="border-2 border-black rounded-2xl p-4 bg-gray-50">
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-black text-sm uppercase">{cat}</span>
                          <span className="font-black text-xl text-brand-blue tabular-nums">
                            {score}
                          </span>
                        </div>
                        <div className="relative h-2.5 bg-white border border-black rounded-full overflow-hidden mb-1.5">
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-brand-orange z-10"
                            style={{ left: `${avg / 10}%` }}
                          />
                          <div
                            className="h-full bg-brand-blue"
                            style={{ width: `${score / 10}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] font-bold text-gray-500 tabular-nums">
                          <span>Média faixa: {avg}</span>
                          {score > 0 && (
                            <span className={diff >= 0 ? 'text-green-700' : 'text-red-600'}>
                              {diff >= 0 ? `+${diff}` : diff}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Individual Games & Ranks */}
              <div className="bg-white border-4 border-black rounded-3xl p-6 sm:p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-4">
                  Pontuação por Jogo (Média Direta do PBS Geral)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {PUZZLES.map((puzzle) => {
                    const rating = stats.gameRatings[puzzle.id]
                    const pbs = rating?.pbs || 0
                    const { tier, progressToNext } = getRankForPbs(pbs)
                    return (
                      <div
                        key={puzzle.id}
                        className="border-4 border-black rounded-2xl p-4 flex flex-col justify-between bg-brand-yellow/40"
                      >
                        <div>
                          <div className="flex justify-between items-start mb-1">
                            <span className="font-black uppercase text-base">{puzzle.name}</span>
                            <span className="font-black text-2xl text-brand-blue tabular-nums">
                              {pbs}
                            </span>
                          </div>
                          <p className="text-[11px] font-bold text-gray-600 mb-3">
                            {puzzle.categories.join(' · ')}
                          </p>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-black uppercase mb-1 tabular-nums">
                            <span>
                              {tier.name} ({tier.medal})
                            </span>
                            <span>Nv. {rating?.adaptiveLevel || 3}</span>
                          </div>
                          <div className="h-2 bg-white border border-black rounded-full overflow-hidden">
                            <div
                              className="h-full bg-brand-green"
                              style={{ width: `${progressToNext}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Achievements */}
              <div className="bg-white border-4 border-black rounded-3xl p-6 sm:p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-4">
                  Conquistas Cognitivas ({stats.unlockedAchievements.length}/{ACHIEVEMENTS.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {ACHIEVEMENTS.map((ach) => {
                    const unlocked = stats.unlockedAchievements.includes(ach.id)
                    return (
                      <div
                        key={ach.id}
                        className={`border-2 border-black rounded-2xl p-4 flex items-start gap-3 ${
                          unlocked ? 'bg-brand-green/25' : 'bg-gray-100 opacity-60'
                        }`}
                      >
                        <IconMap.Award
                          size={22}
                          className={`shrink-0 mt-0.5 ${
                            unlocked ? 'text-brand-blue' : 'text-gray-400'
                          }`}
                        />
                        <div>
                          <p className="font-black text-sm uppercase">{ach.title}</p>
                          <p className="text-xs font-bold text-gray-600 mt-0.5">
                            {ach.description}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* History */}
              <div className="bg-white border-4 border-black rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
                <div className="p-5 bg-black text-white flex justify-between items-center">
                  <span className="font-black uppercase text-sm tracking-widest">
                    Histórico Neural
                  </span>
                  <IconMap.History size={20} className="text-brand-orange" />
                </div>
                <div className="divide-y-4 divide-black">
                  {stats.sessions
                    .slice(-10)
                    .reverse()
                    .map((session, i) => {
                      const res = session.results[0]
                      const puz = PUZZLES.find((p) => p.id === res.puzzleId)
                      return (
                        <div
                          key={session.id || i}
                          className="p-5 flex justify-between items-center bg-white hover:bg-brand-yellow transition-colors"
                        >
                          <div className="flex flex-col">
                            <span className="text-base font-black uppercase">
                              {puz?.name || res.puzzleId}
                            </span>
                            <span className="text-xs font-bold text-gray-500">
                              {new Date(session.timestamp).toLocaleDateString('pt-BR')} ·{' '}
                              {res.category} · Nv. {res.adaptiveLevelEnd || 3}
                            </span>
                          </div>
                          <div className="text-right tabular-nums">
                            <span className="text-xl font-black text-brand-blue block">
                              {res.sessionPbs ?? res.score} PBS
                            </span>
                            {typeof res.gamePbsDelta === 'number' && (
                              <span
                                className={`text-xs font-black ${
                                  res.gamePbsDelta >= 0 ? 'text-green-700' : 'text-red-600'
                                }`}
                              >
                                {res.gamePbsDelta >= 0 ? `+${res.gamePbsDelta}` : res.gamePbsDelta}{' '}
                                no jogo
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  {stats.sessions.length === 0 && (
                    <div className="p-16 text-center text-gray-400 font-black uppercase tracking-[0.15em]">
                      Nenhuma partida registrada ainda
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="mt-12 max-w-5xl mx-auto w-full flex flex-col md:flex-row justify-between items-center gap-4 pt-8 border-t-4 border-black/10">
        <div className="flex flex-wrap gap-4">
          <button onClick={() => setCurrentView('DUEL')} className="brutalist-button">
            Duelo 1v1
          </button>
          <button onClick={() => setRankingModalTab('public')} className="brutalist-button">
            Ranking
          </button>
          <button onClick={() => setShowConfig(true)} className="brutalist-button">
            Config
          </button>
        </div>
        <p className="text-gray-500 font-black uppercase text-[10px] tracking-widest">
          © 2026 NeuroSync Labs · Treinamento Cognitivo Adaptativo
        </p>
      </footer>

      {/* Modals */}
      {showCalibration && (
        <CalibrationModal
          initialProfile={stats.profile}
          onComplete={handleCalibrationComplete}
          onSkip={() => {
            setStats((prev) => ({
              ...prev,
              profile: { ...prev.profile, calibrated: true },
            }))
            setShowCalibration(false)
          }}
        />
      )}

      {rankingModalTab && (
        <RankingModal
          stats={stats}
          initialTab={rankingModalTab}
          onClose={() => setRankingModalTab(null)}
        />
      )}

      {showConfig && (
        <ProfileConfigModal
          profile={stats.profile}
          onSave={(updated) =>
            setStats((prev) => ({
              ...prev,
              profile: updated,
            }))
          }
          onRecalibrate={() => setShowCalibration(true)}
          onResetAll={() => {
            const fresh = createInitialStats()
            seenAchievementsRef.current = new Set()
            setAchievementToasts([])
            setStats(fresh)
            saveStats(fresh)
          }}
          onClose={() => setShowConfig(false)}
        />
      )}

      {/* Floating Achievement Toast Banner */}
      <AchievementToast items={achievementToasts} onDismiss={dismissToast} />
    </div>
  )
}
