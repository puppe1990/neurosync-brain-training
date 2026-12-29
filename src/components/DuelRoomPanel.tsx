/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../icons'
import { findDuelGame } from '../lib/duelGames'
import type { DuelPlayer, DuelResultInput, DuelRoom } from '../lib/duelApi'
import { PlayerSlot } from './DuelPlayerCards'
import DuelRoomHeader from './DuelRoomHeader'
import DuelRoomStatus from './DuelRoomStatus'

interface DuelRoomPanelProps {
  room: DuelRoom
  myPlayerId: string | null
  me: DuelPlayer | null
  shareLink: string
  copied: boolean
  countdown: number | null
  busy: boolean
  pendingResult: DuelResultInput | null
  onCopyInvite: () => void
  onShareInvite: () => void
  onRefresh: () => void
  onStart: () => void
  onResubmit: (input: DuelResultInput) => void
  onRematch: () => void
  onBackToLobby: () => void
}

function finishedHeadline(room: DuelRoom, myPlayerId: string | null): string {
  if (room.isDraw) return 'Empate!'
  return room.winnerPlayerId === myPlayerId ? 'Você venceu!' : 'Adversário venceu'
}

function FinishedRoom({
  room,
  myPlayerId,
  busy,
  onRematch,
  onBackToLobby,
}: Pick<DuelRoomPanelProps, 'room' | 'myPlayerId' | 'busy' | 'onRematch' | 'onBackToLobby'>) {
  const iWon = room.winnerPlayerId === myPlayerId
  const game = findDuelGame(room.gameId)
  return (
    <div className="text-center">
      <h3
        className={`text-2xl sm:text-4xl font-black uppercase italic ${
          room.isDraw ? 'text-amber-600' : iWon ? 'text-green-700' : 'text-brand-red'
        }`}
      >
        {finishedHeadline(room, myPlayerId)}
      </h3>
      <p className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider sm:tracking-widest mt-1 mb-4 sm:mb-5">
        Sala {room.code} · {game.name} · 60s
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 mb-4 sm:mb-5">
        <PlayerSlot
          player={room.host}
          isMe={room.host.playerId === myPlayerId}
          isWinner={room.winnerPlayerId === room.host.playerId}
          emptyLabel="Sem adversário"
        />
        <PlayerSlot
          player={room.guest}
          isMe={room.guest?.playerId === myPlayerId}
          isWinner={room.winnerPlayerId === room.guest?.playerId}
          emptyLabel="Adversário não entrou"
        />
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 justify-center">
        <button
          type="button"
          onClick={onRematch}
          disabled={busy}
          className="brutalist-button disabled:opacity-60"
        >
          {busy ? 'Criando...' : 'Revanche'}
        </button>
        <button type="button" onClick={onBackToLobby} className="brutalist-button">
          Voltar ao lobby
        </button>
      </div>
    </div>
  )
}

function ExpiredRoom({ busy, onRematch }: Pick<DuelRoomPanelProps, 'busy' | 'onRematch'>) {
  return (
    <div className="text-center py-4">
      <IconMap.Timer size={36} className="mx-auto text-brand-orange mb-2" />
      <h3 className="text-xl sm:text-2xl font-black uppercase">Sala expirada</h3>
      <p className="text-sm font-bold text-gray-600 mt-1 mb-5">
        Esta sala passou de 2 horas e não aceita mais jogadas. Crie uma nova para duelar.
      </p>
      <button type="button" onClick={onRematch} disabled={busy} className="brutalist-button">
        Criar nova sala
      </button>
    </div>
  )
}

export default function DuelRoomPanel({
  room,
  myPlayerId,
  me,
  shareLink,
  copied,
  countdown,
  busy,
  pendingResult,
  onCopyInvite,
  onShareInvite,
  onRefresh,
  onStart,
  onResubmit,
  onRematch,
  onBackToLobby,
}: DuelRoomPanelProps) {
  return (
    <div className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
      {room.status === 'finished' ? (
        <FinishedRoom
          room={room}
          myPlayerId={myPlayerId}
          busy={busy}
          onRematch={onRematch}
          onBackToLobby={onBackToLobby}
        />
      ) : room.status === 'expired' ? (
        <ExpiredRoom busy={busy} onRematch={onRematch} />
      ) : (
        <>
          <DuelRoomHeader
            code={room.code}
            gameName={findDuelGame(room.gameId).name}
            shareLink={shareLink}
            copied={copied}
            onCopyInvite={onCopyInvite}
            onRefresh={onRefresh}
            onShareInvite={onShareInvite}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 mb-4 sm:mb-5">
            <PlayerSlot
              player={room.host}
              isMe={room.host.playerId === myPlayerId}
              isWinner={false}
              emptyLabel="Sem adversário"
            />
            <PlayerSlot
              player={room.guest}
              isMe={room.guest?.playerId === myPlayerId}
              isWinner={false}
              emptyLabel="Aguardando adversário entrar..."
            />
          </div>

          <DuelRoomStatus
            room={room}
            me={me}
            pendingResult={pendingResult}
            busy={busy}
            countdown={countdown}
            onStart={onStart}
            onResubmit={onResubmit}
          />
        </>
      )}
    </div>
  )
}
