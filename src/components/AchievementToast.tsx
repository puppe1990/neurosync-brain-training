/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { IconMap } from '../icons';
import { AchievementDef } from '../lib/pbs';

export interface ToastAchievementItem {
  instanceId: string;
  achievement: AchievementDef;
}

interface AchievementToastProps {
  items: ToastAchievementItem[];
  onDismiss: (instanceId: string) => void;
}

function ToastTimer({
  instanceId,
  onDismiss,
}: {
  instanceId: string;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(instanceId);
    }, 4500);
    return () => clearTimeout(timer);
  }, [instanceId, onDismiss]);

  return (
    <motion.div
      initial={{ scaleX: 1 }}
      animate={{ scaleX: 0 }}
      transition={{ duration: 4.5, ease: 'linear' }}
      style={{ transformOrigin: 'left' }}
      className="h-1.5 bg-brand-blue w-full"
    />
  );
}

export default function AchievementToast({ items, onDismiss }: AchievementToastProps) {
  return (
    <div className="fixed top-4 left-4 right-4 sm:left-auto sm:right-6 z-50 pointer-events-none flex flex-col items-center sm:items-end gap-3">
      <AnimatePresence mode="popLayout">
        {items.slice(0, 3).map((item) => (
          <motion.div
            key={item.instanceId}
            layout
            initial={{ opacity: 0, y: -28, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto relative overflow-hidden bg-white border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] w-full max-w-sm"
          >
            <div className="p-4 flex items-start gap-3.5">
              <div className="w-11 h-11 bg-brand-gold border-4 border-black rounded-xl flex items-center justify-center shrink-0">
                <IconMap.Award size={22} className="text-black" />
              </div>

              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-orange block leading-none mb-1">
                  Conquista Desbloqueada
                </span>
                <h4 className="text-sm font-black uppercase text-gray-900 leading-tight truncate">
                  {item.achievement.title}
                </h4>
                <p className="text-xs font-bold text-gray-600 mt-0.5 leading-snug">
                  {item.achievement.description}
                </p>
              </div>

              <button
                onClick={() => onDismiss(item.instanceId)}
                aria-label="Fechar notificação de conquista"
                className="w-7 h-7 rounded-lg border-2 border-black bg-gray-100 hover:bg-brand-yellow flex items-center justify-center shrink-0 transition-colors"
              >
                <IconMap.X size={14} />
              </button>
            </div>

            <ToastTimer instanceId={item.instanceId} onDismiss={onDismiss} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
