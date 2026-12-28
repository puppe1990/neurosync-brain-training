/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'motion/react';
import { IconMap } from '../icons';
import { Difficulty } from '../types';
import { audio } from '../lib/audio';

interface MathRushProps {
  difficulty: Difficulty;
  initialAdaptiveLevel?: number;
  onLiveProgress?: (info: { adaptiveLevel: number; streak?: number }) => void;
  onFinish: (score: number, accuracy: number, timeSpent: number, finalAdaptiveLevel?: number) => void;
  isDaily?: boolean;
  seed?: number;
}

export default function MathRush({
  difficulty,
  initialAdaptiveLevel = 3,
  onLiveProgress,
  onFinish,
  isDaily,
  seed,
}: MathRushProps) {
  const [question, setQuestion] = useState<{ text: string; answer: number } | null>(null);
  const [userInput, setUserInput] = useState('');
  const [solvedCount, setSolvedCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [adaptiveLevel, setAdaptiveLevel] = useState(initialAdaptiveLevel);

  const seedRef = useRef(seed || 0);
  const seededRandom = useCallback(() => {
    if (!seed) return Math.random();
    seedRef.current = (seedRef.current * 9301 + 49297) % 233280;
    return seedRef.current / 233280;
  }, [seed]);

  const getInitialTime = () => {
    if (isDaily) return 60;
    if (difficulty === 'EASY') return 45;
    if (difficulty === 'HARD') return 30;
    if (difficulty === 'CHAMPION') return 25;
    return 40;
  };

  const [timeLeft, setTimeLeft] = useState(getInitialTime());
  const [startTime] = useState(Date.now());
  const finishedRef = useRef(false);

  const generateQuestion = useCallback(
    (levelOverride?: number) => {
      const lv = levelOverride ?? adaptiveLevel;
      const ops = ['+', '-'];
      if (lv >= 3) ops.push('*');
      if (lv >= 6) ops.push('/');

      const rng = seed ? seededRandom : Math.random;
      const op = ops[Math.floor(rng() * ops.length)];
      let a = 0;
      let b = 0;
      let text = '';
      let ans = 0;

      if (lv >= 11 && rng() < 0.35) {
        // Two-step arithmetic expression at high adaptive tiers
        const x = Math.floor(rng() * (6 + Math.floor(lv / 2))) + 2;
        const y = Math.floor(rng() * 8) + 2;
        const z = Math.floor(rng() * 9) + 1;
        if (rng() < 0.5) {
          text = `${x} × ${y} + ${z}`;
          ans = x * y + z;
        } else {
          const prod = x * y;
          const sub = Math.min(prod - 1, z);
          text = `${x} × ${y} - ${sub}`;
          ans = prod - sub;
        }
      } else if (op === '/') {
        const quotient = Math.floor(rng() * (5 + Math.floor(lv / 2))) + 2;
        const divisor = Math.floor(rng() * (4 + Math.floor(lv / 3))) + 2;
        a = quotient * divisor;
        b = divisor;
        text = `${a} ÷ ${b}`;
        ans = quotient;
      } else if (op === '*') {
        const maxA = 6 + Math.floor(lv * 0.8);
        const maxB = 5 + Math.floor(lv * 0.5);
        a = Math.floor(rng() * maxA) + 2;
        b = Math.floor(rng() * maxB) + 2;
        text = `${a} × ${b}`;
        ans = a * b;
      } else {
        const maxNum = 15 + lv * 8;
        a = Math.floor(rng() * maxNum) + 2;
        b = Math.floor(rng() * maxNum) + 2;
        if (op === '-' && b > a && lv < 8) {
          [a, b] = [b, a];
        }
        text = `${a} ${op} ${b}`;
        ans = op === '+' ? a + b : a - b;
      }

      setQuestion({ text, answer: ans });
      setUserInput('');
    },
    [adaptiveLevel, seed, seededRandom]
  );

  useEffect(() => {
    generateQuestion(initialAdaptiveLevel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true;
      audio.playComplete();
      const timeSpent = Date.now() - startTime;
      const totalAttempted = solvedCount + mistakes;
      const accuracy = totalAttempted > 0 ? solvedCount / totalAttempted : 0;
      const weightedScore = solvedCount * (90 + adaptiveLevel * 10);
      onFinish(weightedScore, accuracy, timeSpent, adaptiveLevel);
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 5 && t > 1) audio.playTick();
        return Math.max(0, t - 1);
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, solvedCount, mistakes, startTime, onFinish, adaptiveLevel]);

  const handleInput = useCallback(
    (val: string) => {
      if (!question || finishedRef.current) return;

      const parsed = parseInt(val, 10);
      if (!Number.isNaN(parsed) && parsed === question.answer) {
        audio.playCorrect();
        const nextStreak = streak + 1;
        setSolvedCount((s) => s + 1);
        setStreak(nextStreak);

        let nextLv = adaptiveLevel;
        if (nextStreak % 3 === 0) {
          nextLv = Math.min(20, adaptiveLevel + 1);
          setAdaptiveLevel(nextLv);
        }
        onLiveProgress?.({ adaptiveLevel: nextLv, streak: nextStreak });
        generateQuestion(nextLv);
      } else {
        setUserInput(val);
        const ansStr = question.answer.toString();
        const isMismatchPrefix = val.length > 0 && !ansStr.startsWith(val) && val !== '-';
        if (val.length >= ansStr.length || isMismatchPrefix) {
          setTimeout(() => {
            if (parseInt(val, 10) !== question.answer) {
              audio.playWrong();
              setUserInput('');
              setMistakes((m) => m + 1);
              setStreak(0);
              setAdaptiveLevel((lv) => Math.max(1, lv - 1));
            }
          }, 150);
        }
      }
    },
    [question, streak, adaptiveLevel, generateQuestion]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleInput(userInput + e.key);
      } else if (e.key === '-' && userInput === '') {
        setUserInput('-');
      } else if (e.key === 'Backspace') {
        setUserInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        setUserInput('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleInput, userInput]);

  return (
    <div className="flex flex-col items-center max-w-sm mx-auto">
      <div className="w-full flex justify-between items-center mb-8 gap-2">
        <div className="flex flex-col gap-1">
          <div className="bg-black text-white px-4 py-2 border-2 border-black rounded-lg shadow-[4px_4px_0px_0px_rgba(37,99,235,1)]">
            <div className="flex items-center gap-2">
              <IconMap.Timer size={14} className="text-brand-gold" />
              <span className="font-black text-xl italic tabular-nums">{timeLeft}s</span>
            </div>
          </div>
          {isDaily && (
            <div className="text-[10px] font-black uppercase text-brand-orange bg-black px-2 py-0.5 rounded border border-black flex items-center gap-1">
              <IconMap.Zap size={10} />
              Desafio Diário
            </div>
          )}
        </div>

        <div className="bg-brand-gold border-4 border-black px-3 py-1.5 rounded-lg text-center">
          <span className="block text-[9px] font-black uppercase leading-none text-black/70">
            Adaptativo
          </span>
          <span className="font-black text-base tabular-nums">Nv. {adaptiveLevel}</span>
        </div>

        <div className="bg-brand-green border-4 border-black px-4 py-2 rounded-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <div className="flex items-center gap-2">
            <IconMap.Target size={14} className="text-black" />
            <span className="font-black text-xl tabular-nums">{solvedCount}</span>
          </div>
        </div>
      </div>

      <motion.div
        key={question?.text}
        initial={{ scale: 0.9, rotate: -1 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ duration: 0.15 }}
        className="bg-white border-4 border-black p-10 w-full text-center rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-8 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-20 h-20 bg-brand-gold/20 rounded-full -translate-y-1/2 translate-x-1/2" />
        <span className="text-xs font-black tracking-[0.2em] text-gray-500 mb-2 block uppercase">
          Agilidade Mental · Sequência {streak}
        </span>
        <h2 className="text-5xl font-black tabular-nums tracking-tighter text-gray-900">
          {question?.text}
        </h2>
      </motion.div>

      <div className="grid grid-cols-3 gap-3 w-full">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, '-', 0, 'CLR'].map((btn) => (
          <button
            key={btn}
            onClick={() => {
              if (btn === 'CLR') setUserInput('');
              else if (btn === '-') setUserInput((prev) => (prev === '' ? '-' : prev));
              else handleInput(userInput + btn);
            }}
            className={`
              p-4 border-4 border-black rounded-xl font-black text-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all active:translate-y-[2px] active:shadow-none
              ${btn === 'CLR' ? 'bg-brand-red text-white' : 'bg-white hover:bg-brand-yellow'}
            `}
          >
            {btn}
          </button>
        ))}
      </div>

      <div className="mt-6 font-black italic text-4xl h-14 flex items-center justify-center text-brand-blue tabular-nums">
        {userInput || '??'}
      </div>
    </div>
  );
}
