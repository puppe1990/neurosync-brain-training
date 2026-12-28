/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AgeGroup,
  COGNITIVE_CATEGORIES,
  CognitiveCategory,
  EducationLevel,
  UserProfile,
} from '../types'

/**
 * Synthetic population benchmarks per Age Group & Education for Cohort Comparison.
 */
export function getCohortBenchmarks(profile: UserProfile): {
  overallAvg: number
  categories: Record<CognitiveCategory, number>
  label: string
} {
  const ageOffsets: Record<AgeGroup, Record<CognitiveCategory, number>> = {
    '18-24': {
      Memória: 565,
      'Resolução de Problemas': 540,
      'Agilidade Mental': 590,
      Foco: 535,
      Emoção: 515,
      Linguagem: 525,
    },
    '25-34': {
      Memória: 555,
      'Resolução de Problemas': 565,
      'Agilidade Mental': 570,
      Foco: 555,
      Emoção: 545,
      Linguagem: 560,
    },
    '35-44': {
      Memória: 535,
      'Resolução de Problemas': 575,
      'Agilidade Mental': 540,
      Foco: 565,
      Emoção: 570,
      Linguagem: 580,
    },
    '45-54': {
      Memória: 515,
      'Resolução de Problemas': 565,
      'Agilidade Mental': 510,
      Foco: 555,
      Emoção: 585,
      Linguagem: 595,
    },
    '55+': {
      Memória: 495,
      'Resolução de Problemas': 545,
      'Agilidade Mental': 485,
      Foco: 540,
      Emoção: 600,
      Linguagem: 605,
    },
  }

  const eduBonus: Record<EducationLevel, number> = {
    'Ensino Médio': -15,
    Autodidata: 10,
    Graduação: 15,
    'Pós-Graduação': 30,
  }

  const base = ageOffsets[profile.ageGroup] || ageOffsets['25-34']
  const bonus = eduBonus[profile.education] || 0

  const categories = {} as Record<CognitiveCategory, number>
  let sum = 0
  for (const cat of COGNITIVE_CATEGORIES) {
    categories[cat] = Math.round(base[cat] + bonus)
    sum += categories[cat]
  }

  return {
    overallAvg: Math.round(sum / COGNITIVE_CATEGORIES.length),
    categories,
    label: `Faixa ${profile.ageGroup} · ${profile.education}`,
  }
}

/**
 * Estimates percentile (1..99) compared to age cohort average.
 */
export function getCohortPercentile(userPbs: number, cohortAvg: number): number {
  if (userPbs <= 0) return 0
  const stdDev = 135
  const z = (userPbs - cohortAvg) / stdDev
  // Fast logistic approximation of normal CDF
  const cdf = 1 / (1 + Math.exp(-1.702 * z))
  return Math.max(1, Math.min(99, Math.round(cdf * 100)))
}
