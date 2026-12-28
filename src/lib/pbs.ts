/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AgeGroup,
  COGNITIVE_CATEGORIES,
  CognitiveCategory,
  Difficulty,
  EducationLevel,
  GameRating,
  PUZZLES,
  PuzzleResult,
  UserProfile,
  UserStats,
} from '../types';

export interface RankTier {
  id: string;
  name: string;
  medal: string;
  minPbs: number;
  nextMinPbs: number | null;
  bgClass: string;
  textClass: string;
}

export const RANK_TIERS: RankTier[] = [
  {
    id: 'iron',
    name: 'Recruta Neural',
    medal: 'Ferro',
    minPbs: 0,
    nextMinPbs: 200,
    bgClass: 'bg-gray-200',
    textClass: 'text-gray-900',
  },
  {
    id: 'bronze',
    name: 'Aprendiz',
    medal: 'Bronze',
    minPbs: 200,
    nextMinPbs: 400,
    bgClass: 'bg-amber-200',
    textClass: 'text-amber-950',
  },
  {
    id: 'silver',
    name: 'Especialista',
    medal: 'Prata',
    minPbs: 400,
    nextMinPbs: 600,
    bgClass: 'bg-slate-200',
    textClass: 'text-slate-900',
  },
  {
    id: 'gold',
    name: 'Estrategista',
    medal: 'Ouro',
    minPbs: 600,
    nextMinPbs: 800,
    bgClass: 'bg-brand-gold',
    textClass: 'text-black',
  },
  {
    id: 'platinum',
    name: 'Mestre Cognitivo',
    medal: 'Platina',
    minPbs: 800,
    nextMinPbs: 920,
    bgClass: 'bg-sky-200',
    textClass: 'text-sky-950',
  },
  {
    id: 'diamond',
    name: 'Grão-Mestre',
    medal: 'Diamante',
    minPbs: 920,
    nextMinPbs: null,
    bgClass: 'bg-brand-blue',
    textClass: 'text-white',
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'calibrated',
    title: 'Sintonia Inicial',
    description: 'Completou a calibração inicial do perfil cognitivo.',
  },
  {
    id: 'all-categories',
    title: 'Mente Completa',
    description: 'Desbloqueou pontuação em todas as 6 categorias cognitivas.',
  },
  {
    id: 'pbs-500',
    title: 'Acima da Média',
    description: 'Alcançou 500+ de PBS Geral.',
  },
  {
    id: 'pbs-750',
    title: 'Elite Cognitiva',
    description: 'Alcançou 750+ de PBS Geral.',
  },
  {
    id: 'streak-3',
    title: 'Consistência Neural',
    description: 'Manteve uma sequência de 3 dias no Desafio Diário.',
  },
  {
    id: 'precision-95',
    title: 'Precisão Cirúrgica',
    description: 'Concluiu uma sessão com 95% ou mais de precisão.',
  },
  {
    id: 'adaptive-up',
    title: 'Evolução ao Vivo',
    description: 'Elevou o nível adaptativo em tempo real durante uma partida.',
  },
  {
    id: 'in-flow-streak',
    title: 'Em Fluxo',
    description: 'Alcançou 8 acertos consecutivos sem erros durante uma partida.',
  },
  {
    id: 'adaptive-10',
    title: 'Zona de Maestria',
    description: 'Alcançou o Nível Adaptativo 10 ou superior em um desafio.',
  },
];

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Atleta Neural',
  ageGroup: '25-34',
  education: 'Graduação',
  occupation: 'Tecnologia',
  focusGoal: 'Foco',
  calibrated: false,
};

export function createInitialStats(): UserStats {
  return {
    sessions: [],
    bestScores: {},
    gameRatings: {},
    overallPbs: 0,
    dailyStreak: 0,
    profile: { ...DEFAULT_PROFILE },
    unlockedAchievements: [],
  };
}

