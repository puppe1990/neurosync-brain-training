/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import { COGNITIVE_CATEGORIES, CognitiveCategory, PUZZLES, UserStats } from '../types';
import {
  ACHIEVEMENTS,
  calculateCategoryScores,
  getCohortBenchmarks,
  getCohortPercentile,
  getRankForPbs,
} from './pbs';

const SHORT_RADAR_LABELS: Record<CognitiveCategory, string> = {
  'Memória': 'Memória',
  'Resolução de Problemas': 'Problemas',
  'Agilidade Mental': 'Agilidade',
  'Foco': 'Foco',
  'Emoção': 'Emoção',
  'Linguagem': 'Linguagem',
};

export function exportCognitiveProfilePdf(stats: UserStats): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 15;
  const contentW = pageW - margin * 2; // 180mm

  const categoryScores = calculateCategoryScores(stats.gameRatings);
  const cohort = getCohortBenchmarks(stats.profile);
  const percentile = getCohortPercentile(stats.overallPbs, cohort.overallAvg);
  const overallRank = getRankForPbs(stats.overallPbs);

  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // --- Header Banner ---
  doc.setFillColor(37, 99, 235); // brand-blue
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.8);
  doc.roundedRect(margin, y, contentW, 28, 4, 4, 'FD');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('NEUROSYNC - RELATÓRIO COGNITIVO (PBS)', margin + 6, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const nowStr = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(
    `Atleta: ${stats.profile.name}  |  Faixa: ${stats.profile.ageGroup}  |  ${stats.profile.education}  |  ${stats.profile.occupation}`,
    margin + 6,
    y + 17.5
  );
  doc.text(
    `Objetivo principal: ${stats.profile.focusGoal}  |  Gerado em: ${nowStr}`,
    margin + 6,
    y + 23
  );

  y += 35;

  // --- Executive KPI Cards (3 columns) ---
  const kpiW = (contentW - 8) / 3;
  const kpiH = 26;

  // Card 1: Overall PBS
  doc.setFillColor(254, 252, 232); // brand-yellow
  doc.roundedRect(margin, y, kpiW, kpiH, 3, 3, 'FD');
  doc.setTextColor(90, 90, 90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('PEAK BRAIN SCORE (PBS)', margin + 4, y + 6);
  doc.setTextColor(37, 99, 235);
  doc.setFontSize(20);
  doc.text(`${stats.overallPbs} / 1000`, margin + 4, y + 16);
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(8);
  doc.text(`${overallRank.tier.name} (Medalha ${overallRank.tier.medal})`, margin + 4, y + 22.5);

  // Card 2: Cohort Comparison
  const kpi2X = margin + kpiW + 4;
  doc.setFillColor(250, 204, 21); // brand-gold
  doc.roundedRect(kpi2X, y, kpiW, kpiH, 3, 3, 'FD');
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(7.5);
  doc.text('COMPARAÇÃO POR PERFIL', kpi2X + 4, y + 6);
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(18);
  doc.text(stats.overallPbs > 0 ? `Top ${100 - percentile + 1}%` : '--', kpi2X + 4, y + 16);
  doc.setFontSize(8);
  doc.text(`Média faixa ${stats.profile.ageGroup}: ${cohort.overallAvg} PBS`, kpi2X + 4, y + 22.5);

  // Card 3: Activity & Streak
  const kpi3X = margin + (kpiW + 4) * 2;
  doc.setFillColor(240, 253, 244); // soft green
  doc.roundedRect(kpi3X, y, kpiW, kpiH, 3, 3, 'FD');
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(7.5);
  doc.text('ATIVIDADE & SEQUÊNCIA', kpi3X + 4, y + 6);
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(18);
  doc.text(`${stats.sessions.length} partidas`, kpi3X + 4, y + 16);
  doc.setFontSize(8);
  doc.text(`Streak diário: ${stats.dailyStreak} dias`, kpi3X + 4, y + 22.5);

  y += kpiH + 10;

  // --- 6 Cognitive Categories Section (Vector Radar + Progress Bars) ---
  ensureSpace(74);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MAPA DAS 6 CATEGORIAS COGNITIVAS (VOCÊ VS MÉDIA DA FAIXA)', margin, y);
  y += 4;

  const boxH = 66;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, contentW, boxH, 3, 3, 'FD');

  // Vector 6-axis Radar on the left inside the box
  const radarCx = margin + 35;
  const radarCy = y + boxH / 2 + 1;
  const radarR = 21;
  const getRadarPt = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const r = (Math.max(0, Math.min(1000, val)) / 1000) * radarR;
    return { x: radarCx + r * Math.cos(angle), y: radarCy + r * Math.sin(angle) };
  };

  // Concentric rings
  doc.setDrawColor(215, 215, 215);
  doc.setLineWidth(0.3);
  for (const ring of [250, 500, 750, 1000]) {
    for (let i = 0; i < 6; i++) {
      const p1 = getRadarPt(i, ring);
      const p2 = getRadarPt((i + 1) % 6, ring);
      doc.line(p1.x, p1.y, p2.x, p2.y);
    }
  }
  // Spokes + Labels
  doc.setFontSize(6.5);
  doc.setTextColor(60, 60, 60);
  COGNITIVE_CATEGORIES.forEach((cat, i) => {
    const outer = getRadarPt(i, 1000);
    doc.line(radarCx, radarCy, outer.x, outer.y);
    const lblPt = getRadarPt(i, 1280);
    doc.text(SHORT_RADAR_LABELS[cat], lblPt.x, lblPt.y, { align: 'center', baseline: 'middle' });
  });

  // Cohort polygon (orange)
  doc.setDrawColor(249, 115, 22);
  doc.setLineWidth(0.7);
  for (let i = 0; i < 6; i++) {
    const c1 = getRadarPt(i, cohort.categories[COGNITIVE_CATEGORIES[i]]);
    const c2 = getRadarPt((i + 1) % 6, cohort.categories[COGNITIVE_CATEGORIES[(i + 1) % 6]]);
    doc.line(c1.x, c1.y, c2.x, c2.y);
  }

  // User polygon (blue)
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(1);
  for (let i = 0; i < 6; i++) {
    const u1 = getRadarPt(i, categoryScores[COGNITIVE_CATEGORIES[i]] || 0);
    const u2 = getRadarPt((i + 1) % 6, categoryScores[COGNITIVE_CATEGORIES[(i + 1) % 6]] || 0);
    doc.line(u1.x, u1.y, u2.x, u2.y);
    doc.setFillColor(37, 99, 235);
    doc.circle(u1.x, u1.y, 1, 'F');
  }

  // Legend below radar
  doc.setFontSize(6.5);
  doc.setTextColor(37, 99, 235);
  doc.text('Azul: Você', radarCx - 16, y + boxH - 3.5);
  doc.setTextColor(249, 115, 22);
  doc.text('Laranja: Média', radarCx + 3, y + boxH - 3.5);

  // Horizontal category bars on the right
  const barAreaX = margin + 74;
  const barW = contentW - 80;
  COGNITIVE_CATEGORIES.forEach((cat, idx) => {
    const rowY = y + 7 + idx * 9.5;
    const score = categoryScores[cat] || 0;
    const avg = cohort.categories[cat];
    const diff = score - avg;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(20, 20, 20);
    doc.text(cat, barAreaX, rowY);

    const diffLabel = score > 0 ? ` (${diff >= 0 ? '+' : ''}${diff})` : '';
    doc.setFont('helvetica', 'normal');
    doc.text(`${score} / Média ${avg}${diffLabel}`, barAreaX + barW, rowY, { align: 'right' });

    // Bar track
    doc.setFillColor(235, 235, 235);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.rect(barAreaX, rowY + 1.5, barW, 3.2, 'FD');

    if (score > 0) {
      doc.setFillColor(37, 99, 235);
      doc.rect(barAreaX, rowY + 1.5, (barW * Math.min(1000, score)) / 1000, 3.2, 'F');
    }

    // Cohort marker line
    const markerX = barAreaX + (barW * Math.min(1000, avg)) / 1000;
    doc.setDrawColor(249, 115, 22);
    doc.setLineWidth(0.7);
    doc.line(markerX, rowY + 1, markerX, rowY + 5.2);
  });

  y += boxH + 10;

  // --- Performance by Game Table ---
  ensureSpace(58);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('DESEMPENHO POR JOGO (MÉDIA DIRETA DO PBS GERAL)', margin, y);
  y += 4;

  // Table header
  doc.setFillColor(17, 24, 39);
  doc.rect(margin, y, contentW, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.text('JOGO', margin + 3, y + 5.3);
  doc.text('ÁREAS TREINADAS', margin + 45, y + 5.3);
  doc.text('PBS ATUAL', margin + 106, y + 5.3);
  doc.text('RECORDE', margin + 127, y + 5.3);
  doc.text('PATENTE', margin + 146, y + 5.3);
  doc.text('ADAPT.', margin + 177, y + 5.3, { align: 'right' });
  y += 8;

  PUZZLES.forEach((puzzle, idx) => {
    const rating = stats.gameRatings[puzzle.id];
    const pbs = rating?.pbs || 0;
    const bestPbs = rating?.bestPbs || 0;
    const lv = rating?.adaptiveLevel || 3;
    const { tier } = getRankForPbs(pbs);

    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.setDrawColor(210, 210, 210);
    doc.setLineWidth(0.3);
    doc.rect(margin, y, contentW, 8, 'FD');

    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(puzzle.name, margin + 3, y + 5.3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(80, 80, 80);
    doc.text(puzzle.categories.join(', '), margin + 45, y + 5.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(37, 99, 235);
    doc.text(pbs > 0 ? `${pbs}` : '-', margin + 106, y + 5.3);

    doc.setTextColor(40, 40, 40);
    doc.text(bestPbs > 0 ? `${bestPbs}` : '-', margin + 127, y + 5.3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(rating && rating.gamesPlayed > 0 ? tier.name : 'Sem patente', margin + 146, y + 5.3);

    doc.setFont('helvetica', 'bold');
    doc.text(`Nv. ${lv}`, margin + 177, y + 5.3, { align: 'right' });

    y += 8;
  });

  y += 9;

  // --- Unlocked Achievements ---
  const unlockedList = ACHIEVEMENTS.filter((a) => stats.unlockedAchievements.includes(a.id));
  ensureSpace(24 + unlockedList.length * 6);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`CONQUISTAS COGNITIVAS (${unlockedList.length} / ${ACHIEVEMENTS.length})`, margin, y);
  y += 5;

  if (unlockedList.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(110, 110, 110);
    doc.text('Nenhuma conquista desbloqueada até o momento.', margin, y);
    y += 8;
  } else {
    unlockedList.forEach((ach) => {
      ensureSpace(7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(37, 99, 235);
      doc.text(`[OK] ${ach.title}:`, margin + 2, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(50, 50, 50);
      doc.text(ach.description, margin + 48, y);
      y += 5.5;
    });
    y += 4;
  }

  // --- Session History ---
  const recentSessions = [...stats.sessions].slice(-25).reverse();
  ensureSpace(26);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`HISTÓRICO RECENTE (${recentSessions.length} ÚLTIMAS SESSÕES)`, margin, y);
  y += 4;

  if (recentSessions.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(110, 110, 110);
    doc.text('Nenhuma partida registrada até o momento.', margin, y + 3);
  } else {
    const drawHistoryHeader = () => {
      doc.setFillColor(17, 24, 39);
      doc.rect(margin, y, contentW, 7.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('DATA', margin + 3, y + 5);
      doc.text('JOGO', margin + 36, y + 5);
      doc.text('CATEGORIA', margin + 84, y + 5);
      doc.text('PBS PARTIDA', margin + 128, y + 5);
      doc.text('PRECISÃO', margin + 153, y + 5);
      doc.text('NÍVEL', margin + 177, y + 5, { align: 'right' });
      y += 7.5;
    };

    drawHistoryHeader();

    recentSessions.forEach((session, idx) => {
      if (y + 7.5 > pageH - 18) {
        doc.addPage();
        y = 18;
        drawHistoryHeader();
      }

      const res = session.results[0];
      if (!res) return;
      const puz = PUZZLES.find((p) => p.id === res.puzzleId);
      const dateLabel = new Date(session.timestamp).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });

      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.25);
      doc.rect(margin, y, contentW, 7, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(60, 60, 60);
      doc.text(dateLabel, margin + 3, y + 4.8);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 24, 39);
      doc.text(puz?.name || res.puzzleId, margin + 36, y + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(res.category, margin + 84, y + 4.8);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(37, 99, 235);
      const deltaStr =
        typeof res.gamePbsDelta === 'number'
          ? ` (${res.gamePbsDelta >= 0 ? '+' : ''}${res.gamePbsDelta})`
          : '';
      doc.text(`${res.sessionPbs ?? res.score}${deltaStr}`, margin + 128, y + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(40, 40, 40);
      doc.text(`${Math.round((res.accuracy ?? 0) * 100)}%`, margin + 153, y + 4.8);

      doc.setFont('helvetica', 'bold');
      doc.text(`Nv. ${res.adaptiveLevelEnd || 3}`, margin + 177, y + 4.8, { align: 'right' });

      y += 7;
    });
  }

  // --- Footer on every page ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 13, pageW - margin, pageH - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text('NeuroSync: Brain Training - Resumo de Perfil Cognitivo (PBS)', margin, pageH - 8);
    doc.text(`Página ${p} de ${totalPages}`, pageW - margin, pageH - 8, { align: 'right' });
  }

  const safeName = (stats.profile.name || 'atleta')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const dateTag = new Date().toISOString().split('T')[0];
  doc.save(`neurosync-perfil-${safeName || 'neural'}-${dateTag}.pdf`);
}
