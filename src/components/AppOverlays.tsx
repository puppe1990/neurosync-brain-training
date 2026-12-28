/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { UserProfile, UserStats } from '../types'
import type { ToastAchievementItem } from './AchievementToast'
import AchievementToast from './AchievementToast'
import CalibrationModal from './CalibrationModal'
import ProfileConfigModal from './ProfileConfigModal'
import RankingModal, { type RankingTab } from './RankingModal'

interface AppOverlaysProps {
  stats: UserStats
  showCalibration: boolean
  rankingModalTab: RankingTab | null
  showConfig: boolean
  achievementToasts: ToastAchievementItem[]
  onCalibrationComplete: (updatedProfile: UserProfile, calibratedLevel: number) => void
  onCalibrationSkip: () => void
  onCloseRanking: () => void
  onSaveProfile: (profile: UserProfile) => void
  onRecalibrate: () => void
  onResetAll: () => void
  onCloseConfig: () => void
  onDismissToast: (instanceId: string) => void
}

export default function AppOverlays({
  stats,
  showCalibration,
  rankingModalTab,
  showConfig,
  achievementToasts,
  onCalibrationComplete,
  onCalibrationSkip,
  onCloseRanking,
  onSaveProfile,
  onRecalibrate,
  onResetAll,
  onCloseConfig,
  onDismissToast,
}: AppOverlaysProps) {
  return (
    <>
      {showCalibration && (
        <CalibrationModal
          initialProfile={stats.profile}
          onComplete={onCalibrationComplete}
          onSkip={onCalibrationSkip}
        />
      )}

      {rankingModalTab && (
        <RankingModal stats={stats} initialTab={rankingModalTab} onClose={onCloseRanking} />
      )}

      {showConfig && (
        <ProfileConfigModal
          profile={stats.profile}
          onSave={onSaveProfile}
          onRecalibrate={onRecalibrate}
          onResetAll={onResetAll}
          onClose={onCloseConfig}
        />
      )}

      <AchievementToast items={achievementToasts} onDismiss={onDismissToast} />
    </>
  )
}
