/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react'
import { motion } from 'motion/react'
import {
  AGE_GROUP_OPTIONS,
  COGNITIVE_CATEGORIES,
  EDUCATION_OPTIONS,
  EducationLevel,
  OCCUPATION_OPTIONS,
  OccupationArea,
  UserProfile,
} from '../types'

interface ProfileConfigModalProps {
  profile: UserProfile
  onSave: (updated: UserProfile) => void
  onRecalibrate: () => void
  onResetAll: () => void
  onClose: () => void
}

export default function ProfileConfigModal({
  profile,
  onSave,
  onRecalibrate,
  onResetAll,
  onClose,
}: ProfileConfigModalProps) {
  const [draft, setDraft] = useState<UserProfile>(profile)
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[10px_10px_0_0_#000] max-w-lg w-full p-4 sm:p-8 my-auto"
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-brand-blue">
              Configurações & Perfil
            </span>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
              Ajuste de perfil
            </h2>
          </div>
          <button onClick={onClose} className="brutalist-button">
            Fechar
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-black uppercase mb-1">Nome</label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full border-4 border-black rounded-xl px-4 py-2 font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-black uppercase mb-1">Faixa Etária</label>
            <div className="grid grid-cols-5 gap-2">
              {AGE_GROUP_OPTIONS.map((age) => (
                <button
                  key={age}
                  type="button"
                  onClick={() => setDraft({ ...draft, ageGroup: age })}
                  className={`py-2 border-4 border-black rounded-xl font-black text-xs ${
                    draft.ageGroup === age ? 'bg-brand-blue text-white' : 'bg-white'
                  }`}
                >
                  {age}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black uppercase mb-1">Escolaridade</label>
              <select
                value={draft.education}
                onChange={(e) =>
                  setDraft({ ...draft, education: e.target.value as EducationLevel })
                }
                className="w-full border-4 border-black rounded-xl px-3 py-2 font-bold bg-white text-sm"
              >
                {EDUCATION_OPTIONS.map((edu) => (
                  <option key={edu} value={edu}>
                    {edu}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-black uppercase mb-1">Profissão</label>
              <select
                value={draft.occupation}
                onChange={(e) =>
                  setDraft({ ...draft, occupation: e.target.value as OccupationArea })
                }
                className="w-full border-4 border-black rounded-xl px-3 py-2 font-bold bg-white text-sm"
              >
                {OCCUPATION_OPTIONS.map((occ) => (
                  <option key={occ} value={occ}>
                    {occ}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black uppercase mb-1">Foco Cognitivo</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COGNITIVE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDraft({ ...draft, focusGoal: cat })}
                  className={`py-2 px-2 border-2 border-black rounded-xl font-black text-[11px] ${
                    draft.focusGoal === cat ? 'bg-brand-gold' : 'bg-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={draft.publicRanking}
            onClick={() => setDraft({ ...draft, publicRanking: !draft.publicRanking })}
            className="w-full flex items-center justify-between gap-4 border-4 border-black rounded-2xl p-4 text-left bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            <div>
              <span className="block text-xs font-black uppercase">
                Aparecer no ranking público
              </span>
              <span className="block text-[11px] font-bold text-gray-600 mt-0.5 leading-snug">
                Nome, faixa etária e PBS ficam visíveis para todos. Desligue para treinar só no seu
                aparelho.
              </span>
            </div>
            <span
              className={`w-14 h-8 shrink-0 border-4 border-black rounded-full p-0.5 transition-colors ${
                draft.publicRanking ? 'bg-brand-green' : 'bg-gray-200'
              }`}
            >
              <span
                className={`block w-6 h-6 bg-white border-2 border-black rounded-full transition-transform ${
                  draft.publicRanking ? 'translate-x-6' : ''
                }`}
              />
            </span>
          </button>

          <div className="pt-2 flex flex-col gap-3">
            <button
              onClick={() => {
                onSave({ ...draft, name: draft.name.trim() || 'Atleta Neural' })
                onClose()
              }}
              className="w-full min-h-12 bg-brand-blue text-white border-4 border-black rounded-xl sm:rounded-2xl py-3 font-black uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none"
            >
              Salvar Alterações
            </button>

            <button
              onClick={() => {
                onClose()
                onRecalibrate()
              }}
              className="w-full min-h-12 bg-brand-yellow border-4 border-black rounded-xl sm:rounded-2xl py-3 font-black text-xs sm:text-sm uppercase"
            >
              Refazer Teste de Calibração Inicial
            </button>

            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="text-xs font-black uppercase text-red-600 underline underline-offset-4 pt-1"
              >
                Zerar Histórico & PBS
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 bg-red-50 border-2 border-red-600 rounded-xl p-3">
                <span className="text-xs font-black text-red-700">Confirmar reset total?</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1 text-xs font-black border-2 border-black rounded-lg bg-white"
                  >
                    Não
                  </button>
                  <button
                    onClick={() => {
                      onResetAll()
                      onClose()
                    }}
                    className="px-3 py-1 text-xs font-black border-2 border-black rounded-lg bg-brand-red text-white"
                  >
                    Sim, Zerar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
