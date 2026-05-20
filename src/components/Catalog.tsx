/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { PlusCircle, Search, Target, BookOpen, Layers, Check, Sparkles, AlertCircle, Bell, Clock } from 'lucide-react';
import { Habit, HabitDifficulty } from '../types';
import ErrorAlert from './ErrorAlert';
import { processResponse, handleFetchError, CategorizedError } from '../utils/errorHelper';

interface CatalogProps {
  token: string;
  onHabitAdded: () => void;
}

interface CatalogItem {
  title: string;
  category: string;
  description: string;
  microstep_title: string;
  difficulty_level: HabitDifficulty;
}

/**
 * Эргономичный каталог шаблонов полезных навыков и конструктор кастомных习惯.
 * Сбалансирован под упреждение когнитивного истощения: шаблоны разбиты по сферам,
 * а конструктор привычек имеет интуитивные подсказки по Б.Дж. Фоггу.
 */
export default function Catalog({ token, onHabitAdded }: CatalogProps) {
  // Состояния для каталога шаблонов
  const [catalogTemplates, setCatalogTemplates] = useState<CatalogItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Все');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [addingTemplate, setAddingTemplate] = useState<string | null>(null);

  // Состояния для конструктора привычки
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Здоровье');
  const [description, setDescription] = useState('');
  const [microstep, setMicrostep] = useState('');
  const [difficulty, setDifficulty] = useState<HabitDifficulty>('micro');
  const [reminderTime, setReminderTime] = useState('');
  const [reminderFrequency, setReminderFrequency] = useState<'daily' | 'weekdays' | 'weekends' | 'weekly'>('daily');
  const [error, setError] = useState<CategorizedError | null>(null);
  const [customLoading, setCustomLoading] = useState(false);

  const categories = ['Все', 'Здоровье', 'Психология', 'Спорт', 'Учеба', 'Работа'];

  // Загружаем шаблоны привычек при старте страницы
  useEffect(() => {
    fetch('/api/catalog')
      .then(res => processResponse(res))
      .then(data => {
        if (data.catalog) {
          setCatalogTemplates(data.catalog);
        }
      })
      .catch(err => {
        const catErr = handleFetchError(err);
        console.error("Ошибка при чтении шаблонов каталога:", catErr);
        setError(catErr);
      });
  }, []);

  // Метод автоматического внедрения готового шаблона из каталога (без когнитивного усилия на выдумки)
  const handleAddTemplate = async (template: CatalogItem) => {
    setAddingTemplate(template.title);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch('/api/habits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: template.title,
          category: template.category,
          description: template.description,
          microstep_title: template.microstep_title,
          difficulty_level: template.difficulty_level
        })
      });

      const data = await processResponse(response);

      setSuccessMessage(`Шаблон "${template.title}" успешно импортирован. Переведен в щадящий режим микрошагов!`);
      onHabitAdded();
      
      // Скрытие уведомления через 4 сек
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(handleFetchError(err));
    } finally {
      setAddingTemplate(null);
    }
  };

  // Метод создания индивидуальной полезной привычки
  const handleCreateCustomHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !microstep.trim()) {
      setError({
        type: 'validation',
        title: 'Заполните поля',
        message: 'Пожалуйста, укажите название, описание и сформулируйте микрошаг.'
      });
      return;
    }

    setCustomLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch('/api/habits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title.trim(),
          category,
          description: description.trim(),
          microstep_title: microstep.trim(),
          difficulty_level: difficulty,
          reminder_time: reminderTime || undefined,
          reminder_frequency: reminderTime ? reminderFrequency : undefined
        })
      });

      const data = await processResponse(response);

      setSuccessMessage(`Привычка "${title.trim()}" успешно добавлена в меню ежедневного треккинга.`);
      onHabitAdded();
      
      // Очистка формы конструктора
      setTitle('');
      setDescription('');
      setMicrostep('');
      setDifficulty('micro');
      setReminderTime('');
      setReminderFrequency('daily');
      setIsCreatingCustom(false);

      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setError(handleFetchError(err));
    } finally {
      setCustomLoading(false);
    }
  };

  // Фильтрация элементов каталога по поисковому вводу и вкладкам категорий
  const filteredTemplates = catalogTemplates.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'Все' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Шапка раздела с эргономичным дизайном кнопок смены вида */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            Каталог полезных навыков
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
            Выберите научно обоснованные шаблоны привычек или создайте индивидуальный сценарий активности по модели дозирования нагрузки Б.Дж. Фогга.
          </p>
        </div>

        <button
          onClick={() => setIsCreatingCustom(!isCreatingCustom)}
          className={`px-5 py-3 rounded-2xl flex items-center gap-2 font-semibold text-sm transition-all shadow-md cursor-pointer ${
            isCreatingCustom
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/10'
          }`}
        >
          <PlusCircle className="w-4 h-4" />
          {isCreatingCustom ? 'Посмотреть шаблоны' : 'Создать свой навык'}
        </button>
      </div>

      {/* Место под оперативные алерты */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-950/50 rounded-2xl text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-3 animate-fade-in shadow-sm">
          <Check className="w-5 h-5 shrink-0 text-emerald-600" />
          <p className="leading-normal font-medium">{successMessage}</p>
        </div>
      )}

      {error && (
        <ErrorAlert 
          error={error} 
          onDismiss={() => setError(null)} 
        />
      )}

      {isCreatingCustom ? (
        /* ================= КОНСТРУКТОР КАСТОМНОГО НАВЫКА ================= */
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 max-w-3xl">
          <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-4">
            <Layers className="w-5 h-5 text-emerald-600" />
            Интерактивный конструктор привычки (Научный подход)
          </h3>

          <form onSubmit={handleCreateCustomHabit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 block uppercase tracking-wider">
                  Название привычки
                </label>
                <input
                  type="text"
                  placeholder="Например, Чтение книг по вечерам"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-sm"
                  maxLength={50}
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 block uppercase tracking-wider">
                  Категория
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-sm"
                >
                  {categories.slice(1).map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-500 block uppercase tracking-wider">
                Глобальная цель / Описание привычки
              </label>
              <textarea
                placeholder="Зачем вам делать это? Привяжите привычку к ценности: 'Чтобы иметь ясную голову', 'Для улучшения физического баланса'"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-sm resize-none"
                maxLength={200}
                required
              />
            </div>

            {/* Блок Фогга для формулирования щадящих микрошагов */}
            <div className="bg-emerald-50/40 dark:bg-emerald-950/20 rounded-2xl p-5 border border-emerald-100/30 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                <Sparkles className="w-4 h-4" />
                <span>Эргономический микрошаг (Методология Tiny Habits)</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal">
                Привычка ломается, когда когнитивная нагрузка высока. Сформулируйте действие, которое занимает <strong>менее 1 минуты</strong> и выполняется без сверхусилий. Например, вместо «Пробежка 30 минут» запишите: «Обуть беговые кроссовки на ноги».
              </p>
              <input
                type="text"
                placeholder="Например, Прочитать ровно 1 страницу книги"
                value={microstep}
                onChange={(e) => setMicrostep(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-sm font-medium"
                maxLength={80}
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-500 block uppercase tracking-wider">
                Стартовая сложность системы
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { value: 'micro', label: 'Микрошаг (<1 мин)', desc: 'Минимум трения' },
                  { value: 'easy', label: 'Легкий (3-5 мин)', desc: 'Развивающий' },
                  { value: 'medium', label: 'Средний (10 мин)', desc: 'Стабильный ритм' },
                  { value: 'normal', label: 'Целевой (15-20 мин)', desc: 'Классическая цель' }
                ].map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDifficulty(opt.value as HabitDifficulty)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      difficulty === opt.value
                        ? 'border-emerald-600 bg-emerald-50/20 dark:bg-emerald-950/20 dark:border-emerald-400'
                        : 'border-slate-200 dark:border-slate-800 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-800 dark:text-white capitalize">
                      {opt.label}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 dark:text-slate-500">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Блок настройки кастомных напоминаний */}
            <div className="p-5 bg-slate-50 dark:bg-slate-850/60 rounded-2xl border border-slate-100 dark:border-slate-800/50 space-y-4">
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-sm">
                <Bell className="w-4 h-4 text-purple-650" />
                <span>Настройка кастомных напоминаний (необязательно)</span>
              </div>
              <p className="text-xs text-slate-550 dark:text-slate-400 leading-normal">
                Задайте время и периодичность получения уведомлений, чтобы Sprout помогал поддерживать ритм и вовремя напоминал о микрошаге.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Время напоминания
                  </label>
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-705 text-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Периодичность
                  </label>
                  <select
                    value={reminderFrequency}
                    onChange={(e) => setReminderFrequency(e.target.value as any)}
                    disabled={!reminderTime}
                    className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-705 text-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50"
                  >
                    <option value="daily">Ежедневно</option>
                    <option value="weekdays">По будням</option>
                    <option value="weekends">По выходным</option>
                    <option value="weekly">Раз в неделю</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="submit"
                disabled={customLoading}
                className="px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-md cursor-pointer disabled:opacity-50"
              >
                {customLoading ? 'Запись...' : 'Сохранить привычку'}
              </button>
              <button
                type="button"
                onClick={() => setIsCreatingCustom(false)}
                className="px-6 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 font-semibold text-sm cursor-pointer"
              >
                Отмена
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* ================= КАТАЛОГ ГОТОВЫХ РЕШЕНИЙ ================= */
        <div className="space-y-6">
          {/* Панель фильтрации (поиск + ярлыки) */}
          <div className="flex flex-col md:flex-row md:items-center gap-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-4 rounded-2xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Поиск по каталогу шаблонов привычек..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 pl-11 pr-4 py-3 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white rounded-xl placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            {/* Горизонтальный скролл категорий */}
            <div className="flex flex-wrap items-center gap-2 overflow-x-auto select-none py-1">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/50 dark:border-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Сетка шаблонов */}
          {filteredTemplates.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTemplates.map(item => (
                <div
                  key={item.title}
                  className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                        {item.category}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                        Механика Б.Дж. Фогга
                      </span>
                    </div>

                    <h4 className="font-bold text-slate-800 dark:text-white leading-tight">
                      {item.title}
                    </h4>

                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3">
                      {item.description}
                    </p>

                    <div className="pt-2 border-t border-slate-100/40 dark:border-slate-800/50 space-y-1">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Эргономичный микрошаг:
                      </div>
                      <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 italic bg-slate-50 dark:bg-slate-850 p-2 rounded-lg">
                        «{item.microstep_title}»
                      </div>
                    </div>
                  </div>

                  <div className="pt-5 mt-auto">
                    <button
                      onClick={() => handleAddTemplate(item)}
                      disabled={addingTemplate !== null}
                      className="w-full py-2.5 px-4 rounded-xl border border-emerald-600/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {addingTemplate === item.title ? (
                        <span className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Target className="w-3.5 h-3.5" />
                          Внедрить микро-привычку
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 space-y-3">
              <Search className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                Шаблоны во вкладке "{selectedCategory}" с ключевым словом "{searchQuery}" не найдены.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Все');
                }}
                className="text-xs text-emerald-600 hover:underline font-bold"
              >
                Сбросить фильтры
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