export function loadAndMigrateStats(): UserStats {
  try {
    const raw = localStorage.getItem('neurosync_stats');
    if (!raw) return createInitialStats();
    const parsed = JSON.parse(raw);

    const base = createInitialStats();
    const gameRatings: Record<string, GameRating> = parsed.gameRatings || {};
    const bestScores: Record<string, number> = parsed.bestScores || {};

    // Migrate legacy bestScores if gameRatings is empty
    if (Object.keys(gameRatings).length === 0 && Object.keys(bestScores).length > 0) {
      for (const puzzle of PUZZLES) {
        const rawBest = bestScores[puzzle.id];
        if (typeof rawBest === 'number' && rawBest > 0) {
          const estimatedPbs = computeSessionPbs(puzzle.id, rawBest, 0.85, 3, 'NORMAL');
          gameRatings[puzzle.id] = {
            puzzleId: puzzle.id,
            pbs: estimatedPbs,
            bestPbs: estimatedPbs,
            adaptiveLevel: Math.max(1, Math.min(20, Math.round(estimatedPbs / 60))),
            gamesPlayed: 1,
            history: [estimatedPbs],
            lastDelta: 0,
          };
        }
      }
    }

    const overallPbs = calculateOverallPbs(gameRatings);

    return {
      ...base,
      ...parsed,
      bestScores,
      gameRatings,
      overallPbs,
      profile: {
        ...DEFAULT_PROFILE,
        ...(parsed.profile || {}),
      },
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return createInitialStats();
  }
}

export function getRankForPbs(pbs: number): {
  tier: RankTier;
  progressToNext: number;
} {
  let matched = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (pbs >= tier.minPbs) {
      matched = tier;
    }
  }
  if (matched.nextMinPbs === null) {
    return { tier: matched, progressToNext: 100 };
  }
  const span = matched.nextMinPbs - matched.minPbs;
  const pct = Math.max(0, Math.min(100, ((pbs - matched.minPbs) / span) * 100));
  return { tier: matched, progressToNext: Math.round(pct) };
}

/**
 * Normalizes a game's raw score + accuracy + adaptive level into a 0..1000 Peak Brain Score.
 */
export function computeSessionPbs(
  puzzleId: string,
  rawScore: number,
  accuracy: number,
  adaptiveLevel: number,
  difficulty: Difficulty
): number {
  const clampedAcc = Math.max(0, Math.min(1, accuracy));

  // Reference 750-point target per game
  let rawNormalized = 0;
  switch (puzzleId) {
    case 'math-rush':
      // e.g., 10 solved = 1000 rawScore -> ~520; 20 solved = 2000 -> ~820
      rawNormalized = Math.min(1, rawScore / 2400);
      break;
    case 'grid-memory':
      // e.g., 300 pts -> ~500; 700 pts -> ~820
      rawNormalized = Math.min(1, rawScore / 950);
      break;
    case 'stroop-test':
      // e.g., 10 pts per hit; 180 pts -> ~600; 300 pts -> ~850
      rawNormalized = Math.min(1, rawScore / 340);
      break;
    case 'shape-stack':
      // e.g., 15 pts per hit; 180 pts -> ~600; 300 pts -> ~850
      rawNormalized = Math.min(1, rawScore / 340);
      break;
    case 'pattern-pursuit':
      // e.g., 10*level; reaching level 10 accumulates ~550 pts
      rawNormalized = Math.min(1, rawScore / 1200);
      break;
    case 'neural-react':
      // NeuralReact rawScore is already ~ (1000 - avgMs)
      rawNormalized = Math.min(1, Math.max(0, rawScore / 880));
      break;
    case 'time-attack':
      // Fast blitz combos: ~1200-2600 rawScore
      rawNormalized = Math.min(1, rawScore / 2600);
      break;
    default:
      rawNormalized = Math.min(1, rawScore / 1000);
  }

  // Smooth curve so early progress feels rewarding while 900+ requires mastery
  const curvedScore = Math.pow(rawNormalized, 0.78) * 760;

  // Adaptive / difficulty tier contribution (0..180)
  const diffBoost =
    difficulty === 'EASY'
      ? 20
      : difficulty === 'NORMAL'
      ? 60
      : difficulty === 'HARD'
      ? 105
      : difficulty === 'CHAMPION'
      ? 145
      : Math.min(170, adaptiveLevel * 9);

  // Accuracy modifier (-120 to +90)
  const accuracyModifier = (clampedAcc - 0.65) * 260;

  const total = Math.round(curvedScore + diffBoost + accuracyModifier);
  return Math.max(50, Math.min(1000, total));
}

