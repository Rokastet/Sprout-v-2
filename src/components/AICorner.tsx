/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sparkles, Brain, HeartHandshake, Compass, AlertCircle, RefreshCw, BarChart, Plus, Check, Target, Flame } from 'lucide-react';
import { AIRecommendation } from '../types';
import ErrorAlert from './ErrorAlert';
import { processResponse, handleFetchError, CategorizedError } from '../utils/errorHelper';

interface AICornerProps {
  token: string;
  recommendations: AIRecommendation[];
  stats: {
    avgStress: number;
    avgMotivation: number;
    completedCount: number;
    frozenCount: number;
  };
  onTriggerAnalysis: () => void;
}

/**
 * Интеллектуальный ИИ-Советник Sprout (на базе Gemini API).
 * Осуществляет мониторинг деструктивных поведенческих тенденций (падение мотивации, утомление).
 * Ненавязчивая интеграция — активируется кнопкой или всплывает в тихом блоке,
 * не бомбардируя пользователя раздражающими пуш-уведомлениями.
 */
export default function AICorner({ token, recommendations, stats, onTriggerAnalysis }: AICornerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<CategorizedError | null>(null);

  // Состояния для декомпозитора целей
  const [goal, setGoal] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Учеба');
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [breakdownResult, setBreakdownResult] = useState<{
    habits: Array<{
      title: string;
      category: string;
      description: string;
      microstep_title: string;
      difficulty_level: string;
    }>;
    explanation: string;
  } | null>(null);
  const [breakdownError, setBreakdownError] = useState<CategorizedError | null>(null);
  const [addedHabits, setAddedHabits] = useState<Record<number, boolean>>({});
  const [addingAllLoading, setAddingAllLoading] = useState(false);

  const handleBreakdownGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim()) return;
    setBreakdownLoading(true);
    setBreakdownError(null);
    setAddedHabits({});
    try {
      const response = await fetch('/api/ai/breakdown-goal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ goal, category: selectedCategory })
      });
      const data = await processResponse(response);
      setBreakdownResult(data);
    } catch (err: any) {
      setBreakdownError(handleFetchError(err));
    } finally {
      setBreakdownLoading(false);
    }
  };

  const handleAddHabit = async (habitData: any, index: number) => {
    try {
      const response = await fetch('/api/habits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: habitData.title,
          category: habitData.category,
          description: habitData.description,
          microstep_title: habitData.microstep_title,
          difficulty_level: habitData.difficulty_level
        })
      });
      
      const data = await processResponse(response);

      setAddedHabits(prev => ({ ...prev, [index]: true }));
      onTriggerAnalysis(); // Обновляем данные на верхнем уровне
    } catch (err: any) {
      setBreakdownError(handleFetchError(err));
    }
  };

  const handleAddAllHabits = async () => {
    if (!breakdownResult) return;
    setAddingAllLoading(true);
    setBreakdownError(null);
    try {
      const remainingToAdd = breakdownResult.habits.map((habit, idx) => ({ habit, idx })).filter(({ idx }) => !addedHabits[idx]);
      
      for (const { habit, idx } of remainingToAdd) {
        const response = await fetch('/api/habits', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            title: habit.title,
            category: habit.category,
            description: habit.description,
            microstep_title: habit.microstep_title,
            difficulty_level: habit.difficulty_level
          })
        });
        
        if (response.ok) {
          setAddedHabits(prev => ({ ...prev, [idx]: true }));
        } else {
          await processResponse(response);
        }
      }
      onTriggerAnalysis(); // Обновляем данные на верхнем уровне
    } catch (err: any) {
      setBreakdownError(handleFetchError(err));
    } finally {
      setAddingAllLoading(false);
    }
  };

  // Последняя полученная рекомендация
  const latestRecommendation = recommendations[0];

  const handleDeepAIAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/ai/analyze-and-adapt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await processResponse(response);

      onTriggerAnalysis();
    } catch (err: any) {
      setError(handleFetchError(err));
      onTriggerAnalysis(); // Даже если API разряжен, оффлайн-адаптация в БД все равно сработает!
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Шапка раздела */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Brain className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            ИИ-куратор психологического здоровья
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Гибридный советник на базе ИИ-модели Gemini 3.5. Анализирует уровни стресса, корректирует объем микрошагов и спасает от чувства вины за пропуски.
          </p>
        </div>

        <button
          onClick={handleDeepAIAnalysis}
          disabled={loading}
          className="px-5 py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm shadow-md hover:shadow-purple-500/10 cursor-pointer disabled:opacity-50 flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Адаптивный подбор...' : 'Анализ Gemini и адаптация'}
        </button>
      </div>

      {error && (
        <ErrorAlert 
          error={error} 
          onDismiss={() => setError(null)} 
        />
      )}

      {/* Индикаторы текущей психологической нагрузки */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex justify-between items-center text-xs text-slate-400 font-bold uppercase tracking-wider">
            <span>Индекс стресса</span>
            <span className="text-rose-500">Показатель 1-5</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-800 dark:text-white">
              {stats.avgStress.toFixed(1)}
            </span>
            <span className="text-xs font-semibold text-slate-400">
              {stats.avgStress > 3.5 ? '🔥 Повышенная нагрузка' : stats.avgStress > 2.0 ? '⚡ Умеренный фон' : '🍃 Спокойное состояние'}
            </span>
          </div>
          {/* Мини прогресс-бар */}
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-850 rounded-full overflow-hidden">
            <div
              style={{ width: `${(stats.avgStress / 5) * 100}%` }}
              className={`h-full rounded-full ${
                stats.avgStress > 3.5 ? 'bg-rose-500' : stats.avgStress > 2.0 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex justify-between items-center text-xs text-slate-400 font-bold uppercase tracking-wider">
            <span>Батарея мотивации</span>
            <span className="text-indigo-500">Резерв сил 1-5</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-800 dark:text-white">
              {stats.avgMotivation.toFixed(1)}
            </span>
            <span className="text-xs font-semibold text-slate-400">
              {stats.avgMotivation < 2.5 ? '🪫 Истощение ресурсов' : stats.avgMotivation < 4.0 ? '🔋 Обычный ритм' : '⚡ Творческий подъем'}
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-850 rounded-full overflow-hidden">
            <div
              style={{ width: `${(stats.avgMotivation / 5) * 100}%` }}
              className={`h-full rounded-full ${
                stats.avgMotivation < 2.5 ? 'bg-rose-500' : stats.avgMotivation < 4.0 ? 'bg-indigo-400' : 'bg-emerald-500'
              }`}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex justify-between items-center text-xs text-slate-400 font-bold uppercase tracking-wider">
            <span>Умные настройки</span>
            <span className="text-purple-500">Автоматизация</span>
          </div>
          <div className="space-y-1 pt-1 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span>Снижение преград:</span>
              <span className="font-bold text-slate-800 dark:text-white">Включено</span>
            </div>
            <div className="flex justify-between">
              <span>Плавное понижение:</span>
              <span className="font-bold text-purple-600 dark:text-purple-400">При утомлении</span>
            </div>
          </div>
        </div>
      </div>

      {/* Карточка последнего ИИ-решения */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 md:p-8 shadow-sm hover:shadow-md hover:scale-[1.015] hover:border-purple-200 dark:hover:border-purple-950/40 transition-all duration-300 space-y-6 relative overflow-hidden group">
        {/* Фоновое свечение в стиле Gemini */}
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-44 h-44 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 dark:bg-purple-950/40 rounded-xl text-purple-600 dark:text-purple-400">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">
            Текущие рекомендации по адаптации
          </h3>
        </div>

        {latestRecommendation ? (
          <div className="space-y-5">
            <blockquote className="text-slate-700 dark:text-slate-200 text-sm md:text-base leading-relaxed p-5 bg-purple-50/30 dark:bg-purple-950/15 border-l-4 border-purple-500 rounded-r-2xl">
              "{latestRecommendation.recommendation_text}"
            </blockquote>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2.5 p-3.5 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-100 dark:border-slate-800">
                <Compass className="w-4 h-4 text-purple-500" />
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-black">Рекомендованный режим:</div>
                  <div className="text-slate-800 dark:text-white font-bold text-xs mt-0.5">
                    {latestRecommendation.suggested_action === 'suggest_microsteps' 
                      ? '🎯 Щадящий режим (Микрошаги)' 
                      : latestRecommendation.suggested_action === 'escalate' 
                      ? '🚀 Усложнение (Активный рост)' 
                      : '⚓ Текущий стабильный темп'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-3.5 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-100 dark:border-slate-800">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-black">Цитата дня от ИИ:</div>
                  <div className="text-slate-800 dark:text-white font-bold text-xs mt-0.5 italic line-clamp-2">
                    «{latestRecommendation.motivational_quote}»
                  </div>
                </div>
              </div>
            </div>

            <div className="text-center text-[10px] text-slate-400">
              Анализ обновлен: {new Date(latestRecommendation.date).toLocaleDateString('ru-RU')}
            </div>
          </div>
        ) : (
          <div className="text-center py-10 space-y-4">
            <Brain className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              ИИ-модели нужно накопить вашу стартовую активность (заполните анкеты при логировании хотя бы одной привычки). Либо нажмите кнопку запуска прямо сейчас, чтобы получить базовые советы!
            </p>
            <button
              onClick={handleDeepAIAnalysis}
              disabled={loading}
              className="text-xs text-purple-600 hover:text-purple-500 font-bold border border-purple-200 dark:border-purple-800 px-4 py-2.5 rounded-xl cursor-pointer hover:bg-purple-50 dark:hover:bg-purple-950/20"
            >
              Запустить пилотный ИИ-анализ
            </button>
          </div>
        )}
      </div>

      {/* ДЕКОМПОЗИЦИЯ ЦЕЛЕЙ С ПОМОЩЬЮ ИИ */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 relative overflow-hidden">
        {/* Фоновое сияние */}
        <div className="absolute top-0 left-0 -mt-10 -ml-10 w-40 h-40 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="flex gap-3 items-start sm:items-center">
            <div className="p-2.5 bg-purple-50 dark:bg-purple-950/40 rounded-2xl text-purple-600 dark:text-purple-400">
              <Target className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="text-md font-bold text-slate-800 dark:text-white">
                Декомпозитор целей Кайдзен (ИИ)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Задайте долгосрочную цель, а куратор расщепит её на набор сверхпростых микропривычек.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleBreakdownGoal} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
              Какая ваша долгосрочная масштабная цель?
            </label>
            <textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Например: Свободно заговорить на английском языке, подготовиться к марафону на 42 км, регулярно делать зарядку для спины или научиться кодить на Python..."
              rows={3}
              required
              className="w-full text-xs font-medium bg-slate-50/50 dark:bg-slate-950/40 text-slate-800 dark:text-white rounded-2xl border border-slate-200 dark:border-slate-800 p-4 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden transition placeholder-slate-400"
            />
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
              Категория развития
            </span>
            <div className="flex flex-wrap gap-2">
              {['Учеба', 'Спорт', 'Здоровье', 'Психология', 'Работа', 'Продуктивность', 'Другое'].map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-2 text-[10px] font-bold rounded-xl transition cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-purple-600 text-white dark:bg-purple-500 shadow-md shadow-purple-500/10'
                      : 'bg-slate-50 dark:bg-slate-850 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={breakdownLoading || !goal.trim()}
              className="px-5 py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs shadow-md hover:shadow-purple-500/10 cursor-pointer disabled:opacity-40 flex items-center gap-2 transition"
            >
              {breakdownLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Декомпозиция Кайдзен...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Разбить с помощью Gemini ИИ</span>
                </>
              )}
            </button>
          </div>
        </form>

        {breakdownError && (
          <ErrorAlert 
            error={breakdownError} 
            onDismiss={() => setBreakdownError(null)} 
          />
        )}

        {breakdownResult && (
          <div className="space-y-6 pt-4 border-t border-slate-100 dark:border-slate-800/80 animate-fade-in">
            <div className="bg-purple-50/40 dark:bg-purple-950/15 border-l-4 border-purple-500 rounded-r-2xl p-4 space-y-2">
              <h4 className="text-xs font-black text-purple-700 dark:text-purple-400 uppercase tracking-widest flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5" /> Напутствие куратора Sprout
              </h4>
              <p className="text-slate-700 dark:text-slate-300 text-[11px] font-medium leading-relaxed font-sans">
                {breakdownResult.explanation}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center pb-1">
                <h4 className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  Предложенные микропривычки ({breakdownResult.habits.length})
                </h4>
                {breakdownResult.habits.some((_, i) => !addedHabits[i]) && (
                  <button
                    onClick={handleAddAllHabits}
                    disabled={addingAllLoading}
                    className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 hover:text-purple-500 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    {addingAllLoading ? <RefreshCw className="w-2.5 h-2.5 animate-spin" /> : <Plus className="w-2.5 h-2.5" />}
                    Добавить все в трекер
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {breakdownResult.habits.map((h, idx) => {
                  const isAdded = addedHabits[idx];
                  return (
                    <div 
                      key={idx} 
                      className={`p-4 rounded-2xl border transition-all duration-300 flex flex-col justify-between space-y-3 ${
                        isAdded 
                          ? 'bg-emerald-50/20 dark:bg-emerald-950/5 border-emerald-100/60 dark:border-emerald-950/30' 
                          : 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800/60 hover:border-slate-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-start gap-2">
                          <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wide ${
                            isAdded
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400'
                              : 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-400'
                          }`}>
                            {h.category}
                          </span>
                          <span className="text-[8px] font-black uppercase text-slate-400">
                            {h.difficulty_level === 'micro' ? '⚡ Микро' : '⭐ Легкий'}
                          </span>
                        </div>
                        <div>
                          <h5 className="text-xs font-bold text-slate-800 dark:text-white leading-snug">
                            {h.title}
                          </h5>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {h.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-100/40 dark:border-slate-800/40">
                          <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wider mb-0.5">Элементарный шаг:</span>
                          <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 leading-normal italic">
                            <Flame className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>{h.microstep_title}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddHabit(h, idx)}
                        disabled={isAdded}
                        className={`w-full py-2.5 rounded-xl text-[10px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          isAdded 
                            ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-semibold border border-emerald-200/40 cursor-default'
                            : 'bg-slate-800 hover:bg-slate-750 text-white dark:bg-slate-800 dark:hover:bg-slate-700 font-semibold'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Добавлено в трекер</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3 text-white" />
                            <span>Добавить привычку</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* История психологических рекомендаций */}
      {recommendations.length > 1 && (
        <div className="space-y-4">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
            <BarChart className="w-3.5 h-3.5" />
            Архив психологической адаптации
          </h4>

          <div className="max-h-60 overflow-y-auto space-y-3 pr-2 scrollbar-thin">
            {recommendations.slice(1).map((rec, idx) => (
              <div
                key={rec.id || idx}
                className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200/60 dark:hover:border-slate-700/60 text-xs flex gap-3 justify-between items-start hover:scale-[1.01] hover:shadow-xs transition-all duration-300"
              >
                <div className="space-y-1">
                  <div className="text-[9px] font-bold text-slate-400">
                    {new Date(rec.date).toLocaleDateString('ru-RU')}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                    {rec.recommendation_text}
                  </p>
                  <em className="text-slate-400 dark:text-slate-500 italic">
                    «{rec.motivational_quote}»
                  </em>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                  rec.suggested_action === 'suggest_microsteps' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
                }`}>
                  {rec.suggested_action === 'suggest_microsteps' ? 'Сброс сил' : 'Стабилен'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
