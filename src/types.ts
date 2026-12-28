/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CognitiveCategory =
  'Memória' | 'Resolução de Problemas' | 'Agilidade Mental' | 'Foco' | 'Emoção' | 'Linguagem'

export const COGNITIVE_CATEGORIES: CognitiveCategory[] = [
  'Memória',
  'Resolução de Problemas',
  'Agilidade Mental',
  'Foco',
  'Emoção',
  'Linguagem',
]

export type Difficulty = 'ADAPTIVE' | 'EASY' | 'NORMAL' | 'HARD' | 'CHAMPION'

export type AgeGroup = '18-24' | '25-34' | '35-44' | '45-54' | '55+'
export type EducationLevel = 'Ensino Médio' | 'Graduação' | 'Pós-Graduação' | 'Autodidata'
export type OccupationArea =
  'Tecnologia' | 'Saúde' | 'Educação' | 'Negócios' | 'Artes & Design' | 'Estudante' | 'Outro'

export const AGE_GROUP_OPTIONS: AgeGroup[] = ['18-24', '25-34', '35-44', '45-54', '55+']
export const EDUCATION_OPTIONS: EducationLevel[] = [
  'Ensino Médio',
  'Graduação',
  'Pós-Graduação',
  'Autodidata',
]
export const OCCUPATION_OPTIONS: OccupationArea[] = [
  'Tecnologia',
  'Saúde',
  'Educação',
  'Negócios',
  'Artes & Design',
  'Estudante',
  'Outro',
]

export interface UserProfile {
  name: string
  ageGroup: AgeGroup
  education: EducationLevel
  occupation: OccupationArea
  focusGoal: CognitiveCategory
  calibrated: boolean
  publicRanking: boolean
}

export interface GameRating {
  puzzleId: string
  pbs: number // 0 to 1000 dynamic score
  bestPbs: number // 0 to 1000 personal best
  adaptiveLevel: number // 1 to 20
  gamesPlayed: number
  history: number[] // recent session PBS values (max 10)
  lastDelta: number // + / - change on last session
}

export interface PuzzleResult {
  puzzleId: string
  category: CognitiveCategory
  categories: CognitiveCategory[]
  difficulty: Difficulty
  adaptiveLevelStart: number
  adaptiveLevelEnd: number
  score: number // raw game points
  sessionPbs: number // 0 to 1000 normalized performance for this match
  pbsDelta: number // change to overall PBS
  gamePbsDelta: number // change to this game's PBS
  timeSpent: number // in milliseconds
  accuracy: number // 0 to 1
  timestamp: string
}

export interface TrainingSession {
  id: string
  timestamp: string
  results: PuzzleResult[]
  overallPbsAfter: number
}

export interface UserStats {
  sessions: TrainingSession[]
  bestScores: Record<string, number>
  gameRatings: Record<string, GameRating>
  overallPbs: number // 0 to 1000 (mean of played games' PBS, NO double counting)
  dailyStreak: number
  lastChallengeDate?: string
  profile: UserProfile
  unlockedAchievements: string[]
}

export interface TutorialStep {
  text: string
  target?: string
}

export interface PuzzleConfig {
  id: string
  name: string
  category: CognitiveCategory // Primary category
  categories: CognitiveCategory[] // All categories trained (1 to 3)
  description: string
  icon: string
  tutorial?: TutorialStep[]
}

