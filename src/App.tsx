/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Sprout, LogOut, Sun, Moon, Sparkles, Brain, Trophy, BookOpen, 
  Activity, Settings, Award, Layers, HelpCircle, Shield, CheckCircle 
} from 'lucide-react';
import { User, Habit, Achievement, AIRecommendation, DailyLog } from './types';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Catalog from './components/Catalog';
import Achievements from './components/Achievements';
import AICorner from './components/AICorner';
import ErrorAlert from './components/ErrorAlert';
import { processResponse, handleFetchError, CategorizedError } from './utils/errorHelper';

/**
 * Корневой модуль Sprout.
 * Управляет сессиями авторизованных пользователей, динамическим переключением
 * цветовых схем (эргономические темы под разные уровни зрительной усталости),
 * а также координирует передачу данных между подкомпонентами.
 */
export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('sprout_token'));
  const [user, setUser] = useState<User | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Текущая навигационная вкладка
  const [activeTab, setActiveTab] = useState<'tracker' | 'catalog' | 'achievements' | 'ai'>('tracker');
  
  // Кэш мотивирующей цитаты для главного экрана
  const [motivationalQuote, setMotivationalQuote] = useState('Маленькие шаги ведут к большим изменениям.');

  // Ошибки синхронизации API (сеть, сервер и т.д.)
  const [syncError, setSyncError] = useState<CategorizedError | null>(null);

  // Загрузка сессии пользователя и основных модулей данных
  const loadUserData = async (currentToken: string) => {
    setLoading(true);
    try {
      setSyncError(null);

      // 1. Профиль
      const meRes = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      const meData = await processResponse(meRes);
      setUser(meData.user);

      // 2. Навыки / Привычки
      const habitsRes = await fetch('/api/habits', {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      const habitsData = await processResponse(habitsRes);
      setHabits(habitsData.habits || []);

      // 3. Достижения
      const achRes = await fetch('/api/achievements', {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      const achData = await processResponse(achRes);
      setAchievements(achData.achievements || []);

      // 4. Рекомендации ИИ
      const recRes = await fetch('/api/ai/recommendations', {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      const recData = await processResponse(recRes);
      const recList: AIRecommendation[] = recData.recommendations || [];
      setRecommendations(recList);

      // 5. Ежедневные логи для ИИ-оценок стресса и мотивации
      const logsRes = await fetch('/api/logs', {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      const logsData = await processResponse(logsRes);
      setLogs(logsData.logs || []);

      // Извлекаем актуальную ИИ цитату дня, если она уже записана в логах
      if (recList.length > 0 && recList[0].motivational_quote) {
        setMotivationalQuote(recList[0].motivational_quote);
      }
    } catch (err) {
      const categorized = handleFetchError(err);
      console.error("Ошибка синхронизации сессии Sprout:", categorized);
      
      if (categorized.type === 'auth') {
        // Сброс только при ошибке авторизации
        setToken(null);
        setUser(null);
        localStorage.removeItem('sprout_token');
      } else {
        // При сетевой ошибке или ошибке сервера - сохраняем токен, но вешаем красивое предупреждение
        setSyncError(categorized);
      }
    } finally {
      setLoading(false);
    }
  };

  // Первоначальный контроль токена при монтировании
  useEffect(() => {
    if (token) {
      loadUserData(token);
    }
  }, [token]);

  // Триггер входа нового пользователя
  const handleAuthSuccess = (newToken: string, loggedUser: User) => {
    setToken(newToken);
    setUser(loggedUser);
    setSyncError(null);
    setActiveTab('tracker');
  };

  // Выход из системы
  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setHabits([]);
    setAchievements([]);
    setRecommendations([]);
    setLogs([]);
    setSyncError(null);
    localStorage.removeItem('sprout_token');
  };

  // Переключение тем оформления с немедленным занесением в БД ( persistent-эргономика)
  const handleChangeTheme = async (newTheme: 'light' | 'dark' | 'emerald' | 'ocean' | 'peach' | 'custom', customColor?: string) => {
    if (!token || !user) return;
    
    const newCustomColor = customColor || user.custom_color || 'purple';

    // Сначала локальное супер-быстрое обновление
    setUser(prev => prev ? { 
      ...prev, 
      theme: newTheme,
      custom_color: newCustomColor as any
    } : null);

    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ 
          theme: newTheme,
          custom_color: newCustomColor
        })
      });
      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
      }
    } catch (e) {
      console.error("Не удалось сохранить тему на сервере:", e);
    }
  };

  // Вычисление обобщенной психологической статистики для ИИ-советника
  const compilePsychologicalStats = () => {
    const list = habits;
    const validLogs = logs.filter(l => typeof l.user_stress_level === 'number' && typeof l.user_motivation === 'number');
    
    let avgStress = 1.5;
    let avgMotivation = 4.2;
    
    if (validLogs.length > 0) {
      const recentLogs = validLogs.slice(-10);
      const sumStress = recentLogs.reduce((sum, l) => sum + l.user_stress_level, 0);
      const sumMotivation = recentLogs.reduce((sum, l) => sum + l.user_motivation, 0);
      avgStress = sumStress / recentLogs.length;
      avgMotivation = sumMotivation / recentLogs.length;
    }

    const stats = {
      avgStress,
      avgMotivation,
      completedCount: list.filter(h => h.status === 'completed_today').length,
      frozenCount: list.filter(h => h.status === 'frozen_today').length
    };
    return stats;
  };

  // Расцветка глобальных контейнеров в зависимости от выбранного психологического пресета цвета
  const getThemeClass = (): {
    wrapper: string;
    card: string;
    text: string;
    accent: string;
    navActive: string;
  } => {
    if (!user) {
      return {
        wrapper: 'bg-slate-50 text-slate-850',
        card: 'bg-white',
        text: 'text-slate-800',
        accent: 'text-emerald-600',
        navActive: 'bg-emerald-600 text-white'
      };
    }

    switch (user.theme) {
      case 'custom': {
        const color = user.custom_color || 'purple';
        const colorClassMap: Record<string, { accent: string; navActive: string }> = {
          purple: { accent: 'text-purple-600 dark:text-purple-400', navActive: 'bg-purple-600 dark:bg-purple-500 text-white' },
          emerald: { accent: 'text-emerald-650 dark:text-emerald-400', navActive: 'bg-emerald-600 dark:bg-emerald-500 text-white' },
          blue: { accent: 'text-blue-600 dark:text-blue-400', navActive: 'bg-blue-600 dark:bg-blue-500 text-white' },
          rose: { accent: 'text-rose-600 dark:text-rose-400', navActive: 'bg-rose-600 dark:bg-rose-500 text-white' },
          amber: { accent: 'text-amber-600 dark:text-amber-400', navActive: 'bg-amber-600 dark:bg-amber-500 text-white' },
          teal: { accent: 'text-teal-600 dark:text-teal-400', navActive: 'bg-teal-600 dark:bg-teal-500 text-white' },
          red: { accent: 'text-red-700 dark:text-red-400', navActive: 'bg-red-700 dark:bg-red-500 text-white' }
        };
        const mapped = colorClassMap[color] || colorClassMap.purple;
        return {
          wrapper: 'bg-slate-50 text-slate-800 transition-colors duration-500',
          card: 'bg-white border-slate-100',
          text: 'text-slate-800',
          accent: mapped.accent,
          navActive: mapped.navActive
        };
      }
      case 'dark':
        return {
          wrapper: 'bg-slate-950 text-slate-100 dark',
          card: 'bg-slate-900 border-slate-800/80',
          text: 'text-slate-100',
          accent: 'text-purple-400',
          navActive: 'bg-purple-600 text-white'
        };
      case 'emerald':
        // Природные успокаивающие тона шалфея, пониженный визуальный шум
        return {
          wrapper: 'bg-emerald-50/20 text-emerald-950',
          card: 'bg-white border-emerald-100/60',
          text: 'text-slate-800',
          accent: 'text-emerald-700',
          navActive: 'bg-emerald-700 text-white'
        };
      case 'ocean':
        // Расслабляющая морская гладь
        return {
          wrapper: 'bg-blue-50/25 text-blue-950',
          card: 'bg-white border-blue-100',
          text: 'text-slate-800',
          accent: 'text-blue-700',
          navActive: 'bg-blue-700 text-white'
        };
      case 'peach':
        // Теплые золотистые и персиковые оттенки для снижения нагрузки синего света вечером
        return {
          wrapper: 'bg-amber-50/30 text-amber-950',
          card: 'bg-amber-50/10 border-orange-100',
          text: 'text-amber-950',
          accent: 'text-amber-800',
          navActive: 'bg-amber-800 text-white'
        };
      case 'light':
      default:
        return {
          wrapper: 'bg-slate-50 text-slate-800',
          card: 'bg-white border-slate-100',
          text: 'text-slate-800',
          accent: 'text-slate-700',
          navActive: 'bg-slate-800 text-white'
        };
    }
  };

  // Загрузочный экран для плавного входа
  if (token && !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 space-y-4">
        <div className="inline-flex p-4 bg-emerald-50 rounded-2xl text-emerald-600 animate-pulse">
          <Sprout className="w-12 h-12" />
        </div>
        <div className="text-sm font-bold text-slate-500 animate-pulse">
          Инициализация Sprout... Настройка нейронных связей
        </div>
      </div>
    );
  }

  // Если сессия отсутствует, рендерим форму входа
  if (!user || !token) {
    return <Auth onSuccess={handleAuthSuccess} />;
  }

  const activeTheme = getThemeClass();

  return (
    <div className={`min-h-screen pb-12 transition-colors duration-500 font-sans ${activeTheme.wrapper}`}>
      
      {/* 1. ГЛАВНОЕ НАВИГАЦИОННОЕ МЕНЮ (Эргономичный хедер) */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-100 dark:border-slate-800/80 py-4 px-6 md:px-10 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 dark:bg-emerald-950/50 rounded-xl text-emerald-700 dark:text-emerald-400">
            <Sprout className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800 dark:text-white leading-none flex items-center gap-1.5">
              Sprout
            </h1>
            <span 
              onClick={() => setActiveTab('ai')}
              className="text-[10px] text-slate-400 dark:text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 font-bold uppercase tracking-wider cursor-pointer transition-colors flex items-center gap-1"
              title="Открыть ИИ-анализ и декомпозитор"
            >
              Эргономичный ИИ-помощник
              <span className="w-1 h-1 rounded-full bg-purple-500 animate-pulse" />
            </span>
          </div>
        </div>

        {/* ПЕРЕКЛЮЧАТЕЛЬ ЦВЕТОВЫХ СХЕМ (Реализация ТЗ: кнопка на гл. экране, разные цветовые схемы) */}
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 p-1 rounded-2xl border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 px-2 uppercase">Тема:</span>
            {[
              { id: 'light', name: 'Светлая' },
              { id: 'dark', name: 'Тёмная' },
              { id: 'emerald', name: 'Шалфей' },
              { id: 'ocean', name: 'Лазурь' },
              { id: 'peach', name: 'Персик' },
              { id: 'custom', name: 'Своя 🎨' }
            ].map(thm => {
              const isActive = user.theme === thm.id;
              const activeBtnClass = thm.id === 'custom'
                ? activeTheme.navActive
                : thm.id === 'dark'
                ? 'bg-slate-800 text-white'
                : thm.id === 'emerald'
                ? 'bg-emerald-600 text-white'
                : thm.id === 'ocean'
                ? 'bg-blue-600 text-white'
                : thm.id === 'peach'
                ? 'bg-orange-600 text-white'
                : 'bg-emerald-600 text-white';

              return (
                <button
                  key={thm.id}
                  onClick={() => handleChangeTheme(thm.id as any)}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded-xl transition cursor-pointer ${
                    isActive
                      ? activeBtnClass
                      : 'text-slate-500 hover:text-slate-705 dark:hover:text-slate-300'
                  }`}
                >
                  {thm.name}
                </button>
              );
            })}

            {user.theme === 'custom' && (
              <div className="flex items-center gap-1.5 pl-2 pr-1 border-l border-slate-200 dark:border-slate-700 animate-[fade-in_0.2s_ease-out]">
                {[
                  { id: 'purple', bg: 'bg-purple-500', name: 'Фиолетовый' },
                  { id: 'emerald', bg: 'bg-emerald-500', name: 'Изумрудный' },
                  { id: 'blue', bg: 'bg-blue-500', name: 'Синий' },
                  { id: 'rose', bg: 'bg-rose-500', name: 'Розовый' },
                  { id: 'amber', bg: 'bg-amber-500', name: 'Янтарный' },
                  { id: 'teal', bg: 'bg-teal-500', name: 'Бирюзовый' },
                  { id: 'red', bg: 'bg-red-500', name: 'Алый' }
                ].map(color => (
                  <button
                    key={color.id}
                    onClick={() => handleChangeTheme('custom', color.id)}
                    title={color.name}
                    className={`w-3.5 h-3.5 rounded-full ${color.bg} cursor-pointer hover:scale-110 active:scale-95 transition relative flex items-center justify-center`}
                  >
                    {(user.custom_color || 'purple') === color.id && (
                      <span className="absolute w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Быстрая кнопка ночь/день для меньших экранов */}
          <div className="flex lg:hidden bg-slate-50 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => handleChangeTheme(user.theme === 'dark' ? 'light' : 'dark')}
              className="p-1 px-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer flex items-center gap-1"
            >
              {user.theme === 'dark' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800" />

          {/* Медаль уровня */}
          <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/20 px-3  py-1.5 rounded-xl border border-amber-100/30">
            <Award className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span className="text-xs font-black text-amber-700 dark:text-amber-400">
              {user.level} УРВ
            </span>
          </div>

          <button
            onClick={handleLogout}
            title="Выйти из системы"
            className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {syncError && (
        <div className="max-w-7xl mx-auto px-4 md:px-10 pt-6 animate-fade-in">
          <ErrorAlert 
            error={syncError} 
            onRetry={() => token && loadUserData(token)}
            onDismiss={() => setSyncError(null)}
          />
        </div>
      )}

      {/* 2. ОСНОВНОЙ КОНТЕНТНЫЙ БЛОК (В СЕТКЕ) */}
      <main className="max-w-7xl mx-auto px-4 md:px-10 pt-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Боковая эргономичная панель навигации (без лишнего визуального шума) */}
        <aside className="lg:col-span-1 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 p-5 rounded-3xl shadow-sm space-y-4">
            
            {/* Карточка пользователя с балансом игровых элементов */}
            <div className="space-y-1 pb-4 border-b border-slate-100 dark:border-slate-800/80">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Авторизован как:</div>
              <div className="text-md font-black text-slate-800 dark:text-white truncate">@{user.username}</div>
              <div className="text-[10px] text-slate-500 font-semibold flex items-center gap-1 mt-0.5">
                <Shield className="w-3 h-3 text-emerald-600" /> Личный кабинет защищен
              </div>
            </div>

            <div className="space-y-1.5 select-none">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-2">Пространства</span>
              
              {[
                { id: 'tracker', label: 'Дневной трекер', icon: Activity },
                { id: 'catalog', label: 'Каталог навыков', icon: BookOpen },
                { id: 'achievements', label: 'Сундук наград', icon: Trophy },
                { id: 'ai', label: 'ИИ-Куратор', icon: Brain, badge: recommendations.length > 0 }
              ].map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id as any)}
                    className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs flex items-center justify-between transition cursor-pointer ${
                      isActive 
                        ? activeTheme.navActive 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-850/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="w-2 h-2 rounded-full bg-purple-500 ring-2 ring-white animate-pulse" />
                    )}
                  </button>
                );
              })}
            </div>
            
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2">Жетоны заморозки серии:</div>
              <div className="flex items-center gap-2 px-2">
                <span className="text-xs font-black text-blue-600 bg-blue-50 dark:bg-blue-950/20 px-2 py-1 rounded-lg">
                  🐧 {user.streak_freeze_count} доступно
                </span>
              </div>
            </div>
          </div>

          {/* Быстрые эргономичные переключатели тем для мобильной верстки */}
          <div className="lg:hidden bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800/80 text-xs font-bold space-y-3">
            <span className="text-[10px] uppercase text-slate-400 block pb-1">Быстрый подбор темы:</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'light', name: 'Светлая' },
                { id: 'dark', name: 'Тёмная' },
                { id: 'emerald', name: 'Шалфей' },
                { id: 'ocean', name: 'Лазурь' },
                { id: 'peach', name: 'Персик' },
                { id: 'custom', name: 'Своя 🎨' }
              ].map(t => {
                const isActive = user.theme === t.id;
                const activeBtnClass = t.id === 'custom'
                  ? activeTheme.navActive
                  : t.id === 'dark'
                  ? 'bg-slate-850 text-white'
                  : t.id === 'emerald'
                  ? 'bg-emerald-600 text-white'
                  : t.id === 'ocean'
                  ? 'bg-blue-600 text-white'
                  : t.id === 'peach'
                  ? 'bg-orange-600 text-white'
                  : 'bg-emerald-600 text-white';

                return (
                  <button
                    key={t.id}
                    onClick={() => handleChangeTheme(t.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-bold border border-slate-100 dark:border-slate-800 cursor-pointer ${
                      isActive ? activeBtnClass : 'bg-slate-50 dark:bg-slate-850 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>

            {user.theme === 'custom' && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 animate-[fade-in_0.2s_ease-out]">
                <span className="text-[9px] uppercase text-slate-400 block pb-0.5">Выберите цвет акцента:</span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'purple', bg: 'bg-purple-500', name: 'Фиолетовый' },
                    { id: 'emerald', bg: 'bg-emerald-500', name: 'Изумрудный' },
                    { id: 'blue', bg: 'bg-blue-500', name: 'Синий' },
                    { id: 'rose', bg: 'bg-rose-500', name: 'Розовый' },
                    { id: 'amber', bg: 'bg-amber-500', name: 'Янтарный' },
                    { id: 'teal', bg: 'bg-teal-500', name: 'Бирюзовый' },
                    { id: 'red', bg: 'bg-red-500', name: 'Алый' }
                  ].map(color => (
                    <button
                      key={color.id}
                      onClick={() => handleChangeTheme('custom', color.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold text-white ${color.bg} cursor-pointer hover:scale-105 active:scale-95 transition flex items-center gap-1.5`}
                    >
                      {color.name}
                      {(user.custom_color || 'purple') === color.id && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* 3. ЗОНА ДИНАМИЧЕСКОЙ СМЕНЫ ЭКРАНОВ */}
        <section className="lg:col-span-3">
          {activeTab === 'tracker' && (
            <Dashboard 
              token={token} 
              user={user} 
              habits={habits} 
              onRefresh={() => loadUserData(token)}
              motivationalQuote={motivationalQuote}
            />
          )}

          {activeTab === 'catalog' && (
            <Catalog 
              token={token} 
              onHabitAdded={() => loadUserData(token)} 
            />
          )}

          {activeTab === 'achievements' && (
            <Achievements 
              user={user} 
              achievements={achievements} 
            />
          )}

          {activeTab === 'ai' && (
            <AICorner 
              token={token} 
              recommendations={recommendations} 
              stats={compilePsychologicalStats()}
              onTriggerAnalysis={() => loadUserData(token)}
            />
          )}
        </section>
      </main>
    </div>
  );
}