/**
 * Computes next adaptive level (1..20) after a session.
 */
export function computeNextAdaptiveLevel(
  currentLevel: number,
  sessionPbs: number,
  accuracy: number
): number {
  const expectedPbsForLevel = 260 + currentLevel * 32;
  let delta = 0;

  if (accuracy >= 0.88 && sessionPbs >= expectedPbsForLevel + 80) {
    delta = 2;
  } else if (accuracy >= 0.78 && sessionPbs >= expectedPbsForLevel) {
    delta = 1;
  } else if (accuracy < 0.58 || sessionPbs < expectedPbsForLevel - 130) {
    delta = -1;
  }

  return Math.max(1, Math.min(20, currentLevel + delta));
}

/**
 * Updates a single game's PBS rating (can move UP or DOWN based on recent average).
 */
export function updateGameRating(
  existing: GameRating | undefined,
  puzzleId: string,
  sessionPbs: number,
  nextAdaptiveLevel: number
): GameRating {
  const prevPbs = existing ? existing.pbs : 0;
  const prevHistory = existing ? existing.history : [];
  const nextHistory = [...prevHistory, sessionPbs].slice(-8);

  // Recency-weighted mean (latest session carries more weight, so good/bad runs move PBS up or down)
  let weightedSum = 0;
  let totalWeight = 0;
  nextHistory.forEach((val, idx) => {
    const weight = idx + 1; // 1, 2, ..., N
    weightedSum += val * weight;
    totalWeight += weight;
  });
  const rollingMean = totalWeight > 0 ? weightedSum / totalWeight : sessionPbs;

  const bestPbs = Math.max(existing?.bestPbs || 0, sessionPbs);
  // 85% rolling performance + 15% personal record anchor
  const newPbs = Math.max(
    50,
    Math.min(1000, Math.round(rollingMean * 0.85 + bestPbs * 0.15))
  );

  return {
    puzzleId,
    pbs: newPbs,
    bestPbs,
    adaptiveLevel: nextAdaptiveLevel,
    gamesPlayed: (existing?.gamesPlayed || 0) + 1,
    history: nextHistory,
    lastDelta: existing ? newPbs - prevPbs : newPbs,
  };
}

/**
 * Exact Peak rule: Overall PBS is the mean of all played games' PBS scores (0..1000),
 * NOT the mean of the 6 categories (avoiding double counting).
 */
export function calculateOverallPbs(gameRatings: Record<string, GameRating>): number {
  const played = Object.values(gameRatings).filter((g) => g.gamesPlayed > 0 || g.pbs > 0);
  if (played.length === 0) return 0;
  const sum = played.reduce((acc, g) => acc + g.pbs, 0);
  return Math.round(sum / played.length);
}

/**
 * Computes score (0..1000) for each of the 6 cognitive categories from played games.
 */
export function calculateCategoryScores(
  gameRatings: Record<string, GameRating>
): Record<CognitiveCategory, number> {
  const result = {} as Record<CognitiveCategory, number>;

  for (const cat of COGNITIVE_CATEGORIES) {
    const matchingPuzzles = PUZZLES.filter((p) => p.categories.includes(cat));
    const playedRatings = matchingPuzzles
      .map((p) => gameRatings[p.id])
      .filter((r): r is GameRating => Boolean(r && (r.gamesPlayed > 0 || r.pbs > 0)));

    if (playedRatings.length === 0) {
      result[cat] = 0;
    } else {
      const avg = playedRatings.reduce((acc, r) => acc + r.pbs, 0) / playedRatings.length;
      result[cat] = Math.round(avg);
    }
  }

  return result;
}

/**
 * Synthetic population benchmarks per Age Group & Education for Cohort Comparison.
 */
