/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../icons'
import type { DuelPlayer, DuelResultInput, DuelRoom } from '../lib/duelApi'

interface DuelRoomStatusProps {
  room: DuelRoom
  me: DuelPlayer | null
  pendingResult: DuelResultInput | null
  busy: boolean
  countdown: number | null
  onStart: () => void
  onResubmit: (input: DuelResultInput) => void
}

export default function DuelRoomStatus({
  room,
  me,
  pendingResult,
  busy,
  countdown,
  onStart,
  onResubmit,
}: DuelRoomStatusProps) {
  if (pendingResult) {
    return (
      <div className="border-4 border-black rounded-2xl bg-red-50 p-4 text-center">
        <p className="text-sm font-black text-red-800">Seu resultado ainda não foi enviado.</p>
        <button
          type="button"
          onClick={() => onResubmit(pendingResult)}
          disabled={busy}
          className="brutalist-button mt-3 disabled:opacity-60"
        >
          <IconMap.RefreshCw size={13} className="inline mr-1.5 -mt-0.5" />
          {busy ? 'Enviando...' : 'Reenviar resultado'}
        </button>
      </div>
    )
  }
  if (me?.finished) {
    return (
      <div className="text-center py-3 border-4 border-black rounded-2xl bg-gray-50">
        <IconMap.RefreshCw size={20} className="mx-auto mb-1.5 animate-spin" />
        <p className="text-sm font-black uppercase">Aguardando adversário terminar...</p>
        <p className="text-[11px] font-bold text-gray-500 mt-1">
          O placar aparece automaticamente quando ele terminar.
        </p>
      </div>
    )
  }
  if (room.status === 'starting') {
    return (
      <div className="text-center py-5 border-4 border-black rounded-2xl bg-brand-blue text-white">
        <p className="text-[11px] font-black uppercase tracking-wider text-blue-100">
          Duelo sincronizado · prepare o teclado
        </p>
        <p className="text-6xl font-black italic tabular-nums leading-tight">{countdown ?? 0}</p>
        <p className="text-[11px] font-bold text-blue-100">
          As contas começam ao mesmo tempo para os dois
        </p>
      </div>
    )
  }
  if (room.status === 'ready' && me) {
    return (
      <div className="text-center">
        <button
          type="button"
          onClick={onStart}
          disabled={busy}
          className="w-full min-h-14 bg-brand-orange text-white border-4 border-black rounded-xl sm:rounded-2xl py-3.5 font-black text-lg sm:text-xl uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] disabled:opacity-60"
        >
          {busy ? 'Iniciando...' : 'Iniciar duelo'}
        </button>
        <p className="text-[11px] font-bold text-gray-500 mt-2">
          Duelo ao vivo de 60s · mesma sequência para os dois · quem fizer mais pontos vence
        </p>
      </div>
    )
  }
  if (room.status === 'waiting') {
    return (
      <p className="text-center text-[11px] sm:text-xs font-bold text-gray-600">
        Compartilhe o código ou o link. Quando o adversário entrar, o botão de iniciar aparece para
        os dois.
      </p>
    )
  }
  return (
    <p className="text-center text-sm font-bold text-gray-600">
      Você não participa desta sala. Peça o código a quem criou ou crie a sua.
    </p>
  )
}
