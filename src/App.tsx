/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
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

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  Memória: 'Memória',
  'Resolução de Problemas': 'Problemas',
  'Agilidade Mental': 'Agilidade',
  Foco: 'Foco',
  Emoção: 'Emoção',
  Linguagem: 'Linguagem',
}

const GAME_ACCENTS: Record<string, string> = {
  'math-rush': 'bg-brand-red text-white',
  'grid-memory': 'bg-brand-green text-black',
  'stroop-test': 'bg-brand-gold text-black',
  'shape-stack': 'bg-brand-orange text-white',
  'pattern-pursuit': 'bg-brand-blue text-white',
  'neural-react': 'bg-amber-200 text-black',
}

function MobileNavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex flex-col items-center justify-center gap-1 min-h-14 px-2 py-2 text-[10px] font-black uppercase transition-colors ${
        active ? 'text-brand-blue bg-brand-yellow' : 'text-gray-600 active:bg-gray-100'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

export default function App() {
  const [duelInviteCode] = useState(() => readDuelInviteCode(window.location.search))
  const [currentView, setCurrentView] = useState<View>(() => (duelInviteCode ? 'DUEL' : 'MENU'))
  const [selectedPuzzle, setSelectedPuzzle] = useState<PuzzleConfig | null>(null)
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('ADAPTIVE')
  const [lastResult, setLastResult] = useState<PuzzleResult | null>(null)
  const [showTutorial, setShowTutorial] = useState(false)
  const [showCalibration, setShowCalibration] = useState(false)
  const [rankingModalTab, setRankingModalTab] = useState<RankingTab | null>(null)
  const [duelPlaying, setDuelPlaying] = useState(false)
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
    <div className="min-h-screen flex flex-col font-sans overflow-x-hidden px-4 pt-4 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-8">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 sm:gap-3 mb-5 sm:mb-10 max-w-5xl mx-auto w-full">
        <button
          type="button"
          className="flex items-center gap-2 sm:gap-4 min-w-0 text-left"
          onClick={() => {
            setCircuitQueue([])
            setCurrentView('MENU')
          }}
          aria-label="Voltar ao início"
        >
          <span className="bg-brand-blue w-9 h-9 sm:w-14 sm:h-14 border-[3px] sm:border-4 border-black rounded-lg sm:rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] shrink-0">
            <IconMap.Brain size={20} className="text-white sm:hidden" />
            <IconMap.Brain size={28} className="text-white hidden sm:block" />
          </span>
          <span className="min-w-0">
            <span className="block text-xl sm:text-4xl font-black text-gray-900 tracking-tight uppercase leading-none truncate">
              NeuroSync
            </span>
            <span className="block text-[10px] sm:text-xs font-bold text-gray-500 mt-1 truncate">
              {stats.profile.name} · Faixa {stats.profile.ageGroup}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowConfig(true)}
            aria-label="Configurações"
            className="sm:hidden w-9 h-9 bg-white border-[3px] border-black rounded-lg flex items-center justify-center shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none text-gray-700"
          >
            <IconMap.Settings size={16} />
          </button>

          <button
            type="button"
            onClick={toggleMusic}
            aria-label={musicEnabled ? 'Desativar som' : 'Ativar som'}
            className={`w-9 h-9 sm:w-12 sm:h-12 bg-white border-[3px] sm:border-4 border-black rounded-lg sm:rounded-xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-colors ${
              musicEnabled ? 'text-brand-orange' : 'text-gray-500'
            }`}
          >
            {musicEnabled ? <IconMap.Volume2 size={16} /> : <IconMap.VolumeX size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setCurrentView('STATS')}
            className={`hidden sm:flex items-center gap-4 bg-white border-4 border-black py-2 px-5 rounded-full shadow-[4px_4px_0_0_#000] hover:-translate-y-0.5 transition-[transform,box-shadow] ${
              currentView === 'STATS' ? 'ring-2 ring-brand-orange' : ''
            }`}
          >
            <span className="text-left leading-tight">
              <span className="block text-[10px] font-black uppercase text-gray-500">
                Peak Brain Score
              </span>
              <span className="text-lg font-black tabular-nums text-brand-blue">
                {stats.overallPbs} <span className="text-xs text-gray-400">/ 1000</span>
              </span>
            </span>
            <span className="h-7 w-0.5 bg-black/15" />
            <span className="text-right leading-tight">
              <span className="block text-[10px] font-black uppercase text-gray-500">Streak</span>
              <span className="text-lg font-black tabular-nums">{stats.dailyStreak}d</span>
            </span>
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
                <div className="bg-brand-blue border-4 border-black p-5 sm:p-6 rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] relative overflow-hidden flex flex-col text-white">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-blue-100 block">
                        Peak Brain Score
                      </span>
                      <div className="flex items-baseline gap-1 sm:gap-1.5 mt-1 whitespace-nowrap">
                        <span className="text-5xl sm:text-5xl font-black italic tabular-nums leading-none">
                          {stats.overallPbs}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-blue-100">/ 1000</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 sm:gap-1.5 shrink-0">
                      <span className="bg-brand-gold text-black border-2 border-black px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg text-[9px] sm:text-[10px] font-black uppercase">
                        {overallRank.tier.name}
                      </span>
                      <span className="text-[11px] font-bold text-blue-100 tabular-nums">
                        Sequência {stats.dailyStreak}d
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-bold text-blue-100 mt-3 mb-4">
                    {stats.overallPbs > 0
                      ? `Média da faixa ${stats.profile.ageGroup}: ${cohortBenchmarks.overallAvg} · Top ${100 - cohortPercentile + 1}%`
                      : 'Jogue os desafios para calcular seu PBS pela média dos jogos.'}
                  </p>

                  <div className="bg-white text-gray-900 border-2 border-black p-3 rounded-xl mb-4 shadow-[3px_3px_0_0_rgba(0,0,0,0.25)]">
                    <p className="text-[11px] font-black uppercase text-brand-orange mb-0.5">
                      Desafio de hoje · Neural Prime
                    </p>
                    <p className="text-[13px] sm:text-sm font-bold leading-snug">
                      {isChallengeDoneToday
                        ? 'Desafio diário concluído. Sua sequência foi registrada.'
                        : 'Partida cronometrada com semente diária para elevar seu PBS.'}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 mt-auto">
                    <button
                      disabled={isChallengeDoneToday}
                      onClick={() => {
                        setCircuitQueue([])
                        setSelectedPuzzle(PUZZLES.find((p) => p.id === 'math-rush') || PUZZLES[0])
                        setSelectedDifficulty('ADAPTIVE')
                        setIsDailyChallenge(true)
                        setCurrentView('TRAINING')
                      }}
                      className={`w-full border-4 border-black rounded-xl min-h-12 px-4 py-3 font-black uppercase text-sm transition-[transform,box-shadow] ${
                        isChallengeDoneToday
                          ? 'bg-white/95 text-blue-950 border-blue-950 cursor-not-allowed'
                          : 'bg-brand-gold text-black shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none'
                      }`}
                    >
                      {isChallengeDoneToday ? 'Desafio concluído' : 'Jogar desafio diário'}
                    </button>

                    {!stats.profile.calibrated && (
                      <button
                        onClick={() => setShowCalibration(true)}
                        className="w-full bg-white text-gray-900 border-4 border-black rounded-xl min-h-11 py-2.5 font-black text-xs uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
                      >
                        Calibrar nível inicial
                      </button>
                    )}
                  </div>
                </div>

                {/* 6 Cognitive Categories Breakdown */}
                <div className="bg-white border-4 border-black p-4 sm:p-5 rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-black uppercase text-[11px] sm:text-xs text-gray-600 tracking-wider">
                      6 áreas cognitivas
                    </h3>
                    <button
                      onClick={() => setCurrentView('STATS')}
                      className="text-[11px] sm:text-xs font-black uppercase text-brand-blue underline underline-offset-4"
                    >
                      Ver radar
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-1">
                    {COGNITIVE_CATEGORIES.map((cat) => {
                      const val = categoryScores[cat] || 0
                      const cohortVal = cohortBenchmarks.categories[cat]
                      return (
                        <div key={cat} className="min-w-0">
                          <div className="flex justify-between items-baseline gap-1.5 text-[11px] font-black mb-1">
                            <span className="truncate md:hidden">
                              {SHORT_CATEGORY_LABELS[cat] ?? cat}
                            </span>
                            <span className="truncate hidden md:inline">{cat}</span>
                            <span className="tabular-nums text-gray-700 shrink-0">
                              {val > 0 ? val : '—'}{' '}
                              <span className="text-[10px] text-gray-500 font-bold">
                                /{cohortVal}
                              </span>
                            </span>
                          </div>
                          <div className="relative h-2 bg-gray-100 border-2 border-black rounded-full overflow-hidden">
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
              <div className="md:col-span-8 grid grid-cols-2 gap-3 sm:gap-5 content-start">
                {PUZZLES.filter((p) => p.id !== 'time-attack').map((puzzle) => {
                  const Icon = IconMap[puzzle.icon as keyof typeof IconMap]
                  const rating = stats.gameRatings[puzzle.id]
                  const gamePbs = rating?.pbs || 0
                  const adaptiveLv = rating?.adaptiveLevel || 3
                  const { tier } = getRankForPbs(gamePbs)

                  return (
                    <motion.div
                      key={puzzle.id}
                      variants={{
                        initial: { opacity: 0, y: 16 },
                        animate: { opacity: 1, y: 0 },
                        exit: { opacity: 0, transition: { duration: 0.12 } },
                      }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        setCircuitQueue([])
                        setSelectedPuzzle(puzzle)
                        setSelectedDifficulty('ADAPTIVE')
                        setCurrentView('PUZZLE_DETAIL')
                      }}
                      className="group cursor-pointer bg-white border-[3px] sm:border-4 border-black p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000] flex flex-col min-w-0 transition-[transform,box-shadow] active:translate-y-[2px] active:shadow-none sm:hover:-translate-y-1 sm:hover:shadow-[8px_8px_0_0_#000]"
                    >
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div
                          className={`w-9 h-9 sm:w-11 sm:h-11 border-2 sm:border-[3px] border-black rounded-xl flex items-center justify-center shrink-0 ${
                            GAME_ACCENTS[puzzle.id] ?? 'bg-brand-blue text-white'
                          }`}
                        >
                          {Icon && <Icon size={20} />}
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="text-[9px] sm:text-[10px] font-black uppercase text-gray-500 block leading-none">
                            PBS
                          </span>
                          <span className="text-lg sm:text-2xl font-black leading-tight text-brand-blue">
                            {gamePbs > 0 ? gamePbs : '—'}
                          </span>
                        </div>
                      </div>

                      <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1 truncate">
                        <span className="sm:hidden">
                          {SHORT_CATEGORY_LABELS[puzzle.category] ?? puzzle.category}
                        </span>
                        <span className="hidden sm:inline">
                          {puzzle.categories
                            .map((category) => SHORT_CATEGORY_LABELS[category] ?? category)
                            .join(' · ')}
                        </span>
                      </p>

                      <h3 className="text-base sm:text-xl font-black uppercase leading-tight">
                        {puzzle.name}
                      </h3>

                      <p className="hidden sm:block font-bold text-sm text-gray-600 mt-1.5 mb-4 line-clamp-2">
                        {puzzle.description}
                      </p>

                      <div className="mt-auto pt-2.5 sm:pt-3 border-t-2 border-black/10 flex items-center justify-between gap-2 text-[9px] sm:text-[11px] font-black uppercase tabular-nums text-gray-700">
                        <span className="truncate">
                          {rating && rating.gamesPlayed > 0 ? tier.name : 'Sem patente'}
                        </span>
                        <span className="shrink-0">Nv. {adaptiveLv}</span>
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
                        initial: { opacity: 0, y: 16 },
                        animate: { opacity: 1, y: 0 },
                        exit: { opacity: 0, transition: { duration: 0.12 } },
                      }}
                      className="col-span-2 bg-brand-red border-4 border-black p-4 sm:p-5 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000] text-white flex flex-col gap-4"
                    >
                      <div className="flex items-start gap-3 sm:gap-4">
                        <div className="w-11 h-11 sm:w-14 sm:h-14 bg-brand-gold border-2 sm:border-[3px] border-black rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0">
                          <IconMap.Gauge size={24} className="text-black" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-brand-yellow block">
                            Modo extra · {timeAttackPuzzle.categories.join(' · ')}
                          </span>
                          <h4 className="text-xl sm:text-3xl font-black uppercase leading-tight">
                            Time Attack
                          </h4>
                          <p className="text-xs sm:text-sm font-bold text-red-50 mt-1">
                            {timeAttackPuzzle.description}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-black uppercase text-white/95 tabular-nums">
                            <span>PBS: {taPbs > 0 ? taPbs : '—'}</span>
                            <span>
                              {taRating && taRating.gamesPlayed > 0 ? taTier.name : 'Sem patente'}
                            </span>
                            <span>Nv. {taLv}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 w-full">
                        <button
                          onClick={() => {
                            setCircuitQueue([])
                            setSelectedPuzzle(timeAttackPuzzle)
                            setSelectedDifficulty('ADAPTIVE')
                            setCurrentView('TRAINING')
                          }}
                          className="bg-brand-gold text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] whitespace-nowrap"
                        >
                          Jogar agora
                        </button>
                        <button
                          onClick={() => {
                            setCircuitQueue([])
                            setSelectedPuzzle(timeAttackPuzzle)
                            setSelectedDifficulty('ADAPTIVE')
                            setCurrentView('PUZZLE_DETAIL')
                          }}
                          className="bg-white text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase active:bg-gray-100 transition-colors whitespace-nowrap"
                        >
                          Detalhes
                        </button>
                      </div>
                    </motion.div>
                  )
                })()}

                <div className="col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
                  <motion.div
                    variants={{
                      initial: { opacity: 0, y: 16 },
                      animate: { opacity: 1, y: 0 },
                      exit: { opacity: 0, transition: { duration: 0.12 } },
                    }}
                    className="bg-gray-900 border-4 border-black p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex flex-col justify-between items-start gap-3 shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000]"
                  >
                    <div className="flex flex-col text-left">
                      <span className="text-orange-400 font-black uppercase text-[11px] sm:text-xs tracking-wide">
                        Circuito adaptativo · 3 jogos
                      </span>
                      <h4 className="text-white text-lg sm:text-2xl font-black tracking-tight uppercase leading-tight mt-0.5">
                        Copa Bio-Sensorial
                      </h4>
                      <p className="text-gray-300 text-[11px] sm:text-xs font-bold mt-1">
                        Treine as áreas mais fracas em sequência para equilibrar o PBS.
                      </p>
                    </div>
                    <button
                      onClick={startCircuit}
                      className="w-full bg-white text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-colors sm:hover:bg-brand-gold"
                    >
                      Jogar circuito
                    </button>
                  </motion.div>

                  <motion.div
                    variants={{
                      initial: { opacity: 0, y: 16 },
                      animate: { opacity: 1, y: 0 },
                      exit: { opacity: 0, transition: { duration: 0.12 } },
                    }}
                    className="bg-brand-blue border-4 border-black p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex flex-col justify-between items-start gap-3 shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000]"
                  >
                    <div className="flex flex-col text-left">
                      <span className="text-brand-gold font-black uppercase text-[11px] sm:text-xs tracking-wide">
                        Multiplayer · 1v1 · 60s
                      </span>
                      <h4 className="text-white text-lg sm:text-2xl font-black tracking-tight uppercase leading-tight mt-0.5">
                        Duelo de Cálculo
                      </h4>
                      <p className="text-blue-100 text-[11px] sm:text-xs font-bold mt-1">
                        Desafie um amigo na mesma sequência de contas.
                      </p>
                    </div>
                    <button
                      onClick={() => setCurrentView('DUEL')}
                      className="w-full bg-brand-gold text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-colors sm:hover:bg-white"
                    >
                      Criar ou entrar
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
                className="brutalist-button mb-4 sm:mb-8"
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
                  <div className="bg-white brutalist-card p-4 sm:p-8">
                    <div className="flex items-center gap-3 sm:gap-5 mb-4 sm:mb-6">
                      <div className="w-14 h-14 sm:w-20 sm:h-20 bg-brand-blue border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] shrink-0">
                        {(() => {
                          const Icon = IconMap[selectedPuzzle.icon as keyof typeof IconMap]
                          return Icon ? <Icon size={28} className="text-white" /> : null
                        })()}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] sm:text-xs font-black uppercase text-brand-orange tracking-wider block">
                          {selectedPuzzle.categories.join(' · ')}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-black tracking-tight uppercase leading-tight">
                          {selectedPuzzle.name}
                        </h2>
                      </div>
                    </div>

                    <p className="text-sm sm:text-lg font-bold leading-relaxed mb-4 sm:mb-6 text-gray-600">
                      {selectedPuzzle.description}
                    </p>

                    {/* PBS & Rank Status */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-5 sm:mb-6">
                      <div className="p-2.5 sm:p-4 bg-brand-yellow border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl">
                        <span className="block text-[9px] sm:text-[10px] font-black uppercase text-gray-600 mb-0.5 sm:mb-1">
                          PBS
                        </span>
                        <span className="text-2xl sm:text-3xl font-black tabular-nums">
                          {gamePbs}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold text-gray-600 block">
                          Melhor {bestPbs}
                        </span>
                      </div>

                      <div
                        className={`p-2.5 sm:p-4 border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl ${tier.bgClass} ${tier.textClass}`}
                      >
                        <span className="block text-[9px] sm:text-[10px] font-black uppercase opacity-75 mb-0.5 sm:mb-1">
                          Patente
                        </span>
                        <span className="text-[10px] sm:text-lg font-black uppercase leading-tight block break-words">
                          {tier.name}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold opacity-80 block">
                          {tier.medal}
                        </span>
                      </div>

                      <div className="p-2.5 sm:p-4 bg-brand-green/25 border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl">
                        <span className="block text-[9px] sm:text-[10px] font-black uppercase text-gray-600 mb-0.5 sm:mb-1">
                          Nível
                        </span>
                        <span className="text-2xl sm:text-3xl font-black tabular-nums">
                          Nv. {adaptiveLv}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold text-gray-600 block">
                          de 20
                        </span>
                      </div>
                    </div>

                    {/* Progress to next medal */}
                    <div className="mb-4 sm:mb-8 bg-gray-50 border-2 border-black rounded-xl sm:rounded-2xl p-2.5 sm:p-4">
                      <div className="flex justify-between gap-2 text-[11px] sm:text-xs font-black uppercase mb-1.5">
                        <span>Próxima patente</span>
                        <span className="tabular-nums shrink-0">
                          {tier.nextMinPbs
                            ? `${gamePbs} / ${tier.nextMinPbs} PBS`
                            : 'Patente máxima'}
                        </span>
                      </div>
                      <div className="h-3 bg-white border-2 border-black rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-blue transition-all"
                          style={{ width: `${progressToNext}%` }}
                        />
                      </div>
                    </div>

                    <div className="mb-4 sm:mb-8">
                      <span className="block text-[10px] font-black uppercase text-gray-600 mb-2">
                        Dificuldade
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => setSelectedDifficulty(opt.id)}
                            className={`min-h-10 py-2 px-2 border-2 sm:border-4 border-black rounded-xl font-black text-[10px] transition-colors ${
                              selectedDifficulty === opt.id
                                ? 'bg-brand-blue text-white shadow-[2px_2px_0_0_#000]'
                                : 'bg-white active:bg-brand-yellow sm:hover:bg-brand-yellow'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-4">
                      <button
                        className="flex-1 bg-white border-4 border-black rounded-xl sm:rounded-2xl min-h-12 py-3 sm:py-5 font-black text-xs sm:text-base tracking-wide uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] flex items-center justify-center gap-2"
                        onClick={() => setShowTutorial(true)}
                      >
                        <IconMap.HelpCircle size={18} />
                        Como jogar
                      </button>
                      <button
                        className="flex-[2] bg-brand-blue text-white border-4 border-black rounded-xl sm:rounded-2xl min-h-12 py-3 sm:py-5 font-black text-base sm:text-lg tracking-wide uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
                        onClick={() => setCurrentView('TRAINING')}
                      >
                        Começar treino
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
                setDuelPlaying(false)
                setCurrentView('MENU')
              }}
              onPlayingChange={setDuelPlaying}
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
                <div className="mb-3 sm:mb-4 bg-gray-900 text-white border-4 border-black rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="font-black uppercase text-[11px] sm:text-xs text-orange-400">
                    Copa Bio-Sensorial · Circuito Adaptativo
                  </span>
                  <span className="font-black text-[11px] sm:text-xs uppercase tabular-nums">
                    Etapa {circuitIndex + 1} de {circuitQueue.length}: {selectedPuzzle.name}
                  </span>
                </div>
              )}

              <div className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] p-4 sm:p-8 mb-3 sm:mb-4">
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
                className="brutalist-button w-full sm:w-auto"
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
                    <div className="bg-brand-blue border-4 border-black p-6 sm:p-10 rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] mb-5 sm:mb-6 relative overflow-hidden text-white">
                      <span className="text-[10px] sm:text-xs font-black tracking-[0.16em] sm:tracking-[0.2em] opacity-85 mb-2 block uppercase">
                        PBS da partida · {selectedPuzzle?.name}
                      </span>
                      <h2 className="text-6xl sm:text-7xl font-black tracking-tighter mb-3 italic tabular-nums">
                        {lastResult.sessionPbs}
                      </h2>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-sm font-black uppercase">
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

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-5 sm:mb-6">
                      <div className="bg-white border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
                        <span className="text-[10px] font-black uppercase text-gray-600 block mb-1">
                          Precisão
                        </span>
                        <span className="text-2xl font-black tabular-nums">
                          {(lastResult.accuracy * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="bg-white border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
                        <span className="text-[10px] font-black uppercase text-gray-600 block mb-1">
                          Tempo
                        </span>
                        <span className="text-2xl font-black tabular-nums">
                          {(lastResult.timeSpent / 1000).toFixed(1)}s
                        </span>
                      </div>
                      <div className="bg-brand-yellow border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
                        <span className="text-[10px] font-black uppercase text-gray-600 block mb-1">
                          Nível adaptativo
                        </span>
                        <span className="text-lg sm:text-xl font-black tabular-nums">
                          Nv. {lastResult.adaptiveLevelStart} → {lastResult.adaptiveLevelEnd}
                        </span>
                      </div>
                      <div
                        className={`border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] ${gameRank.tier.bgClass} ${gameRank.tier.textClass}`}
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
                        className="w-full bg-brand-orange border-4 border-black p-4 sm:p-5 rounded-2xl font-black text-base sm:text-xl text-white uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
                      >
                        Próximo jogo do circuito ({circuitIndex + 2}/{circuitQueue.length})
                      </button>
                    ) : isCircuitFinished ? (
                      <button
                        onClick={handleNextInCircuit}
                        className="w-full bg-brand-green border-4 border-black p-4 sm:p-5 rounded-2xl font-black text-base sm:text-xl text-black uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
                      >
                        Circuito concluído · Ver Neuro Perfil
                      </button>
                    ) : (
                      <div className="flex gap-3">
                        <button
                          onClick={() => setCurrentView('TRAINING')}
                          className="flex-1 min-h-12 bg-white border-4 border-black p-3.5 sm:p-4 rounded-2xl font-black text-sm sm:text-base uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
                        >
                          Jogar novamente
                        </button>
                        <button
                          onClick={() => setCurrentView('MENU')}
                          className="flex-1 min-h-12 bg-brand-orange border-4 border-black p-3.5 sm:p-4 rounded-2xl font-black text-sm sm:text-base text-white uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
                        >
                          Menu principal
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
              className="max-w-5xl mx-auto w-full space-y-5 sm:space-y-8"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <button
                    onClick={() => setCurrentView('MENU')}
                    className="brutalist-button w-11 shrink-0"
                    style={{ paddingInline: 0 }}
                    aria-label="Voltar ao menu"
                  >
                    <IconMap.ChevronLeft size={16} />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-2xl sm:text-4xl font-black tracking-tight uppercase leading-none truncate">
                      Neuro Perfil
                    </h2>
                    <p className="text-[11px] sm:text-xs font-bold text-gray-600 mt-1 truncate">
                      {stats.profile.name} · {cohortBenchmarks.label} · {stats.profile.occupation}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3 w-full sm:w-auto">
                  <button
                    onClick={() => setShowCalibration(true)}
                    className="brutalist-button w-full sm:w-auto"
                  >
                    Calibrar
                  </button>
                  <button
                    onClick={() => setRankingModalTab('public')}
                    className="brutalist-button w-full sm:w-auto"
                  >
                    Ranking público
                  </button>
                  <button
                    onClick={() => setRankingModalTab('cohort')}
                    className="brutalist-button w-full sm:w-auto"
                  >
                    Comparar faixa
                  </button>
                  <button
                    onClick={async () => {
                      const { exportCognitiveProfilePdf } = await import('./lib/pdfExport')
                      exportCognitiveProfilePdf(stats)
                      setPdfExported(true)
                      window.setTimeout(() => setPdfExported(false), 2500)
                    }}
                    className={`min-h-11 border-4 border-black rounded-xl px-3 py-2 font-black uppercase text-[11px] shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] inline-flex items-center justify-center gap-1.5 w-full sm:w-auto whitespace-nowrap ${
                      pdfExported ? 'bg-brand-green text-black' : 'bg-brand-gold text-black'
                    }`}
                  >
                    <IconMap.FileDown size={14} />
                    <span>{pdfExported ? 'PDF exportado' : 'Exportar PDF'}</span>
                  </button>
                </div>
              </div>

              {/* Top KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-6">
                <div className="col-span-2 sm:col-span-1 bg-brand-blue text-white border-4 border-black p-5 sm:p-6 rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
                  <span className="text-[11px] sm:text-xs font-black uppercase opacity-85 block mb-1">
                    Peak Brain Score (PBS)
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl sm:text-6xl font-black italic tabular-nums leading-none">
                      {stats.overallPbs}
                    </span>
                    <span className="text-sm font-black opacity-80">/ 1000</span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold block mt-2.5">
                    {overallRank.tier.name} · Medalha {overallRank.tier.medal}
                  </span>
                </div>

                <div className="bg-brand-gold border-4 border-black p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
                  <span className="text-[10px] sm:text-xs font-black uppercase text-gray-800/80 block mb-1 leading-tight">
                    Comparação etária
                  </span>
                  <span className="text-2xl sm:text-5xl font-black italic tabular-nums block leading-tight whitespace-nowrap">
                    {stats.overallPbs > 0 ? `Top ${100 - cohortPercentile + 1}%` : '--'}
                  </span>
                  <span className="text-[10px] sm:text-xs font-bold text-gray-900 block mt-2 leading-snug">
                    Média {stats.profile.ageGroup}: {cohortBenchmarks.overallAvg} PBS
                  </span>
                </div>

                <div className="bg-brand-red border-4 border-black p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] text-white">
                  <span className="text-[10px] sm:text-xs font-black uppercase opacity-85 block mb-1 leading-tight">
                    Sessões & sequência
                  </span>
                  <span className="text-2xl sm:text-5xl font-black italic tabular-nums block leading-tight whitespace-nowrap">
                    {stats.sessions.length} jogos
                  </span>
                  <span className="text-[10px] sm:text-xs font-bold block mt-2 leading-snug">
                    Sequência de {stats.dailyStreak} dias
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
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 bg-white border-4 border-black rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
                <div className="lg:col-span-5 flex flex-col items-center justify-center">
                  <h3 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-600 mb-3">
                    Mapa cognitivo (você vs faixa)
                  </h3>
                  <CognitiveRadar
                    userScores={categoryScores}
                    cohortScores={cohortBenchmarks.categories}
                    size={270}
                  />
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 content-center">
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
              <div className="bg-white border-4 border-black rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
                <h3 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-600 mb-3 sm:mb-4">
                  Pontuação por jogo (média direta do PBS geral)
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
              <div className="bg-white border-4 border-black rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
                <h3 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-600 mb-3 sm:mb-4">
                  Conquistas cognitivas ({stats.unlockedAchievements.length}/{ACHIEVEMENTS.length})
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
              <div className="bg-white border-4 border-black rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] overflow-hidden">
                <div className="p-4 sm:p-5 bg-black text-white flex justify-between items-center">
                  <span className="font-black uppercase text-xs sm:text-sm tracking-wider">
                    Histórico neural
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

      {/* Footer (desktop) */}
      <footer className="hidden md:flex mt-10 max-w-5xl mx-auto w-full flex-row justify-between items-center gap-4 pt-6 border-t-4 border-black/10">
        <div className="flex flex-wrap gap-3">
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
          © 2026 NeuroSync Labs · Treinamento cognitivo adaptativo
        </p>
      </footer>

      {/* Mobile bottom navigation */}
      {currentView !== 'TRAINING' && !(currentView === 'DUEL' && duelPlaying) && (
        <nav
          aria-label="Navegação principal"
          className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t-4 border-black pb-safe"
        >
          <div className="grid grid-cols-4 max-w-lg mx-auto">
            <MobileNavButton
              active={currentView === 'MENU'}
              icon={<IconMap.Home size={20} />}
              label="Início"
              onClick={() => {
                setCircuitQueue([])
                setCircuitIndex(0)
                setSelectedPuzzle(null)
                setCurrentView('MENU')
                window.scrollTo({ top: 0 })
              }}
            />
            <MobileNavButton
              active={currentView === 'DUEL'}
              icon={<IconMap.Zap size={20} />}
              label="Duelo"
              onClick={() => {
                setCurrentView('DUEL')
                window.scrollTo({ top: 0 })
              }}
            />
            <MobileNavButton
              active={rankingModalTab !== null}
              icon={<IconMap.Trophy size={20} />}
              label="Ranking"
              onClick={() => setRankingModalTab('public')}
            />
            <MobileNavButton
              active={currentView === 'STATS'}
              icon={<IconMap.Activity size={20} />}
              label="Perfil"
              onClick={() => {
                setCurrentView('STATS')
                window.scrollTo({ top: 0 })
              }}
            />
          </div>
        </nav>
      )}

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
