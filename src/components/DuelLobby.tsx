/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../icons'

interface DuelLobbyProps {
  busy: boolean
  joinCode: string
  onJoinCodeChange: (code: string) => void
  onCreate: () => void
  onJoin: () => void
}

export default function DuelLobby({
  busy,
  joinCode,
  onJoinCodeChange,
  onCreate,
  onJoin,
}: DuelLobbyProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5">
      <section className="bg-brand-blue text-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] flex flex-col">
        <IconMap.Trophy size={28} className="text-brand-gold mb-2" />
        <h3 className="text-xl font-black uppercase">Criar sala</h3>
        <p className="text-sm font-bold text-blue-100 mt-1 mb-4">
          Gere um código, chame um amigo e disputem ao vivo: os dois veem o placar do outro em tempo
          real.
        </p>
        <button
          type="button"
          onClick={onCreate}
          disabled={busy}
          className="mt-auto min-h-12 bg-brand-gold text-black border-4 border-black rounded-xl sm:rounded-2xl py-3 px-4 font-black uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] disabled:opacity-60"
        >
          {busy ? 'Criando...' : 'Criar sala'}
        </button>
      </section>

      <section className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] flex flex-col">
        <IconMap.User size={28} className="text-brand-blue mb-2" />
        <h3 className="text-xl font-black uppercase">Entrar com código</h3>
        <p className="text-sm font-bold text-gray-600 mt-1 mb-4">
          Recebeu um código de 6 letras? Digite aqui para entrar na sala ao vivo.
        </p>
        <form
          className="mt-auto flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            onJoin()
          }}
        >
          <label htmlFor="duel-code" className="text-[10px] font-black uppercase text-gray-600">
            Código da sala
          </label>
          <div className="flex gap-2">
            <input
              id="duel-code"
              value={joinCode}
              onChange={(event) => onJoinCodeChange(event.target.value.toUpperCase())}
              maxLength={6}
              autoComplete="off"
              placeholder="ABC234"
              className="flex-1 min-w-0 min-h-12 border-4 border-black rounded-xl px-3 py-2 font-black text-base sm:text-lg uppercase tracking-[0.16em] sm:tracking-[0.18em] focus:outline-none focus:bg-brand-yellow"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-12 bg-brand-blue text-white border-4 border-black rounded-xl px-4 sm:px-5 font-black uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] disabled:opacity-60"
            >
              Entrar
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
