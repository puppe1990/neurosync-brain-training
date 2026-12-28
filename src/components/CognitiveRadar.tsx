/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { COGNITIVE_CATEGORIES, CognitiveCategory } from '../types';

interface CognitiveRadarProps {
  userScores: Record<CognitiveCategory, number>;
  cohortScores: Record<CognitiveCategory, number>;
  size?: number;
}

const SHORT_LABELS: Record<CognitiveCategory, string> = {
  'Memória': 'Memória',
  'Resolução de Problemas': 'Problemas',
  'Agilidade Mental': 'Agilidade',
  'Foco': 'Foco',
  'Emoção': 'Emoção',
  'Linguagem': 'Linguagem',
};

export default function CognitiveRadar({
  userScores,
  cohortScores,
  size = 280,
}: CognitiveRadarProps) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const count = COGNITIVE_CATEGORIES.length;

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(1000, value)) / 1000) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const toPath = (values: number[]) =>
    values
      .map((val, idx) => {
        const pt = getPoint(idx, val);
        return `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  const userPath = toPath(COGNITIVE_CATEGORIES.map((c) => userScores[c] || 0));
  const cohortPath = toPath(COGNITIVE_CATEGORIES.map((c) => cohortScores[c] || 0));

  const rings = [250, 500, 750, 1000];

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
        role="img"
        aria-label="Gráfico radar das seis categorias cognitivas comparado à média da faixa etária"
      >
        {/* Concentric grid polygons */}
        {rings.map((ring) => (
          <path
            key={ring}
            d={toPath(COGNITIVE_CATEGORIES.map(() => ring))}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={ring === 1000 ? 2 : 1.5}
          />
        ))}

        {/* Axes */}
        {COGNITIVE_CATEGORIES.map((cat, idx) => {
          const outer = getPoint(idx, 1000);
          const labelPt = getPoint(idx, 1240);
          return (
            <g key={cat}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#d1d5db"
                strokeWidth={1.5}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-gray-900 font-black text-[10px] uppercase"
              >
                {SHORT_LABELS[cat]}
              </text>
            </g>
          );
        })}

        {/* Cohort Average Polygon */}
        <path
          d={cohortPath}
          fill="rgba(249, 115, 22, 0.14)"
          stroke="#f97316"
          strokeWidth={2.5}
          strokeDasharray="5 4"
        />

        {/* User PBS Polygon */}
        <path
          d={userPath}
          fill="rgba(37, 99, 235, 0.25)"
          stroke="#2563eb"
          strokeWidth={3}
        />

        {/* User Nodes */}
        {COGNITIVE_CATEGORIES.map((cat, idx) => {
          const val = userScores[cat] || 0;
          const pt = getPoint(idx, val);
          return (
            <circle
              key={cat}
              cx={pt.x}
              cy={pt.y}
              r={4.5}
              fill={val > 0 ? '#2563eb' : '#9ca3af'}
              stroke="#000000"
              strokeWidth={2}
            />
          );
        })}
      </svg>

      <div className="flex items-center gap-6 mt-2 text-xs font-black uppercase">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 bg-brand-blue border-2 border-black inline-block" />
          <span>Você</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 bg-brand-orange/40 border-2 border-brand-orange inline-block" />
          <span>Média da Faixa</span>
        </div>
      </div>
    </div>
  );
}