export function getCohortBenchmarks(profile: UserProfile): {
  overallAvg: number;
  categories: Record<CognitiveCategory, number>;
  label: string;
} {
  const ageOffsets: Record<AgeGroup, Record<CognitiveCategory, number>> = {
    '18-24': {
      'Memória': 565,
      'Resolução de Problemas': 540,
      'Agilidade Mental': 590,
      'Foco': 535,
      'Emoção': 515,
      'Linguagem': 525,
    },
    '25-34': {
      'Memória': 555,
      'Resolução de Problemas': 565,
      'Agilidade Mental': 570,
      'Foco': 555,
      'Emoção': 545,
      'Linguagem': 560,
    },
    '35-44': {
      'Memória': 535,
      'Resolução de Problemas': 575,
      'Agilidade Mental': 540,
      'Foco': 565,
      'Emoção': 570,
      'Linguagem': 580,
    },
    '45-54': {
      'Memória': 515,
      'Resolução de Problemas': 565,
      'Agilidade Mental': 510,
      'Foco': 555,
      'Emoção': 585,
      'Linguagem': 595,
    },
    '55+': {
      'Memória': 495,
      'Resolução de Problemas': 545,
      'Agilidade Mental': 485,
      'Foco': 540,
      'Emoção': 600,
      'Linguagem': 605,
    },
  };

  const eduBonus: Record<EducationLevel, number> = {
    'Ensino Médio': -15,
    'Autodidata': 10,
    'Graduação': 15,
    'Pós-Graduação': 30,
  };

  const base = ageOffsets[profile.ageGroup] || ageOffsets['25-34'];
  const bonus = eduBonus[profile.education] || 0;

  const categories = {} as Record<CognitiveCategory, number>;
  let sum = 0;
  for (const cat of COGNITIVE_CATEGORIES) {
    categories[cat] = Math.round(base[cat] + bonus);
    sum += categories[cat];
  }

  return {
    overallAvg: Math.round(sum / COGNITIVE_CATEGORIES.length),
    categories,
    label: `Faixa ${profile.ageGroup} · ${profile.education}`,
  };
}

/**
 * Estimates percentile (1..99) compared to age cohort average.
 */
export function getCohortPercentile(userPbs: number, cohortAvg: number): number {
  if (userPbs <= 0) return 0;
  const stdDev = 135;
  const z = (userPbs - cohortAvg) / stdDev;
  // Fast logistic approximation of normal CDF
  const cdf = 1 / (1 + Math.exp(-1.702 * z));
  return Math.max(1, Math.min(99, Math.round(cdf * 100)));
}

/**
 * Converts a difficulty setting + stored game adaptive level into a starting integer level (1..20).
 */
export function resolveStartAdaptiveLevel(
  difficulty: Difficulty,
  rating?: GameRating
): number {
  if (difficulty === 'ADAPTIVE') {
    return rating?.adaptiveLevel || 3;
  }
  if (difficulty === 'EASY') return 2;
  if (difficulty === 'NORMAL') return 5;
  if (difficulty === 'HARD') return 9;
  return 13; // CHAMPION
}

export function evaluateAchievements(
  stats: UserStats,
  latestResult?: PuzzleResult
): string[] {
  const unlocked = new Set(stats.unlockedAchievements || []);

  if (stats.profile.calibrated) unlocked.add('calibrated');

  const catScores = calculateCategoryScores(stats.gameRatings);
  if (COGNITIVE_CATEGORIES.every((c) => catScores[c] > 0)) {
    unlocked.add('all-categories');
  }

  if (stats.overallPbs >= 500) unlocked.add('pbs-500');
  if (stats.overallPbs >= 750) unlocked.add('pbs-750');
  if (stats.dailyStreak >= 3) unlocked.add('streak-3');
  if (latestResult && latestResult.accuracy >= 0.95) unlocked.add('precision-95');
  if (
    Object.values(stats.gameRatings).some((r) => r.adaptiveLevel >= 10) ||
    (latestResult && latestResult.adaptiveLevelEnd >= 10)
  ) {
    unlocked.add('adaptive-10');
  }

  return Array.from(unlocked);
}

export function evaluateLiveAchievements(
  currentUnlocked: string[],
  live: { startAdaptiveLevel: number; adaptiveLevel: number; streak?: number }
): string[] {
  const unlocked = new Set(currentUnlocked);

  if (live.adaptiveLevel > live.startAdaptiveLevel) {
    unlocked.add('adaptive-up');
  }
  if ((live.streak ?? 0) >= 8) {
    unlocked.add('in-flow-streak');
  }
  if (live.adaptiveLevel >= 10) {
    unlocked.add('adaptive-10');
  }

  return Array.from(unlocked);
}
