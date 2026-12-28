/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { IconMap } from '../icons';
import { Difficulty } from '../types';
import { audio } from '../lib/audio';

interface ShapeStackProps {
  difficulty: Difficulty;
  initialAdaptiveLevel?: number;
  onLiveProgress?: (info: { adaptiveLevel: number; streak?: number }) => void;
  onFinish: (score: number, accuracy: number, timeSpent: number, finalAdaptiveLevel?: number) => void;
}

type Grid = boolean[][];

export default function ShapeStack({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
}: ShapeStackProps) {
  const [adaptiveLevel, setAdaptiveLevel] = useState(initialAdaptiveLevel);
  const [targetGrid, setTargetGrid] = useState<Grid>([]);
  const [compareGrid, setCompareGrid] = useState<Grid>([]);
  const [isSame, setIsSame] = useState(false);
  const [score, setScore] = useState(0);
  const [hits, setHits] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(
    difficulty === 'EASY' ? 45 : difficulty === 'HARD' ? 30 : difficulty === 'CHAMPION' ? 25 : 35
  );
  const [startTime] = useState(Date.now());
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const finishedRef = useRef(false);

  const rotateGrid = (grid: Grid): Grid => {
    const size = grid.length;
    const newGrid = Array(size)
      .fill(0)
      .map(() => Array(size).fill(false));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        newGrid[c][size - 1 - r] = grid[r][c];
      }
    }
    return newGrid;
  };

  const gridsMatch = (g1: Grid, g2: Grid): boolean => {
    for (let r = 0; r < g1.length; r++) {
      for (let c = 0; c < g1[r].length; c++) {
        if (g1[r][c] !== g2[r][c]) return false;
      }
    }
    return true;
  };

  const generateChallenge = useCallback(
    (levelOverride?: number) => {
      const lv = levelOverride ?? adaptiveLevel;
      const size = lv <= 5 ? 3 : lv <= 13 ? 4 : 5;
      const grid: Grid = Array(size)
        .fill(0)
        .map(() => Array(size).fill(false));

      const blockCount = Math.min(size * size - 2, Math.max(3, Math.round(size + lv * 0.45)));

      let placed = 0;
      while (placed < blockCount) {
        const r = Math.floor(Math.random() * size);
        const c = Math.floor(Math.random() * size);
        if (!grid[r][c]) {
          grid[r][c] = true;
          placed++;
        }
      }

      const same = Math.random() > 0.5;
      let compare: Grid = grid.map((row) => [...row]);

      if (same) {
        const rotations = Math.floor(Math.random() * 3) + 1; // Always at least 90° rotation
        for (let i = 0; i < rotations; i++) {
          compare = rotateGrid(compare);
        }
      } else {
        // Modify one or two cells and rotate to keep visual challenge genuine
        let attempts = 0;
        let actuallySame = true;
        while (actuallySame && attempts < 15) {
          attempts++;
          compare = grid.map((row) => [...row]);
          const r = Math.floor(Math.random() * size);
          const c = Math.floor(Math.random() * size);
          compare[r][c] = !compare[r][c];

          const rotations = Math.floor(Math.random() * 4);
          for (let i = 0; i < rotations; i++) {
            compare = rotateGrid(compare);
          }

          let temp = grid;
          actuallySame = false;
          for (let i = 0; i < 4; i++) {
            if (gridsMatch(temp, compare)) actuallySame = true;
            temp = rotateGrid(temp);
          }
        }
      }

      setTargetGrid(grid);
      setCompareGrid(compare);
      setIsSame(same);
      setFeedback(null);
    },
    [adaptiveLevel]
  );

  useEffect(() => {
    generateChallenge(initialAdaptiveLevel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true;
      audio.playComplete();
      const totalAttempted = hits + mistakes;
      const accuracy = totalAttempted > 0 ? hits / totalAttempted : 0;
      onFinish(score, accuracy, Date.now() - startTime, adaptiveLevel);
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 5 && t > 1) audio.playTick();
        return Math.max(0, t - 1);
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft, onFinish, score, hits, mistakes, startTime, adaptiveLevel]);

  const handleAnswer = (answer: boolean) => {
    if (feedback || finishedRef.current) return;

    if (answer === isSame) {
      audio.playCorrect();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setHits((h) => h + 1);
      setScore((s) => s + 15 + adaptiveLevel * 2);
      setFeedback('correct');

      let nextLv = adaptiveLevel;
      if (nextStreak % 3 === 0) {
        nextLv = Math.min(20, adaptiveLevel + 1);
        setAdaptiveLevel(nextLv);
      }
      onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak });
      setTimeout(() => generateChallenge(nextLv), 180);
    } else {
      audio.playWrong();
      setStreak(0);
      setMistakes((m) => m + 1);
      setFeedback('wrong');
      const nextLv = Math.max(1, adaptiveLevel - 1);
      setAdaptiveLevel(nextLv);
      setTimeout(() => generateChallenge(nextLv), 450);
    }
  };

  const renderGrid = (grid: Grid) => {
    const cellSize = grid.length >= 5 ? 'w-5 h-5' : 'w-6 h-6';
    return (
      <div
        className="grid gap-1 bg-black p-1.5 rounded-lg"
        style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))` }}
      >
        {grid.map((row, r) =>
          row.map((cell, c) => (
            <div
              key={`${r}-${c}`}
              className={`${cellSize} rounded-sm ${cell ? 'bg-brand-blue' : 'bg-gray-800'}`}
            />
          ))
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center max-w-sm mx-auto">
      <div className="w-full flex justify-between items-center mb-6 gap-2">
        <div className="bg-black text-white px-4 py-2 border-2 border-black rounded-lg shadow-[4px_4px_0px_0px_rgba(37,99,235,1)]">
          <div className="flex items-center gap-2">
            <IconMap.Timer size={14} className="text-brand-gold" />
            <span className="font-black text-xl italic tabular-nums">{timeLeft}s</span>
          </div>
        </div>

        <div className="bg-brand-gold border-4 border-black px-3 py-1.5 rounded-lg text-center">
          <span className="block text-[9px] font-black uppercase leading-none text-black/70">
            Adaptativo
          </span>
          <span className="font-black text-base tabular-nums">
            Nv. {adaptiveLevel} · {targetGrid.length || 3}×{targetGrid.length || 3}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] font-black opacity-50 uppercase tracking-widest">Pontos</span>
          <span className="font-black text-2xl text-brand-green tabular-nums">{score}</span>
        </div>
      </div>

      <div className="text-center mb-6 h-10 flex items-center justify-center font-black text-sm tracking-widest text-gray-900 border-b-4 border-black w-full uppercase">
        SÃO IDÊNTICOS APÓS ROTAÇÃO?
      </div>

      <div className="flex justify-around items-center w-full mb-8 gap-3">
        <motion.div
          key="target"
          className="p-4 bg-white border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          {renderGrid(targetGrid)}
        </motion.div>

        <div className="text-2xl font-black text-brand-orange">↻</div>

        <motion.div
          key="compare"
          animate={{ x: feedback === 'wrong' ? [0, -5, 5, -5, 5, 0] : 0 }}
          className="p-4 bg-white border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          {renderGrid(compareGrid)}
        </motion.div>
      </div>

      <div className="grid grid-cols-2 gap-4 w-full">
        <button
          onClick={() => handleAnswer(true)}
          className="p-5 bg-brand-green border-4 border-black rounded-2xl font-black text-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all active:translate-y-[2px] active:shadow-none uppercase"
        >
          SIM
        </button>
        <button
          onClick={() => handleAnswer(false)}
          className="p-5 bg-brand-red text-white border-4 border-black rounded-2xl font-black text-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-all active:translate-y-[2px] active:shadow-none uppercase"
        >
          NÃO
        </button>
      </div>

      <AnimatePresence>
        {feedback === 'wrong' && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-5 text-brand-red font-black text-xs uppercase"
          >
            Erro detectado · Nível ajustado
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
