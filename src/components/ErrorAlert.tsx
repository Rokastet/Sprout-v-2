/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WifiOff, Lock, AlertTriangle, RefreshCw, X } from 'lucide-react';
import { CategorizedError } from '../utils/errorHelper';

interface ErrorAlertProps {
  error: CategorizedError;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Высокоэргономичный блок уведомлений об ошибках сетевого уровня и валидации.
 * Повышает доверие пользователя за счет понятного объяснения проблемы и предложения путей решения.
 */
export default function ErrorAlert({ error, onRetry, onDismiss, className = '' }: ErrorAlertProps) {
  const getIcon = () => {
    switch (error.type) {
      case 'network':
        return <WifiOff className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
      case 'auth':
        return <Lock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
      case 'validation':
        return <AlertTriangle className="w-5 h-5 text-rose-500 dark:text-rose-400" />;
      case 'server':
      case 'unknown':
      default:
        return <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
    }
  };

  const getThemeClass = () => {
    switch (error.type) {
      case 'network':
        return 'bg-amber-50/75 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-900/40 text-amber-900 dark:text-amber-200';
      case 'auth':
        return 'bg-indigo-50/75 dark:bg-indigo-950/20 border-indigo-200/60 dark:border-indigo-900/40 text-indigo-900 dark:text-indigo-200';
      case 'validation':
        return 'bg-rose-50/70 dark:bg-rose-950/15 border-rose-200/50 dark:border-rose-900/30 text-rose-905 dark:text-rose-200';
      default:
        return 'bg-rose-50/75 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40 text-rose-900 dark:text-rose-200';
    }
  };

  return (
    <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start gap-4 transition-all animate-shake ${getThemeClass()} ${className}`}>
      {/* Иконка статуса */}
      <div className="p-2 bg-white/70 dark:bg-slate-900/80 rounded-xl shadow-xs shrink-0 flex items-center justify-center">
        {getIcon()}
      </div>

      {/* Контентная зона */}
      <div className="flex-1 min-w-0 space-y-1">
        <h4 className="text-xs font-black tracking-wide uppercase opacity-90 leading-tight">
          {error.title}
        </h4>
        <p className="text-xs leading-relaxed opacity-80 font-medium">
          {error.message}
        </p>
      </div>

      {/* Управляющие элементы (кнопки действия) */}
      <div className="flex items-center gap-2 mt-2 sm:mt-0 shrink-0 ml-auto self-end sm:self-center">
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-3 py-1.5 bg-white/90 hover:bg-white dark:bg-slate-800/90 dark:hover:bg-slate-700 text-[11px] font-black rounded-xl shadow-xs active:translate-y-px transition flex items-center gap-1 cursor-pointer border border-slate-200/40 dark:border-slate-750"
          >
            <RefreshCw className="w-3 h-3 text-slate-505 dark:text-slate-300 animate-hover" />
            <span>Повторить</span>
          </button>
        )}
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1.5 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 text-current rounded-lg transition cursor-pointer"
            title="Скрыть предупреждение"
          >
            <X className="w-4 h-4 opacity-70 hover:opacity-100" />
          </button>
        )}
      </div>
    </div>
  );
}
