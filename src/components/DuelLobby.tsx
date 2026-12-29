/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../icons'
import { DUEL_GAMES } from '../lib/duelGames'

interface DuelLobbyProps {
  busy: boolean
  joinCode: string
  selectedGameId: string
  onSelectGameId: (gameId: string) => void
  onJoinCodeChange: (code: string) => void
  onCreate: () => void
  onJoin: () => void
}

export default function DuelLobby({
  busy,
  joinCode,
  selectedGameId,
  onSelectGameId,
  onJoinCodeChange,
  onCreate,
  onJoin,
}: DuelLobbyProps) {
  return (
    <div className="space-y-3 sm:space-y-5">
      <section className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-gray-600 block mb-2.5">
          Jogo do duelo
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {DUEL_GAMES.map((game) => {
            const Icon = IconMap[game.icon]
            const selected = selectedGameId === game.id
            return (
              <button
                key={game.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectGameId(game.id)}
                className={`text-left border-4 border-black rounded-xl sm:rounded-2xl p-3 sm:p-4 flex items-start gap-3 transition-[transform,box-shadow] active:translate-y-[2px] active:shadow-none ${
                  selected
                    ? 'bg-brand-yellow shadow-[4px_4px_0_0_#000]'
                    : 'bg-white shadow-[3px_3px_0_0_#000] hover:bg-gray-50'
                }`}
              >
                <span className="w-10 h-10 sm:w-12 sm:h-12 bg-brand-blue text-white border-2 sm:border-[3px] border-black rounded-xl flex items-center justify-center shrink-0">
                  <Icon size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-black uppercase tracking-wide text-gray-500">
                    {game.category}
                  </span>
                  <span className="block text-base sm:text-lg font-black uppercase leading-tight">
                    {game.name}
                  </span>
                  <span className="block text-[11px] sm:text-xs font-bold text-gray-600 mt-0.5">
                    {game.tagline}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5">
        <section className="bg-brand-blue text-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] flex flex-col">
          <IconMap.Trophy size={28} className="text-brand-gold mb-2" />
          <h3 className="text-xl font-black uppercase">Criar sala</h3>
          <p className="text-sm font-bold text-blue-100 mt-1 mb-4">
            Gere um código, chame um amigo e disputem ao vivo: os dois veem o placar do outro em
            tempo real.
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
    </div>
  )
}
