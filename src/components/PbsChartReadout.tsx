/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ChartPoint } from '../lib/pbsChartSeries'

interface PbsChartReadoutProps {
  activePoint: ChartPoint
  granularity: 'DAY' | 'SESSION'
  metric: string
}

export default function PbsChartReadout({
  activePoint,
  granularity,
  metric,
}: PbsChartReadoutProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-4 sm:mb-5 bg-brand-yellow/60 border-2 border-black rounded-xl sm:rounded-2xl p-3">
      <div>
        <span className="text-[10px] font-black uppercase text-gray-600 block">
          {granularity === 'DAY' ? 'Data' : 'Sessão'}
        </span>
        <span className="text-sm font-black tabular-nums">{activePoint.fullDateLabel}</span>
      </div>
      <div>
        <span className="text-[10px] font-black uppercase text-gray-600 block">
          {metric === 'OVERALL' ? 'PBS Geral' : 'PBS do Jogo'}
        </span>
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-black text-brand-blue tabular-nums">{activePoint.pbs}</span>
          {activePoint.delta !== null && (
            <span
              className={`text-xs font-black tabular-nums ${
                activePoint.delta >= 0 ? 'text-green-700' : 'text-red-600'
              }`}
            >
              ({activePoint.delta >= 0 ? '+' : ''}
              {activePoint.delta})
            </span>
          )}
        </div>
      </div>
      <div>
        <span className="text-[10px] font-black uppercase text-gray-600 block">
          {granularity === 'DAY' ? 'Melhor Partida' : 'PBS da Partida'}
        </span>
        <span className="text-sm font-black tabular-nums">{activePoint.sessionPbs} PBS</span>
      </div>
      <div>
        <span className="text-[10px] font-black uppercase text-gray-600 block">
          Precisão · Partidas
        </span>
        <span className="text-sm font-black tabular-nums">
          {(activePoint.accuracy * 100).toFixed(0)}% · {activePoint.matchesCount}{' '}
          {activePoint.matchesCount === 1 ? 'jogo' : 'jogos'}
        </span>
      </div>
    </div>
  )
}
