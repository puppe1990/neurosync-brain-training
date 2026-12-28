/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef } from 'react'
import { motion } from 'motion/react'
import {
  AgeGroup,
  COGNITIVE_CATEGORIES,
  EducationLevel,
  OccupationArea,
  UserProfile,
} from '../types'
import { IconMap } from '../icons'
import { audio } from '../lib/audio'

interface CalibrationModalProps {
  initialProfile: UserProfile
  onComplete: (profile: UserProfile, calibratedLevel: number) => void
  onSkip: () => void
}

const AGE_GROUPS: AgeGroup[] = ['18-24', '25-34', '35-44', '45-54', '55+']
const EDUCATIONS: EducationLevel[] = ['Ensino Médio', 'Graduação', 'Pós-Graduação', 'Autodidata']
const OCCUPATIONS: OccupationArea[] = [
  'Tecnologia',
  'Saúde',
  'Educação',
  'Negócios',
  'Artes & Design',
  'Estudante',
  'Outro',
]

export default function CalibrationModal({
  initialProfile,
  onComplete,
  onSkip,
}: CalibrationModalProps) {
  const [step, setStep] = useState<
    'PROFILE' | 'TEST_MATH' | 'TEST_MEMORY' | 'TEST_STROOP' | 'SUMMARY'
  >('PROFILE')
  const [profile, setProfile] = useState<UserProfile>(initialProfile)
  const [correctCount, setCorrectCount] = useState(0)
  const [reactionSumMs, setReactionSumMs] = useState(0)
  const [memPhase, setMemPhase] = useState<'SHOW' | 'PICK'>('SHOW')
  const [memSelected, setMemSelected] = useState<number[]>([])
  const stepStartRef = useRef<number>(Date.now())

  const memTarget = [1, 4, 7]

  const startMathTest = () => {
    stepStartRef.current = Date.now()
    setStep('TEST_MATH')
  }

  const handleMathChoice = (val: number) => {
    const elapsed = Date.now() - stepStartRef.current
    const isCorrect = val === 56
    if (isCorrect) {
      audio.playCorrect()
      setCorrectCount((c) => c + 1)
    } else {
      audio.playWrong()
    }
    setReactionSumMs((ms) => ms + elapsed)
    setMemPhase('SHOW')
    setMemSelected([])
    setStep('TEST_MEMORY')
    setTimeout(() => {
      setMemPhase('PICK')
      stepStartRef.current = Date.now()
    }, 1500)
  }

  const handleMemTile = (idx: number) => {
    if (memPhase !== 'PICK' || memSelected.includes(idx)) return
    const next = [...memSelected, idx]
    setMemSelected(next)

    if (!memTarget.includes(idx)) {
      audio.playWrong()
      setReactionSumMs((ms) => ms + (Date.now() - stepStartRef.current))
      stepStartRef.current = Date.now()
      setStep('TEST_STROOP')
      return
    }

    audio.playCorrect()
    if (next.length === memTarget.length) {
      setCorrectCount((c) => c + 1)
      setReactionSumMs((ms) => ms + (Date.now() - stepStartRef.current))
      stepStartRef.current = Date.now()
      setStep('TEST_STROOP')
    }
  }

  const handleStroopChoice = (colorId: string) => {
    const elapsed = Date.now() - stepStartRef.current
    if (colorId === 'blue') {
      audio.playCorrect()
      setCorrectCount((c) => c + 1)
    } else {
      audio.playWrong()
    }
    setReactionSumMs((ms) => ms + elapsed)
    audio.playComplete()
    setStep('SUMMARY')
  }

  const avgMs = Math.round(reactionSumMs / 3)
  const calibratedLevel = Math.max(
    2,
    Math.min(8, 2 + correctCount * 1 + (avgMs < 2400 ? 2 : avgMs < 4000 ? 1 : 0)),
  )

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white border-4 border-black rounded-3xl shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] max-w-xl w-full p-6 sm:p-8 relative my-auto"
      >
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-brand-blue">
              Ajuste Inicial · Peak Brain Score
            </span>
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
              {step === 'PROFILE' && 'Perfil Cognitivo'}
              {step === 'TEST_MATH' && 'Calibração 1/3 · Agilidade'}
              {step === 'TEST_MEMORY' && 'Calibração 2/3 · Memória'}
              {step === 'TEST_STROOP' && 'Calibração 3/3 · Foco'}
              {step === 'SUMMARY' && 'Calibração Concluída'}
            </h2>
          </div>
          <button
            onClick={onSkip}
            className="text-xs font-black uppercase underline underline-offset-4 text-gray-500 hover:text-black shrink-0"
          >
            Pular
          </button>
        </div>

        {step === 'PROFILE' && (
          <div className="space-y-5">
            <p className="text-sm font-bold text-gray-600">
              Esses dados comparam seu desempenho com pessoas da mesma faixa etária e calibram a
              dificuldade inicial dos desafios.
            </p>

            <div>
              <label className="block text-xs font-black uppercase mb-1.5">
                Seu Nome / Apelido
              </label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                placeholder="Atleta Neural"
                className="w-full border-4 border-black rounded-xl px-4 py-2.5 font-bold focus:outline-none focus:bg-brand-yellow"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase mb-1.5">Faixa Etária</label>
              <div className="grid grid-cols-5 gap-2">
                {AGE_GROUPS.map((age) => (
                  <button
                    key={age}
                    type="button"
                    onClick={() => setProfile({ ...profile, ageGroup: age })}
                    className={`py-2 border-4 border-black rounded-xl font-black text-xs transition-all ${
                      profile.ageGroup === age
                        ? 'bg-brand-blue text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                        : 'bg-white hover:bg-brand-yellow'
                    }`}
                  >
                    {age}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-black uppercase mb-1.5">Escolaridade</label>
                <select
                  value={profile.education}
                  onChange={(e) =>
                    setProfile({ ...profile, education: e.target.value as EducationLevel })
                  }
                  className="w-full border-4 border-black rounded-xl px-3 py-2.5 font-bold bg-white"
                >
                  {EDUCATIONS.map((edu) => (
                    <option key={edu} value={edu}>
                      {edu}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-black uppercase mb-1.5">
                  Profissão / Área
                </label>
                <select
                  value={profile.occupation}
                  onChange={(e) =>
                    setProfile({ ...profile, occupation: e.target.value as OccupationArea })
                  }
                  className="w-full border-4 border-black rounded-xl px-3 py-2.5 font-bold bg-white"
                >
                  {OCCUPATIONS.map((occ) => (
                    <option key={occ} value={occ}>
                      {occ}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase mb-1.5">
                Objetivo Principal
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {COGNITIVE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setProfile({ ...profile, focusGoal: cat })}
                    className={`py-2 px-2 border-4 border-black rounded-xl font-black text-[11px] transition-all ${
                      profile.focusGoal === cat
                        ? 'bg-brand-gold text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                        : 'bg-white hover:bg-gray-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={startMathTest}
              className="w-full bg-brand-blue text-white border-4 border-black rounded-2xl py-4 font-black text-lg uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
            >
              Iniciar Teste Rápido (3 Etapas)
            </button>
          </div>
        )}

        {step === 'TEST_MATH' && (
          <div className="text-center space-y-6">
            <p className="text-sm font-bold text-gray-600">Resolva o mais rápido possível:</p>
            <div className="bg-brand-yellow border-4 border-black rounded-2xl p-8 text-5xl font-black tabular-nums">
              14 × 4 = ?
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[48, 56, 52, 64].map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleMathChoice(opt)}
                  className="py-4 bg-white border-4 border-black rounded-2xl font-black text-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-brand-green transition-colors tabular-nums"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 'TEST_MEMORY' && (
          <div className="text-center space-y-5">
            <p className="text-sm font-black uppercase">
              {memPhase === 'SHOW'
                ? 'Memorize os 3 blocos azuis!'
                : 'Clique nos 3 blocos memorizados'}
            </p>
            <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
              {Array.from({ length: 9 }).map((_, idx) => {
                const isLit = memPhase === 'SHOW' && memTarget.includes(idx)
                const isPicked = memSelected.includes(idx)
                return (
                  <button
                    key={idx}
                    disabled={memPhase === 'SHOW'}
                    onClick={() => handleMemTile(idx)}
                    className={`aspect-square border-4 border-black rounded-xl transition-all ${
                      isLit
                        ? 'bg-brand-blue'
                        : isPicked
                          ? 'bg-brand-green'
                          : 'bg-gray-100 hover:bg-brand-yellow'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        )}

        {step === 'TEST_STROOP' && (
          <div className="text-center space-y-6">
            <p className="text-sm font-bold text-gray-600">
              Selecione a <strong>COR DA FONTE</strong> (ignore a palavra escrita):
            </p>
            <div className="bg-white border-4 border-black rounded-2xl p-8">
              <span className="text-5xl font-black uppercase" style={{ color: '#2563eb' }}>
                VERMELHO
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'red', label: 'VERMELHO' },
                { id: 'blue', label: 'AZUL' },
                { id: 'green', label: 'VERDE' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleStroopChoice(item.id)}
                  className="py-4 bg-white border-4 border-black rounded-2xl font-black text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-brand-gold transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 'SUMMARY' && (
          <div className="text-center space-y-6">
            <div className="bg-brand-blue text-white border-4 border-black rounded-2xl p-6 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
              <span className="text-xs font-black uppercase opacity-80 block mb-1">
                Nível Adaptativo Inicial Calibrado
              </span>
              <div className="text-5xl font-black italic tabular-nums">
                Nível {calibratedLevel} / 20
              </div>
              <p className="text-sm font-bold mt-2 opacity-90">
                Acertos: {correctCount}/3 · Média: {(avgMs / 1000).toFixed(1)}s
              </p>
            </div>

            <div className="bg-brand-yellow border-4 border-black rounded-2xl p-4 text-left text-sm font-bold flex items-start gap-3">
              <IconMap.BarChart3 size={22} className="shrink-0 mt-0.5 text-brand-blue" />
              <p>
                Seu PBS Geral (0–1.000) será calculado pela média das suas pontuações individuais em
                cada jogo e comparado à faixa <strong>{profile.ageGroup}</strong>.
              </p>
            </div>

            <button
              onClick={() =>
                onComplete(
                  { ...profile, name: profile.name.trim() || 'Atleta Neural', calibrated: true },
                  calibratedLevel,
                )
              }
              className="w-full bg-brand-green border-4 border-black rounded-2xl py-4 font-black text-xl uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 transition-all"
            >
              Começar Treinamento
            </button>
          </div>
        )}
      </motion.div>
    </div>
  )
}