export const PUZZLES: PuzzleConfig[] = [
  {
    id: 'math-rush',
    name: 'Cálculo Rápido',
    category: 'Agilidade Mental',
    categories: ['Agilidade Mental', 'Resolução de Problemas'],
    description: 'Resolva operações aritméticas progressivas contra o relógio.',
    icon: 'Calculator',
    tutorial: [
      { text: 'Observe a operação matemática no centro da tela.' },
      { text: 'Use o teclado numérico para digitar o resultado correto.' },
      { text: 'Acertos em sequência elevam o nível adaptativo em tempo real!' },
    ],
  },
  {
    id: 'grid-memory',
    name: 'Memória Visual',
    category: 'Memória',
    categories: ['Memória', 'Foco'],
    description: 'Memorize padrões espaciais cada vez mais complexos na grade.',
    icon: 'Grid3X3',
    tutorial: [
      { text: 'Memorize as posições dos blocos destacados antes que desapareçam.' },
      { text: 'Clique nos espaços correspondentes para reconstruir o padrão.' },
      { text: 'Respostas rápidas e precisas aceleram sua subida de nível.' },
    ],
  },
  {
    id: 'stroop-test',
    name: 'Conflito de Cores',
    category: 'Linguagem',
    categories: ['Foco', 'Linguagem', 'Emoção'],
    description: 'Domine a interferência verbal identificando a cor real da fonte.',
    icon: 'Palette',
    tutorial: [
      { text: 'Uma palavra colorida aparecerá no centro. IGNORE o significado escrito.' },
      { text: 'Foque apenas na COR da tinta e mantenha o autocontrole sob pressão.' },
      { text: 'Em níveis altos, o ritmo e os conflitos ficam mais intensos.' },
    ],
  },
  {
    id: 'shape-stack',
    name: 'Rotação Mental',
    category: 'Resolução de Problemas',
    categories: ['Resolução de Problemas', 'Memória'],
    description: 'Compare matrizes rotacionadas e detecte assimetrias sutis.',
    icon: 'RotateCw',
    tutorial: [
      { text: 'Duas grades com blocos aparecerão lado a lado.' },
      { text: 'A grade da direita pode estar rotacionada em 90°, 180° ou 270°.' },
      { text: 'Decida rapidamente se o padrão geométrico é idêntico ou alterado.' },
    ],
  },
  {
    id: 'pattern-pursuit',
    name: 'Pattern Pursuit',
    category: 'Foco',
    categories: ['Foco', 'Agilidade Mental'],
    description: 'Varredura visual de alta velocidade para encontrar o intruso.',
    icon: 'Search',
    tutorial: [
      { text: 'Uma grade de símbolos aparecerá na tela.' },
      { text: 'Todos os símbolos são idênticos, EXCETO UM.' },
      { text: 'Encontre o intruso sem cometer erros para expandir a grade.' },
    ],
  },
  {
    id: 'neural-react',
    name: 'Neural React',
    category: 'Emoção',
    categories: ['Emoção', 'Agilidade Mental'],
    description: 'Controle inibitório e tempo de reação diante de estímulos e armadilhas.',
    icon: 'Zap',
    tutorial: [
      { text: 'Aguarde o painel ficar VERDE antes de clicar.' },
      {
        text: 'A partir de níveis mais altos, sinais ROXOS falsos testam seu autocontrole — NÃO clique neles!',
      },
      { text: 'Quanto menor seu tempo de reação em milissegundos, maior seu PBS.' },
    ],
  },
  {
    id: 'time-attack',
    name: 'Time Attack',
    category: 'Agilidade Mental',
    categories: ['Agilidade Mental', 'Foco', 'Resolução de Problemas'],
    description:
      'Modo blitz de sequências rápidas: ordene números e direções na velocidade máxima para ganhar bônus de tempo.',
    icon: 'Gauge',
    tutorial: [
      {
        text: 'Você começa com 20 segundos no cronômetro. Complete sequências rápidas antes que o tempo zere!',
      },
      {
        text: 'Alterne entre sequências numéricas (crescente/decrescente) e sequências de setas direcionais (teclado ou clique).',
      },
      {
        text: 'Cada sequência perfeita soma bônus de tempo e aumenta o multiplicador de combo até 5x.',
      },
    ],
  },
]

export type View = 'MENU' | 'TRAINING' | 'STATS' | 'PUZZLE_DETAIL' | 'RESULTS' | 'DUEL'
