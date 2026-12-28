/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../../icons'
import { PUZZLES, type TrainingSession } from '../../types'

interface SessionHistoryPanelProps {
  sessions: TrainingSession[]
}

export default function SessionHistoryPanel({ sessions }: SessionHistoryPanelProps) {
  return (
    <div className="bg-white border-4 border-black rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] overflow-hidden">
      <div className="p-4 sm:p-5 bg-black text-white flex justify-between items-center">
        <span className="font-black uppercase text-xs sm:text-sm tracking-wider">
          Histórico neural
        </span>
        <IconMap.History size={20} className="text-brand-orange" />
      </div>
      <div className="divide-y-4 divide-black">
        {sessions
          .slice(-10)
          .reverse()
          .map((session, index) => {
            const res = session.results[0]
            const puzzle = PUZZLES.find((item) => item.id === res.puzzleId)
            return (
              <div
                key={session.id || index}
                className="p-5 flex justify-between items-center bg-white hover:bg-brand-yellow transition-colors"
              >
                <div className="flex flex-col">
                  <span className="text-base font-black uppercase">
                    {puzzle?.name || res.puzzleId}
                  </span>
                  <span className="text-xs font-bold text-gray-500">
                    {new Date(session.timestamp).toLocaleDateString('pt-BR')} · {res.category} · Nv.{' '}
                    {res.adaptiveLevelEnd || 3}
                  </span>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-xl font-black text-brand-blue block">
                    {res.sessionPbs ?? res.score} PBS
                  </span>
                  {typeof res.gamePbsDelta === 'number' && (
                    <span
                      className={`text-xs font-black ${
                        res.gamePbsDelta >= 0 ? 'text-green-700' : 'text-red-600'
                      }`}
                    >
                      {res.gamePbsDelta >= 0 ? `+${res.gamePbsDelta}` : res.gamePbsDelta} no jogo
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        {sessions.length === 0 && (
          <div className="p-16 text-center text-gray-400 font-black uppercase tracking-[0.15em]">
            Nenhuma partida registrada ainda
          </div>
        )}
      </div>
    </div>
  )
}
