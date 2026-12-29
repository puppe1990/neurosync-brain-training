/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../icons'

interface DuelRoomHeaderProps {
  code: string
  gameName: string
  shareLink: string
  copied: boolean
  onCopyInvite: () => void
  onRefresh: () => void
  onShareInvite: () => void
}

export default function DuelRoomHeader({
  code,
  gameName,
  shareLink,
  copied,
  onCopyInvite,
  onRefresh,
  onShareInvite,
}: DuelRoomHeaderProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-gray-600 block">
            Código da sala
          </span>
          <p className="text-3xl sm:text-4xl font-black tracking-[0.2em] sm:tracking-[0.22em] tabular-nums">
            {code}
          </p>
          <span className="inline-block mt-1.5 text-[10px] font-black uppercase tracking-wide bg-brand-yellow border-2 border-black rounded-lg px-2 py-0.5">
            {gameName} · 60s
          </span>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <button
            type="button"
            onClick={onCopyInvite}
            className="brutalist-button inline-flex items-center gap-1.5 px-2.5 sm:px-4 text-[10px] sm:text-xs"
          >
            <IconMap.Check size={13} />
            {copied ? 'Link copiado!' : 'Copiar convite'}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="brutalist-button inline-flex items-center gap-1.5 px-2.5 sm:px-4 text-[10px] sm:text-xs"
          >
            <IconMap.RefreshCw size={13} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="bg-brand-yellow border-2 border-black rounded-xl p-2.5 sm:p-3 mb-4 sm:mb-5">
        <span className="text-[10px] font-black uppercase text-gray-700 block mb-0.5">
          Link do duelo
        </span>
        <p className="text-[11px] sm:text-xs font-bold break-all">{shareLink}</p>
      </div>

      <button
        type="button"
        onClick={onShareInvite}
        className="w-full min-h-12 bg-brand-blue text-white border-4 border-black rounded-xl sm:rounded-2xl py-3 px-4 font-black uppercase text-xs sm:text-sm shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] inline-flex items-center justify-center gap-2 mb-4 sm:mb-5"
      >
        <IconMap.Share2 size={17} />
        Compartilhar convite
      </button>
    </>
  )
}
