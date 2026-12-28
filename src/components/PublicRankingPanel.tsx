/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react'
import { IconMap } from '../icons'
import { AGE_GROUP_OPTIONS, PUZZLES, type AgeGroup } from '../types'
import {
  fetchPublicRankings,
  readIdentity,
  type PublicRankingEntry,
  type PublicRankingsResponse,
} from '../lib/rankingsApi'

const BOARD_OPTIONS = [
  { id: 'overall', label: 'Geral' },
  ...PUZZLES.map((puzzle) => ({ id: puzzle.id, label: puzzle.name })),
]

const PODIUM_STYLES: Record<number, string> = {
  1: 'bg-brand-gold text-black',
  2: 'bg-slate-200 text-slate-900',
  3: 'bg-orange-200 text-orange-950',
}

function RankingRow({
  entry,
  isMe,
  board,
}: {
  entry: PublicRankingEntry
  isMe: boolean
  board: string
}) {
  const gamesLabel =
    board === 'overall'
      ? `${entry.gamesPlayed} ${entry.gamesPlayed === 1 ? 'jogo' : 'jogos'}`
      : `${entry.gamesPlayed} ${entry.gamesPlayed === 1 ? 'partida' : 'partidas'}`
  return (
    <li
      className={`border-4 border-black rounded-2xl p-3 sm:p-4 flex items-center gap-3 ${
        isMe ? 'bg-brand-yellow shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]' : 'bg-white'
      }`}
    >
      <span
        className={`w-10 h-10 shrink-0 border-2 border-black rounded-xl flex items-center justify-center font-black text-sm tabular-nums ${
          PODIUM_STYLES[entry.rank] ?? 'bg-gray-100 text-gray-700'
        }`}
      >
        {entry.rank}º
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-black uppercase text-sm truncate">
          {entry.name}
          {isMe && (
            <span className="ml-1.5 bg-black text-white text-[9px] font-black px-1.5 py-0.5 rounded align-middle">
              VOCÊ
            </span>
          )}
        </p>
        <p className="text-[11px] font-bold text-gray-500">
          Faixa {entry.ageGroup} · {gamesLabel}
        </p>
      </div>
      <div className="text-right shrink-0">
        <span className="block text-2xl font-black text-brand-blue tabular-nums leading-none">
          {entry.pbs}
        </span>
        <span className="text-[10px] font-black uppercase text-gray-500">PBS</span>
      </div>
    </li>
  )
}

export default function PublicRankingPanel() {
  const [board, setBoard] = useState('overall')
  const [ageGroup, setAgeGroup] = useState<AgeGroup | 'ALL'>('ALL')
  const [ranking, setRanking] = useState<PublicRankingsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const myPlayerId = readIdentity()?.id ?? null

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    setRanking(null)
    fetchPublicRankings(
      { board, ageGroup, limit: 25, playerId: myPlayerId },
      fetch,
      controller.signal,
    )
      .then((response) => {
        setRanking(response)
        setLoading(false)
      })
      .catch((fetchError: unknown) => {
        if (controller.signal.aborted) return
        setError(fetchError instanceof Error ? fetchError.message : 'erro ao carregar')
        setLoading(false)
      })
    return () => controller.abort()
  }, [board, ageGroup, myPlayerId, reloadKey])

  const entries = ranking?.entries ?? []
  const meOutsideTop =
    ranking?.me && !entries.some((entry) => entry.playerId === ranking.me?.playerId)
      ? ranking.me
      : null
  const shownEntries = loading || error ? [] : entries

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">
            Ranking público de jogadores
          </h3>
          <p className="text-[11px] font-bold text-gray-500">
            {ranking
              ? `${ranking.total} ${ranking.total === 1 ? 'jogador' : 'jogadores'} no ranking`
              : 'Todos os aparelhos, um só placar'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          disabled={loading}
          className="brutalist-button inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <IconMap.RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Modalidade do ranking">
        {BOARD_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setBoard(option.id)}
            className={`px-3 py-1.5 border-2 border-black rounded-lg font-black text-[11px] uppercase transition-all ${
              board === option.id
                ? 'bg-brand-blue text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5'
                : 'bg-white hover:bg-brand-yellow'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2 text-[11px] font-black uppercase text-gray-600 mb-4">
        Faixa etária
        <select
          value={ageGroup}
          onChange={(event) => setAgeGroup(event.target.value as AgeGroup | 'ALL')}
          className="border-2 border-black rounded-lg px-2 py-1.5 font-black text-xs bg-white uppercase"
        >
          <option value="ALL">Todas</option>
          {AGE_GROUP_OPTIONS.map((age) => (
            <option key={age} value={age}>
              {age}
            </option>
          ))}
        </select>
      </label>

      {loading && (
        <div className="border-4 border-black rounded-2xl p-10 text-center bg-brand-yellow/40">
          <IconMap.RefreshCw size={22} className="animate-spin mx-auto mb-2" />
          <p className="font-black uppercase text-xs">Carregando ranking público...</p>
        </div>
      )}

      {!loading && error && (
        <div className="border-4 border-black rounded-2xl p-6 text-center bg-red-50">
          <p className="font-black uppercase text-sm">Ranking público indisponível</p>
          <p className="text-xs font-bold text-gray-600 mt-1">
            Você continua jogando normalmente: os resultados ficam salvos no aparelho e entram no
            ranking quando a conexão voltar.
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="brutalist-button mt-4"
          >
            Tentar Novamente
          </button>
        </div>
      )}

      {!loading && !error && ranking && ranking.total === 0 && (
        <div className="border-4 border-black rounded-2xl p-8 text-center bg-brand-yellow/40">
          <IconMap.Trophy size={34} className="mx-auto mb-3 text-brand-blue" />
          <p className="font-black uppercase">Ninguém no ranking ainda</p>
          <p className="text-xs font-bold text-gray-600 mt-1">
            Jogue uma partida para ser o primeiro a aparecer aqui.
          </p>
        </div>
      )}

      {!loading && !error && shownEntries.length > 0 && ranking && (
        <>
          <ol className="space-y-2.5">
            {shownEntries.map((entry) => (
              <RankingRow
                key={entry.playerId}
                entry={entry}
                isMe={entry.playerId === myPlayerId}
                board={board}
              />
            ))}
          </ol>

          {meOutsideTop && (
            <div className="mt-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">
                Sua posição
              </p>
              <ol>
                <RankingRow entry={meOutsideTop} isMe board={board} />
              </ol>
            </div>
          )}

          {!ranking.me && (
            <p className="mt-3 text-[11px] font-bold text-gray-500 text-center">
              Jogue pelo menos uma partida e mantenha “Aparecer no ranking público” ligado no Config
              para entrar na lista.
            </p>
          )}
        </>
      )}

      <p className="mt-4 text-[10px] font-bold text-gray-500 text-center leading-relaxed">
        Seus resultados são enviados automaticamente deste aparelho e salvos em SQLite.
        <br />
        Nome, faixa etária e PBS ficam públicos. Para sair, desligue “Aparecer no ranking público”
        no Config.
      </p>
    </div>
  )
}
