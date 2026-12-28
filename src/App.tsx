/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react'
import { AnimatePresence } from 'motion/react'
import {
  Difficulty,
  PUZZLES,
  type PuzzleConfig,
  type PuzzleResult,
  type UserProfile,
  type View,
} from './types'
import {
  calculateCategoryScores,
  getCohortBenchmarks,
  getCohortPercentile,
  getRankForPbs,
} from './lib/pbs'
import { buildCircuitQueue } from './lib/statsTransitions'
import { audio } from './lib/audio'
import { readDuelInviteCode } from './lib/duelApi'
import { useTrainingProgress } from './hooks/useTrainingProgress'
import AppFooter from './components/AppFooter'
import AppHeader from './components/AppHeader'
import AppOverlays from './components/AppOverlays'
import DuelView from './components/DuelView'
import MobileNav from './components/MobileNav'
import type { RankingTab } from './components/RankingModal'
import MenuView from './views/MenuView'
import PuzzleDetailView from './views/PuzzleDetailView'
import ResultsView from './views/ResultsView'
import StatsView from './views/StatsView'
import TrainingView from './views/TrainingView'

function getDailySeed(): number {
  const date = new Date()
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
}

export default function App() {
  const progress = useTrainingProgress()
  const { stats } = progress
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
  const [pdfExported, setPdfExported] = useState(false)

  const todayStr = new Date().toISOString().split('T')[0]
  const isChallengeDoneToday = stats.lastChallengeDate === todayStr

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
    progress.completeCalibration(updatedProfile, calibratedLevel)
    setShowCalibration(false)
  }

  const handleCalibrationSkip = () => {
    progress.skipCalibration()
    setShowCalibration(false)
  }

  const handleFinishPuzzle = (
    rawScore: number,
    accuracy: number,
    timeSpent: number,
    finalAdaptiveLevel?: number,
  ) => {
    if (!selectedPuzzle) return
    const result = progress.finishPuzzle({
      puzzle: selectedPuzzle,
      difficulty: selectedDifficulty,
      rawScore,
      accuracy,
      timeSpent,
      finalAdaptiveLevel,
      isDailyChallenge,
      todayStr,
    })
    setLastResult(result)
    setIsDailyChallenge(false)
    setCurrentView('RESULTS')
  }

  const startCircuit = () => {
    const queue = buildCircuitQueue(stats.gameRatings)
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

  const openPuzzleDetail = (puzzle: PuzzleConfig) => {
    setCircuitQueue([])
    setSelectedPuzzle(puzzle)
    setSelectedDifficulty('ADAPTIVE')
    setCurrentView('PUZZLE_DETAIL')
  }

  const playPuzzle = (puzzle: PuzzleConfig) => {
    setCircuitQueue([])
    setSelectedPuzzle(puzzle)
    setSelectedDifficulty('ADAPTIVE')
    setCurrentView('TRAINING')
  }

  const playDailyChallenge = () => {
    setCircuitQueue([])
    setSelectedPuzzle(PUZZLES.find((puzzle) => puzzle.id === 'math-rush') || PUZZLES[0])
    setSelectedDifficulty('ADAPTIVE')
    setIsDailyChallenge(true)
    setCurrentView('TRAINING')
  }

  const goHomeFromHeader = () => {
    setCircuitQueue([])
    setCurrentView('MENU')
  }

  const exportPdf = async () => {
    const { exportCognitiveProfilePdf } = await import('./lib/pdfExport')
    exportCognitiveProfilePdf(stats)
    setPdfExported(true)
    window.setTimeout(() => setPdfExported(false), 2500)
  }

  const hasMoreInCircuit = circuitQueue.length > 0 && circuitIndex + 1 < circuitQueue.length
  const isCircuitFinished = circuitQueue.length > 0 && circuitIndex + 1 === circuitQueue.length
  const mobileNavVisible = currentView !== 'TRAINING' && !(currentView === 'DUEL' && duelPlaying)

  return (
    <div className="min-h-screen flex flex-col font-sans overflow-x-hidden px-4 pt-4 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-8">
      <AppHeader
        stats={stats}
        currentView={currentView}
        musicEnabled={musicEnabled}
        onGoHome={goHomeFromHeader}
        onOpenConfig={() => setShowConfig(true)}
        onToggleMusic={toggleMusic}
        onOpenStats={() => setCurrentView('STATS')}
      />

      <main className="flex-1 max-w-5xl mx-auto w-full relative z-10 flex flex-col">
        <AnimatePresence mode="wait">
          {currentView === 'MENU' && (
            <MenuView
              stats={stats}
              categoryScores={categoryScores}
              cohortBenchmarks={cohortBenchmarks}
              cohortPercentile={cohortPercentile}
              overallRank={overallRank}
              isChallengeDoneToday={isChallengeDoneToday}
              onPlayDaily={playDailyChallenge}
              onCalibrate={() => setShowCalibration(true)}
              onViewStats={() => setCurrentView('STATS')}
              onOpenPuzzle={openPuzzleDetail}
              onPlayPuzzle={playPuzzle}
              onStartCircuit={startCircuit}
              onOpenDuel={() => setCurrentView('DUEL')}
            />
          )}

          {currentView === 'PUZZLE_DETAIL' && selectedPuzzle && (
            <PuzzleDetailView
              puzzle={selectedPuzzle}
              rating={stats.gameRatings[selectedPuzzle.id]}
              selectedDifficulty={selectedDifficulty}
              showTutorial={showTutorial}
              onSelectDifficulty={setSelectedDifficulty}
              onBack={() => setCurrentView('MENU')}
              onStart={() => setCurrentView('TRAINING')}
              onShowTutorial={() => setShowTutorial(true)}
              onCloseTutorial={() => setShowTutorial(false)}
            />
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
            <TrainingView
              puzzle={selectedPuzzle}
              difficulty={selectedDifficulty}
              rating={stats.gameRatings[selectedPuzzle.id]}
              isDailyChallenge={isDailyChallenge}
              dailySeed={getDailySeed()}
              circuit={
                circuitQueue.length > 0 ? { index: circuitIndex, total: circuitQueue.length } : null
              }
              onLiveProgress={progress.handleLiveProgress}
              onFinish={handleFinishPuzzle}
              onCancel={() => {
                setCircuitQueue([])
                setCircuitIndex(0)
                setCurrentView('MENU')
              }}
            />
          )}

          {currentView === 'RESULTS' && lastResult && (
            <ResultsView
              stats={stats}
              lastResult={lastResult}
              selectedPuzzle={selectedPuzzle}
              categoryScores={categoryScores}
              hasMoreInCircuit={hasMoreInCircuit}
              isCircuitFinished={isCircuitFinished}
              circuitIndex={circuitIndex}
              circuitLength={circuitQueue.length}
              onNextInCircuit={handleNextInCircuit}
              onPlayAgain={() => setCurrentView('TRAINING')}
              onGoMenu={() => setCurrentView('MENU')}
            />
          )}

          {currentView === 'STATS' && (
            <StatsView
              stats={stats}
              categoryScores={categoryScores}
              cohortBenchmarks={cohortBenchmarks}
              cohortPercentile={cohortPercentile}
              overallRank={overallRank}
              pdfExported={pdfExported}
              onBack={() => setCurrentView('MENU')}
              onCalibrate={() => setShowCalibration(true)}
              onOpenRanking={setRankingModalTab}
              onExportPdf={() => void exportPdf()}
            />
          )}
        </AnimatePresence>
      </main>

      <AppFooter
        onOpenDuel={() => setCurrentView('DUEL')}
        onOpenRanking={() => setRankingModalTab('public')}
        onOpenConfig={() => setShowConfig(true)}
      />

      <MobileNav
        currentView={currentView}
        rankingOpen={rankingModalTab !== null}
        visible={mobileNavVisible}
        onHome={() => {
          setCircuitQueue([])
          setCircuitIndex(0)
          setSelectedPuzzle(null)
          setCurrentView('MENU')
          window.scrollTo({ top: 0 })
        }}
        onDuel={() => {
          setCurrentView('DUEL')
          window.scrollTo({ top: 0 })
        }}
        onRanking={() => setRankingModalTab('public')}
        onProfile={() => {
          setCurrentView('STATS')
          window.scrollTo({ top: 0 })
        }}
      />

      <AppOverlays
        stats={stats}
        showCalibration={showCalibration}
        rankingModalTab={rankingModalTab}
        showConfig={showConfig}
        achievementToasts={progress.achievementToasts}
        onCalibrationComplete={handleCalibrationComplete}
        onCalibrationSkip={handleCalibrationSkip}
        onCloseRanking={() => setRankingModalTab(null)}
        onSaveProfile={progress.saveProfile}
        onRecalibrate={() => setShowCalibration(true)}
        onResetAll={progress.resetAllProgress}
        onCloseConfig={() => setShowConfig(false)}
        onDismissToast={progress.dismissToast}
      />
    </div>
  )
}
