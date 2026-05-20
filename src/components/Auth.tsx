/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sprout, ShieldAlert, Sparkles, UserPlus, LogIn, ArrowRight } from 'lucide-react';
import ErrorAlert from './ErrorAlert';
import { processResponse, handleFetchError, CategorizedError } from '../utils/errorHelper';

interface AuthProps {
  onSuccess: (token: string, user: any) => void;
}

/**
 * Эргономичный интерфейс входа и регистрации Sprout.
 * Разработан в минималистичном стиле для минимизации первичной когнитивной нагрузки.
 * Использует мягкие переходы для переключения состояний входа/регистрации.
 */
export default function Auth({ onSuccess }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<CategorizedError | null>(null);
  const [loading, setLoading] = useState(false);

  // Обработка отправки формы (авторизация/регистрация)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError({
        type: 'validation',
        title: 'Заполните поля',
        message: 'Пожалуйста, заполните все поля ввода.'
      });
      return;
    }

    setLoading(true);
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await processResponse(response);

      // Сохраняем токен в localStorage для обхода SameSite ограничений iframe
      localStorage.setItem('sprout_token', data.token);
      onSuccess(data.token, data.user);
    } catch (err: any) {
      setError(handleFetchError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-radial from-emerald-50 to-emerald-100 dark:from-slate-900 dark:to-slate-950 transition-colors duration-500">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-emerald-100/40 dark:border-slate-800/80 p-8 md:p-10 space-y-8 relative overflow-hidden transition-all">
        {/* Декоративное мягкое свечение заднего фона - эргономика и эстетика */}
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-32 h-32 bg-emerald-200/20 dark:bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-8 -ml-8 w-32 h-32 bg-teal-200/20 dark:bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="text-center space-y-3 relative z-10">
          <div className="inline-flex items-center justify-center p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl text-emerald-600 dark:text-emerald-400 mb-2 transform hover:scale-105 transition duration-300">
            <Sprout className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-white">
            Sprout
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
            Интеллектуальный архитектор привычек и психологический щит от выгорания
          </p>
        </div>

        {error && (
          <ErrorAlert 
            error={error} 
            onDismiss={() => setError(null)} 
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
              Имя пользователя
            </label>
            <input
              type="text"
              placeholder="Введите псевдоним"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all text-sm font-medium"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
              Пароль
            </label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all text-sm font-medium"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg hover:shadow-emerald-500/20 active:translate-y-px transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                {isLogin ? 'Войти в систему' : 'Зарегистрироваться'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="text-center relative z-10 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError(null);
            }}
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold focus:outline-none"
          >
            {isLogin ? (
              <span className="flex items-center justify-center gap-1">
                <UserPlus className="w-3.5 h-3.5" /> Впервые у нас? Создать аккаунт в Sprout
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1">
                <LogIn className="w-3.5 h-3.5" /> Уже есть аккаунт? Авторизоваться
              </span>
            )}
          </button>
        </div>

        {/* Теоретический сноска снизу - научная обоснованность и психологическая экология */}
        <div className="text-[10px] text-center text-slate-400 dark:text-slate-500 italic pt-1 leading-normal max-w-xs mx-auto">
          Опирается на теории поведенческой модификации Б.Дж. Фогга и Джеймса Клира. Данные хранятся изолированно и безопасно.
        </div>
      </div>
    </div>
  );
}
