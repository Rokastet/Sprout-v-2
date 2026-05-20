/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Flame, Edit, Trash2, CheckCircle, RotateCcw, Sparkles, Smile, Info, 
  Calendar, Check, ChevronDown, Activity, ShieldAlert, Heart, RefreshCw, AlertCircle, BarChart2, Clock, Bell
} from 'lucide-react';
import ErrorAlert from './ErrorAlert';
import { processResponse, handleFetchError, CategorizedError } from '../utils/errorHelper';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend 
} from 'recharts';
import { Habit, User, HabitDifficulty, DailyLog } from '../types';

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  theme?: string;
}

const CustomChartTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const activeHabits: string[] = data.activeHabitNames || [];
    const completedHabits: string[] = data.completedHabitNames || [];

    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xl max-w-xs space-y-3">
        <div className="text-xs font-black text-slate-850 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-1.5">
          {label}
        </div>
        
        <div className="space-y-2.5">
          {/* Активные серии */}
          <div>
            <div className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-500" />
              <span>Активные серии ({activeHabits.length})</span>
            </div>
            {activeHabits.length > 0 ? (
              <ul className="text-[10px] max-h-24 overflow-y-auto list-disc list-inside text-slate-600 dark:text-slate-350 space-y-0.5">
                {activeHabits.map((name, idx) => (
                  <li key={idx} className="truncate" title={name}>{name}</li>
                ))}
              </ul>
            ) : (
              <div className="text-[9px] text-slate-400 italic">Нет активных серий</div>
            )}
          </div>

          {/* Выполненные привычки */}
          <div>
            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Выполненные ({completedHabits.length})</span>
            </div>
            {completedHabits.length > 0 ? (
              <ul className="text-[10px] max-h-24 overflow-y-auto list-disc list-inside text-slate-600 dark:text-slate-350 space-y-0.5">
                {completedHabits.map((name, idx) => (
                  <li key={idx} className="truncate" title={name}>{name}</li>
                ))}
              </ul>
            ) : (
              <div className="text-[9px] text-slate-400 italic">Не выполнено привычек</div>
            )}
          </div>
        </div>
      </div>
    );
  }
  return null;
};

interface DashboardProps {
  token: string;
  user: User;
  habits: Habit[];
  onRefresh: () => void;
  motivationalQuote: string;
}

/**
 * Главная панель треккинга привычек и психологической адаптации Sprout.
 * Реализует:
 * – Мотивирующую фразу в топе (критерий ТЗ).
 * – Список карточек навыков с обновлением, удалением и заморозкой серий (критерий ТЗ).
 * – Психометрические опросники (Стресс/Мотивация) на карточках для сбора ИИ-статистики.
 * – Однозначные формулировки статусов (Текущий статус, Завершено, Заморожено).
 * – Соответствие контрастности (4.5:1 для основного текста на любом фоне).
 */
export default function Dashboard({ token, user, habits, onRefresh, motivationalQuote }: DashboardProps) {
  // Выбранная привычка для логирования активности (вызывает модальное окно опросника стресса)
  const [activeLogHabit, setActiveLogHabit] = useState<Habit | null>(null);
  const [stressLevel, setStressLevel] = useState(2);
  const [motivationLevel, setMotivationLevel] = useState(4);
  const [logLoading, setLogLoading] = useState(false);

  // Состояние празднования при выполнении привычки
  const [celebration, setCelebration] = useState<{
    habitTitle: string;
    xpGained: number;
    levelUp: boolean;
    newLevel: number;
    streakDays: number;
  } | null>(null);

  // Журнал ежедневной активности для графика и ИИ-статистики
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [logsFetching, setLogsFetching] = useState(false);
  const [chartRange, setChartRange] = useState<'7' | '30'>('30');

  // Сбор всех логов пользователя
  const fetchLogs = async () => {
    setLogsFetching(true);
    try {
      const response = await fetch('/api/logs', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await processResponse(response);
      setLogs(data.logs || []);
    } catch (err) {
      const catErr = handleFetchError(err);
      console.error("Не удалось загрузить логи активности:", catErr);
      setPanelError(catErr);
    } finally {
      setLogsFetching(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [token, habits]);

  // Цветовое оформление для Recharts графиков по выбранной теме
  const activeChartTheme = useMemo(() => {
    const defaultTheme = {
      strokeActive: "#a855f7",   // Фиолетовый
      strokeCompleted: "#10b981", // Изумрудный
      fillActive: "rgba(168, 85, 247, 0.08)",
      fillCompleted: "rgba(16, 185, 129, 0.08)",
      grid: "rgba(148, 163, 184, 0.15)",
      text: "#64748b"
    };

    switch (user.theme) {
      case 'custom': {
        const customColorsHexMap: Record<string, { strokeActive: string; strokeCompleted: string; fillActive: string; fillCompleted: string }> = {
          purple: { strokeActive: "#c084fc", strokeCompleted: "#a855f7", fillActive: "rgba(168, 85, 247, 0.08)", fillCompleted: "rgba(168, 85, 247, 0.12)" },
          emerald: { strokeActive: "#34d399", strokeCompleted: "#059669", fillActive: "rgba(5, 150, 105, 0.08)", fillCompleted: "rgba(5, 150, 105, 0.12)" },
          blue: { strokeActive: "#60a5fa", strokeCompleted: "#2563eb", fillActive: "rgba(37, 99, 235, 0.08)", fillCompleted: "rgba(37, 99, 235, 0.12)" },
          rose: { strokeActive: "#f43f5e", strokeCompleted: "#e11d48", fillActive: "rgba(225, 29, 72, 0.08)", fillCompleted: "rgba(225, 29, 72, 0.12)" },
          amber: { strokeActive: "#fbbf24", strokeCompleted: "#d97706", fillActive: "rgba(217, 119, 6, 0.08)", fillCompleted: "rgba(217, 119, 6, 0.12)" },
          teal: { strokeActive: "#2dd4bf", strokeCompleted: "#0d9488", fillActive: "rgba(13, 148, 136, 0.08)", fillCompleted: "rgba(13, 148, 136, 0.12)" },
          red: { strokeActive: "#f87171", strokeCompleted: "#dc2626", fillActive: "rgba(220, 38, 38, 0.08)", fillCompleted: "rgba(220, 38, 38, 0.12)" },
        };
        const selectedColor = user.custom_color || 'purple';
        const hex = customColorsHexMap[selectedColor] || customColorsHexMap.purple;
        return {
          strokeActive: hex.strokeActive,
          strokeCompleted: hex.strokeCompleted,
          fillActive: hex.fillActive,
          fillCompleted: hex.fillCompleted,
          grid: "rgba(148, 163, 184, 0.15)",
          text: "#64748b"
        };
      }
      case 'dark':
        return {
          strokeActive: "#c084fc",   // Светло-фиолетовый
          strokeCompleted: "#34d399", // Светло-изумрудный
          fillActive: "rgba(192, 132, 252, 0.06)",
          fillCompleted: "rgba(52, 211, 153, 0.06)",
          grid: "rgba(148, 163, 184, 0.1)",
          text: "#94a3b8"
        };
      case 'emerald':
        return {
          strokeActive: "#3b82f6",   // Синий
          strokeCompleted: "#047857", // Насыщенный шалфейный
          fillActive: "rgba(59, 130, 246, 0.06)",
          fillCompleted: "rgba(4, 120, 87, 0.06)",
          grid: "rgba(16, 185, 129, 0.12)",
          text: "#374151"
        };
      case 'ocean':
        return {
          strokeActive: "#0284c7",   // Лазурный синий
          strokeCompleted: "#0d9488", // Бирюзовый
          fillActive: "rgba(2, 132, 199, 0.06)",
          fillCompleted: "rgba(13, 148, 136, 0.06)",
          grid: "rgba(14, 165, 233, 0.12)",
          text: "#334155"
        };
      case 'peach':
        return {
          strokeActive: "#ea580c",   // Оранжевый
          strokeCompleted: "#9a3412", // Насыщенный терракотовый
          fillActive: "rgba(234, 88, 12, 0.06)",
          fillCompleted: "rgba(154, 52, 18, 0.06)",
          grid: "rgba(251, 146, 60, 0.15)",
          text: "#7c2d12"
        };
      case 'light':
      default:
        return defaultTheme;
    }
  }, [user.theme, user.custom_color]);

  // Симуляция и моделирование серий и выполнений посуточно
  const chartData = useMemo(() => {
    const dates: string[] = [];
    const now = new Date();
    const rangeDays = chartRange === '7' ? 7 : 30;
    
    // Генерируем даты за последние rangeDays дней
    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      dates.push(d.toISOString().split('T')[0]);
    }

    // Сортируем все наши логи по возрастанию даты
    const allLogsSorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));

    // Создаем более длинный буфер дат для корректного инкремента серий привычек с самого начала временного окна
    const simulationDates: string[] = [];
    const bufferDays = chartRange === '7' ? 14 : 44;
    for (let i = bufferDays; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      simulationDates.push(d.toISOString().split('T')[0]);
    }

    // Промежуточное отслеживание текущих серий под каждый habit_id
    const habitStreaks: Record<string, number> = {};
    const result: { 
      date: string; 
      "Активные серии": number; 
      "Выполненные привычки": number;
      activeHabitNames: string[];
      completedHabitNames: string[];
    }[] = [];

    simulationDates.forEach(dateStr => {
      const dayLogs = allLogsSorted.filter(l => l.date === dateStr);
      const activeHabitNamesForDay: string[] = [];
      const completedHabitNamesForDay: string[] = [];

      habits.forEach(habit => {
        if (!(habit.id in habitStreaks)) {
          habitStreaks[habit.id] = 0;
        }

        const log = dayLogs.find(l => l.habit_id === habit.id);

        if (log) {
          if (log.status === 'completed') {
            habitStreaks[habit.id] += 1;
            completedHabitNamesForDay.push(habit.title);
          } else if (log.status === 'frozen') {
            // penguin freeze защищает серию
          } else {
            habitStreaks[habit.id] = 0;
          }
        } else {
          const isCreated = dateStr >= habit.created_at.split('T')[0];
          if (isCreated) {
            // Для сегодняшней даты (для удобства пользователя) не сбрасываем в 0 прямо с утра
            const isToday = dateStr === now.toISOString().split('T')[0];
            if (!isToday) {
              habitStreaks[habit.id] = 0;
            }
          }
        }

        if (habitStreaks[habit.id] > 0) {
          activeHabitNamesForDay.push(habit.title);
        }
      });

      // Логируем точку данных, только если она попадает в последние дни
      if (dates.includes(dateStr)) {
        const completedCount = completedHabitNamesForDay.length;
        const activeStreaksCount = activeHabitNamesForDay.length;

        // Праздничное форматирование даты на русском языке
        const dateParts = dateStr.split('-');
        const monthNames = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
        const formattedLabel = `${parseInt(dateParts[2])} ${monthNames[parseInt(dateParts[1]) - 1]}`;

        result.push({
          date: formattedLabel,
          "Активные серии": activeStreaksCount,
          "Выполненные привычки": completedCount,
          activeHabitNames: activeHabitNamesForDay,
          completedHabitNames: completedHabitNamesForDay
        });
      }
    });

    return result;
  }, [logs, habits, chartRange]);

  // Выбранная привычка для полнотекстового редактирования
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editMicrostep, setEditMicrostep] = useState('');
  const [editDifficulty, setEditDifficulty] = useState<HabitDifficulty>('micro');
  const [editCategory, setEditCategory] = useState('');
  const [editReminderTime, setEditReminderTime] = useState('');
  const [editReminderFrequency, setEditReminderFrequency] = useState<'daily' | 'weekdays' | 'weekends' | 'weekly'>('daily');
  const [updateLoading, setUpdateLoading] = useState(false);

  // Ошибки
  const [panelError, setPanelError] = useState<CategorizedError | null>(null);

  // Запуск логирования выполнения
  const initiateLogCompletion = (habit: Habit) => {
    setActiveLogHabit(habit);
    setStressLevel(2); // Дефолт по центру
    setMotivationLevel(4);
    setPanelError(null);
  };

  // Отправка активности на бэкенд (выполнение / заморозка)
  const handleSubmitActivity = async (status: 'completed' | 'frozen') => {
    if (!activeLogHabit) return;
    setLogLoading(true);
    setPanelError(null);

    try {
      const response = await fetch(`/api/habits/${activeLogHabit.id}/log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status,
          user_stress_level: stressLevel,
          user_motivation: motivationLevel,
          date: new Date().toISOString().split('T')[0]
        })
      });

      const data = await processResponse(response);

      // Если это выполнение, то сохраним статус для красивой анимации праздника
      if (status === 'completed') {
        const previousXp = user.xp;
        const previousLevel = user.level;
        const updatedUser = data.user;
        const updatedHabit = data.habit;
        
        const xpGained = updatedUser ? Math.max(0, updatedUser.xp - previousXp) : 15;
        const levelUp = updatedUser ? (updatedUser.level > previousLevel) : false;
        
        setCelebration({
          habitTitle: activeLogHabit.title,
          xpGained: xpGained || 15,
          levelUp,
          newLevel: updatedUser ? updatedUser.level : previousLevel,
          streakDays: updatedHabit ? updatedHabit.streak_days : (activeLogHabit.streak_days + 1)
        });
      }

      setActiveLogHabit(null);
      onRefresh(); // Перезапустить загрузку данных для графиков и XP
    } catch (err: any) {
      setPanelError(handleFetchError(err));
    } finally {
      setLogLoading(false);
    }
  };

  // Прямая быстрая заморозка серии (если на карточке без захода в модал, или через модал)
  const handleQuickFreeze = async (habit: Habit) => {
    if (user.streak_freeze_count <= 0) {
      setPanelError({
        type: 'validation',
        title: 'Недостаточно жетонов',
        message: "У вас закончились доступные жетоны 'заморозки'. Повышайте уровень, чтобы открыть новые!"
      });
      return;
    }

    setLogLoading(true);
    setPanelError(null);

    try {
      const response = await fetch(`/api/habits/${habit.id}/log`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: 'frozen',
          user_stress_level: 4, // Заморозка обычно означает высокий стресс
          user_motivation: 2,
          date: new Date().toISOString().split('T')[0]
        })
      });

      const data = await processResponse(response);

      onRefresh();
    } catch (err: any) {
      setPanelError(handleFetchError(err));
    } finally {
      setLogLoading(false);
    }
  };

  // Открытие редактора привычки
  const startEditHabit = (habit: Habit) => {
    setEditingHabit(habit);
    setEditTitle(habit.title);
    setEditDesc(habit.description);
    setEditMicrostep(habit.microstep_title);
    setEditDifficulty(habit.difficulty_level);
    setEditCategory(habit.category);
    setEditReminderTime(habit.reminder_time || '');
    setEditReminderFrequency(habit.reminder_frequency || 'daily');
    setPanelError(null);
  };

  // Сохранить изменения привычки
  const handleUpdateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabit) return;
    setUpdateLoading(true);
    setPanelError(null);

    try {
      const response = await fetch(`/api/habits/${editingHabit.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim(),
          microstep_title: editMicrostep.trim(),
          difficulty_level: editDifficulty,
          category: editCategory,
          reminder_time: editReminderTime || null,
          reminder_frequency: editReminderTime ? editReminderFrequency : null
        })
      });

      const data = await processResponse(response);

      setEditingHabit(null);
      onRefresh();
    } catch (err: any) {
      setPanelError(handleFetchError(err));
    } finally {
      setUpdateLoading(false);
    }
  };

  // Удаление привычки
  const handleDeleteHabit = async (habitId: string) => {
    if (!window.confirm("Вы уверены, что хотите безвозвратно удалить этот навык? Связанный лог и статистика будут стерты.")) {
      return;
    }

    try {
      const response = await fetch(`/api/habits/${habitId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        await processResponse(response);
      }

      onRefresh();
    } catch (err: any) {
      setPanelError(handleFetchError(err));
    }
  };

  return (
    <div className="space-y-8 animate-fade-in relative">
      
      {/* 1. БАННЕР МОТИВАЦИИ И СТАТИСТИКИ (Согласно ТЗ: Мотивирующая фраза на главном экране) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 md:p-8 shadow-sm hover:shadow-md hover:scale-[1.01] hover:border-emerald-100 dark:hover:border-emerald-950/25 transition-all duration-300 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 group">
        <div className="space-y-3 max-w-xl relative p-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 dark:bg-amber-950/40 rounded-full text-xs font-bold text-amber-700 dark:text-amber-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Интуитивная поддержка</span>
          </div>
          
          <h2 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white leading-tight">
            Добро пожаловать в Sprout, {user.username}!
          </h2>
          
          <p className="text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed border-l-2 border-emerald-500 pl-4 py-1">
            «{motivationalQuote}»
          </p>
        </div>

        {/* Сводные показатели дня */}
        <div className="flex gap-4 sm:gap-6 shrink-0 pt-4 md:pt-0 border-t border-slate-100/80 md:border-0">
          <div className="text-center p-3 bg-indigo-50/60 dark:bg-indigo-950/45 rounded-2xl min-w-28 border border-indigo-200/50 dark:border-indigo-800/60 transition-colors shadow-xs">
            <div className="text-[10px] text-indigo-900 dark:text-indigo-200 font-extrabold uppercase tracking-wider">Всего привычек</div>
            <div className="text-2xl font-black text-indigo-950 dark:text-white mt-1 flex items-center justify-center gap-1.5">
              <Activity className="w-5 h-5 text-indigo-600 dark:text-indigo-400 inline" />
              <span>{habits.length}</span>
            </div>
          </div>

          <div className="text-center p-3 bg-amber-50/60 dark:bg-amber-950/45 rounded-2xl min-w-28 border border-amber-200/50 dark:border-amber-800/60 transition-colors shadow-xs">
            <div className="text-[10px] text-black dark:text-amber-200 font-extrabold uppercase tracking-wider">Серия (Резерв)</div>
            <div className="text-2xl font-black text-black dark:text-white mt-1 flex items-center justify-center gap-1">
              <Flame className="w-5 h-5 text-amber-500 fill-amber-500 inline" />
              <span>{Math.max(0, ...habits.map(h => h.streak_days))}дн</span>
            </div>
          </div>
        </div>
      </div>

      {panelError && (
        <ErrorAlert 
          error={panelError} 
          onDismiss={() => setPanelError(null)} 
        />
      )}

      {/* ГРАФИК АКТИВНОСТИ И СЕРИЙ ЗА ПОСЛЕДНИЙ МЕСЯЦ */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4">
          <div className="space-y-1">
            <h3 className="text-md font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-2">
              <BarChart2 className="w-4.5 h-4.5 text-purple-500" />
              Мониторинг поведенческого темпа за {chartRange === '7' ? '7 дней' : '30 дней'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Соотношение активных серий удержания привычек и реальных ежедневных выполнений (микрошагов). Наведите на точку для деталей.
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {/* Тумблер выбора периода */}
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setChartRange('7')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  chartRange === '7'
                    ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                7 дней
              </button>
              <button
                type="button"
                onClick={() => setChartRange('30')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  chartRange === '30'
                    ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                30 дней
              </button>
            </div>

            <div className="flex gap-4 text-[10px] font-bold">
              <div className="flex items-center gap-1.55">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: activeChartTheme.strokeActive }} />
                <span className="text-slate-600 dark:text-slate-300">Активные серии</span>
              </div>
              <div className="flex items-center gap-1.55">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: activeChartTheme.strokeCompleted }} />
                <span className="text-slate-600 dark:text-slate-300">Выполненные</span>
              </div>
            </div>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full pt-2">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activeChartTheme.strokeActive} stopOpacity={0.2}/>
                    <stop offset="95%" stopColor={activeChartTheme.strokeActive} stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activeChartTheme.strokeCompleted} stopOpacity={0.2}/>
                    <stop offset="95%" stopColor={activeChartTheme.strokeCompleted} stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={activeChartTheme.grid} vertical={false} />
                <XAxis 
                  dataKey="date" 
                  stroke={activeChartTheme.text} 
                  fontSize={9} 
                  tickLine={false}
                  axisLine={false}
                  dy={10} 
                />
                <YAxis 
                  stroke={activeChartTheme.text} 
                  fontSize={9} 
                  tickLine={false} 
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area 
                  type="monotone" 
                  dataKey="Активные серии" 
                  stroke={activeChartTheme.strokeActive} 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorActive)" 
                />
                <Area 
                  type="monotone" 
                  dataKey="Выполненные привычки" 
                  stroke={activeChartTheme.strokeCompleted} 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorCompleted)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Нет логов за выбранный период для визуализации темпа.
            </div>
          )}
        </div>
      </div>

      {/* 2. СПИСОК КАРТОЧЕК ПРИВЫЧЕК */}
      <div className="space-y-4">
        <div className="flex justify-between items-center pb-2">
          <h3 className="text-md font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600" />
            Мои текущие поведенческие петли
          </h3>
          <span className="text-xs font-semibold text-slate-500">По Б.Дж. Фоггу</span>
        </div>

        {habits.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {habits.map(habit => {
              const isTodayCompleted = habit.status === 'completed_today';
              const isTodayFrozen = habit.status === 'frozen_today';

              return (
                <div 
                  key={habit.id}
                  className={`bg-white dark:bg-slate-900 border rounded-3xl p-6 transition-all duration-300 relative group flex flex-col justify-between ${
                    isTodayCompleted 
                      ? 'border-emerald-500/30 dark:border-emerald-500/20 bg-emerald-50/10' 
                      : isTodayFrozen 
                      ? 'border-blue-500/30 dark:border-blue-500/20 bg-blue-50/10'
                      : 'border-slate-100 dark:border-slate-800/80 hover:shadow-md'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Заголовок привычки и кнопки удаления/редактирования */}
                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {habit.category}
                          </span>
                          
                          <span className={`text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                            habit.difficulty_level === 'micro' 
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400'
                              : habit.difficulty_level === 'easy'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/20 dark:text-blue-400'
                              : 'bg-orange-100 text-orange-800 dark:bg-orange-950/20 dark:text-orange-400'
                          }`}>
                            Сложность: {
                              habit.difficulty_level === 'micro' ? 'Микрошаг' :
                              habit.difficulty_level === 'easy' ? 'Легко' :
                              habit.difficulty_level === 'medium' ? 'Средне' : 'Цель'
                            }
                          </span>
                        </div>

                        <h4 className="font-bold text-lg text-slate-800 dark:text-white mt-1 pr-6 flex items-center gap-1.5 leading-snug">
                          {habit.title}
                        </h4>
                      </div>

                      {/* Меню управления (ТЗ: возможность обновления и удаления) */}
                      <div className="flex items-center gap-1 opacity-80 md:opacity-0 group-hover:opacity-100 transition duration-200">
                        <button
                          onClick={() => startEditHabit(habit)}
                          title="Редактировать привычку"
                          className="p-1 px-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteHabit(habit.id)}
                          title="Удалить привычку"
                          className="p-1 px-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal line-clamp-2">
                      {habit.description}
                    </p>

                    {habit.reminder_time && (
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50/50 dark:bg-purple-950/20 px-2.5 py-1 rounded-full w-fit">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Напоминание: {habit.reminder_time} ({
                          habit.reminder_frequency === 'daily' ? 'Ежедневно' :
                          habit.reminder_frequency === 'weekdays' ? 'По будням' :
                          habit.reminder_frequency === 'weekends' ? 'По выходным' : 'Раз в неделю'
                        })</span>
                      </div>
                    )}

                    {/* Раздел микрошага (эргономическое ядро по Б.Дж. Фоггу) */}
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-850/60 rounded-2xl border border-slate-100/40 dark:border-slate-800/40">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Текущий микрошаг:
                      </div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {habit.microstep_title}
                      </div>
                    </div>

                    {/* Однозначные вординги статусов (избегание двусмысленностей в ТЗ) */}
                    <div className="flex gap-4 items-center justify-between text-[11px] font-bold border-t border-slate-100/60 dark:border-slate-800/60 pt-3">
                      <div className="flex items-center gap-1">
                        <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
                        <span className="text-slate-500">Серия успехов:</span>
                        <span className="text-slate-800 dark:text-white font-extrabold px-1 text-xs">
                          {habit.streak_days} дн.
                        </span>
                      </div>

                      <div>
                        {isTodayCompleted ? (
                          <span className="text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 rounded-full uppercase tracking-wider text-[9px] font-extrabold flex items-center gap-1">
                            <Check className="w-3 h-3" /> Выполнено сегодня
                          </span>
                        ) : isTodayFrozen ? (
                          <span className="text-blue-600 bg-blue-50 dark:bg-blue-950/30 px-2.5 py-1 rounded-full uppercase tracking-wider text-[9px] font-extrabold flex items-center gap-1">
                            🐧 Серия заморожена
                          </span>
                        ) : (
                          <span className="text-slate-400 uppercase tracking-wider text-[9px] font-extrabold">
                            ● Ожидает выполнения
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Кнопки действий (Маркировка выполнения, Заморозка серии привычек) */}
                  <div className="flex gap-2.5 mt-5">
                    {!isTodayCompleted && !isTodayFrozen ? (
                      <>
                        <button
                          onClick={() => initiateLogCompletion(habit)}
                          className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/10 cursor-pointer active:translate-y-px transition"
                        >
                          <CheckCircle className="w-4 h-4" />
                          <span>Сделал микрошаг</span>
                        </button>
                        
                        <button
                          onClick={() => handleQuickFreeze(habit)}
                          title="Заморозить день (Предотвращает прерывание серии во время стресса)"
                          className="py-3 px-3.5 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100/50 text-blue-700 dark:text-blue-400 border border-blue-200/50 dark:border-blue-900/60 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
                        >
                          🐧 Заморозить серию
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={async () => {
                          // Сбросить статус сегодняшнего дня
                          try {
                            const res = await fetch(`/api/habits/${habit.id}`, {
                              method: 'PUT',
                              headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`
                              },
                              body: JSON.stringify({ status: 'active', is_frozen: false })
                            });
                            await processResponse(res);
                            onRefresh();
                          } catch (e) {
                            console.error(e);
                            setPanelError(handleFetchError(e));
                          }
                        }}
                        className="w-full py-2.5 border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-600 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-850"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Сбросить сегодняшний отчёт</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl space-y-4">
            <Info className="w-12 h-12 text-slate-300 mx-auto" />
            <h4 className="font-bold text-slate-700 dark:text-slate-300">Ваше меню習慣 пусто</h4>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Загляните во вкладку <strong>«Каталог навыков»</strong>, чтобы выбрать готовые научно выверенные микрошаги, либо составьте пользовательскую привычку.
            </p>
          </div>
        )}
      </div>

      {/* 3. МОДАЛЬНОЕ ОКНО ПСИХОМЕТРИЧЕСКОГО ОПРОСНИКА (Эргономический сбор данных) */}
      {activeLogHabit && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100/50 dark:border-slate-800 p-6 md:p-8 space-y-6 animate-scale-up relative">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  Анкета психологического баланса
                </span>
                <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                  Фиксация выполнения: {activeLogHabit.title}
                </h3>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal">
              Sprout собирает лог стресса и мотивации. При признаках утомления ИИ-модель Gemini скорректирует сложность習慣, чтобы не допустить выгорания.
            </p>

            <div className="space-y-6 py-2">
              {/* Ползунок уровня стресса */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    1. Ваш уровень стресса сейчас:
                  </span>
                  <span className="text-xs font-extrabold text-pink-600 bg-pink-50 dark:bg-pink-950/25 px-2 py-0.5 rounded-full">
                    {stressLevel}/5
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={stressLevel}
                  onChange={(e) => setStressLevel(Number(e.target.value))}
                  className="w-full accent-emerald-650 h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                  <span>🍃 Спокоен</span>
                  <span>Нормально</span>
                  <span>🔥 Очень устал</span>
                </div>
              </div>

              {/* Ползунок уровня мотивации */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    2. Ваш уровень силы воли / мотивации:
                  </span>
                  <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/25 px-2 py-0.5 rounded-full">
                    {motivationLevel}/5
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={motivationLevel}
                  onChange={(e) => setMotivationLevel(Number(e.target.value))}
                  className="w-full accent-emerald-650 h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                  <span>🪫 Сил совсем нет</span>
                  <span>Обычно</span>
                  <span>⚡ Готов горы сворачивать</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => handleSubmitActivity('completed')}
                disabled={logLoading}
                className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                {logLoading ? 'Запись...' : 'Сохранить и завершить'}
              </button>
              <button
                onClick={() => setActiveLogHabit(null)}
                className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. МОДАЛЬНОЕ ОКНО РЕДАКТИРОВАНИЯ ПРИВЫЧКИ (Обновление в ТЗ) */}
      {editingHabit && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100/50 dark:border-slate-800 p-6 md:p-8 space-y-6 animate-scale-up">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
              Редактирование параметров навыка
            </h3>

            <form onSubmit={handleUpdateHabit} className="space-y-4 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                  Название
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white font-medium"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                  Краткое описание привычки
                </label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                  Эргономический микрошаг (&lt;1 мин)
                </label>
                <input
                  type="text"
                  value={editMicrostep}
                  onChange={(e) => setEditMicrostep(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-emerald-50/20 dark:bg-emerald-950/20 border border-emerald-100 text-slate-800 dark:text-white font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                    Сложность
                  </label>
                  <select
                    value={editDifficulty}
                    onChange={(e) => setEditDifficulty(e.target.value as HabitDifficulty)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="micro">Микрошаг (&lt;1 мин)</option>
                    <option value="easy">Лёгкий (3-5 мин)</option>
                    <option value="medium">Средний (10 мин)</option>
                    <option value="normal">Целевой (15-20 мин)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                    Категория
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="Здоровье">Здоровье</option>
                    <option value="Психология">Психология</option>
                    <option value="Спорт">Спорт</option>
                    <option value="Учеба">Учеба</option>
                    <option value="Работа">Работа</option>
                  </select>
                </div>
              </div>

              {/* Настройка напоминаний */}
              <div className="p-4 bg-slate-50 dark:bg-slate-850/60 rounded-2xl border border-slate-100 dark:border-slate-800/50 space-y-3">
                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-xs">
                  <Bell className="w-3.5 h-3.5 text-purple-500" />
                  <span>Пользовательское напоминание</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Время
                    </label>
                    <input
                      type="time"
                      value={editReminderTime}
                      onChange={(e) => setEditReminderTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Периодичность
                    </label>
                    <select
                      value={editReminderFrequency}
                      onChange={(e) => setEditReminderFrequency(e.target.value as any)}
                      disabled={!editReminderTime}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50"
                    >
                      <option value="daily">Ежедневно</option>
                      <option value="weekdays">По будням</option>
                      <option value="weekends">По выходным</option>
                      <option value="weekly">Раз в неделю</option>
                    </select>
                  </div>
                </div>
                {editReminderTime && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditReminderTime('');
                      setEditReminderFrequency('daily');
                    }}
                    className="text-[10px] font-bold text-rose-500 hover:text-rose-600 dark:text-rose-400 transition"
                  >
                    Удалить напоминание
                  </button>
                )}
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="submit"
                  disabled={updateLoading}
                  className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs flex items-center justify-center cursor-pointer"
                >
                  {updateLoading ? 'Сохранение...' : 'Обновить habit'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHabit(null)}
                  className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs cursor-pointer"
                >
                  Отмена
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Анимированный оверлей празднования */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-[100]"
          >
            {/* Эффект салюта / конфетти (анимированные частички) */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {Array.from({ length: 24 }).map((_, i) => {
                const size = Math.random() * 8 + 6;
                const left = Math.random() * 100;
                const delay = Math.random() * 0.4;
                const duration = Math.random() * 1.5 + 1.2;
                const color = ["#10b981", "#34d399", "#a855f7", "#fbbf24", "#60a5fa", "#f43f5e"][i % 6];
                
                return (
                  <motion.div
                    key={i}
                    className="absolute rounded-full"
                    style={{
                      width: size,
                      height: size,
                      backgroundColor: color,
                      left: `${left}%`,
                      bottom: "0%",
                    }}
                    initial={{ y: 50, x: 0, opacity: 1, scale: 0.5 }}
                    animate={{ 
                      y: -600, 
                      x: Math.sin(i) * 100,
                      opacity: [1, 1, 0],
                      scale: [0.5, 1.2, 0.4]
                    }}
                    transition={{
                      duration: duration,
                      delay: delay,
                      ease: "easeOut",
                      repeat: Infinity,
                      repeatType: "loop"
                    }}
                  />
                );
              })}
            </div>

            <motion.div
              initial={{ scale: 0.8, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1, transition: { type: "spring", stiffness: 300, damping: 25 } }}
              exit={{ scale: 0.8, y: -50, opacity: 0 }}
              className="bg-white dark:bg-slate-950 w-full max-w-md rounded-3xl p-8 border border-slate-100 dark:border-slate-800 shadow-2xl relative overflow-hidden text-center space-y-6"
            >
              <div className="relative flex flex-col items-center space-y-4">
                {/* Большой анимированный чек в красивом ободке */}
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 12 }}
                  className="w-20 h-20 rounded-full bg-emerald-100/85 dark:bg-emerald-950/60 border-2 border-emerald-500 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-lg shadow-emerald-500/15"
                >
                  <motion.div
                    initial={{ rotate: -90, scale: 0 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ delay: 0.4, type: "spring" }}
                  >
                    <Check className="w-10 h-10 stroke-[3]" />
                  </motion.div>
                </motion.div>

                {/* Надпись о победе */}
                <div className="space-y-1">
                  <motion.h3 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="text-2xl font-black text-slate-850 dark:text-slate-100"
                  >
                    Отличный шаг!
                  </motion.h3>
                  <motion.p 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="text-xs text-slate-500 dark:text-slate-400 max-w-xs"
                  >
                    Вы успешно выполнили сегодняшнее действие в удержании петли習慣:
                  </motion.p>
                  <motion.p
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.6 }}
                    className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-2 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl inline-block"
                  >
                    {celebration.habitTitle}
                  </motion.p>
                </div>

                {/* Награда (XP / Серия) */}
                <div className="grid grid-cols-2 gap-4 w-full pt-4 border-t border-slate-100 dark:border-slate-900">
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.7 }}
                    className="p-3 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100/40 dark:border-purple-950/40 rounded-2xl"
                  >
                    <div className="text-[10px] text-purple-650 dark:text-purple-400 font-bold uppercase tracking-wider">Получено опыта</div>
                    <motion.div 
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ delay: 1.2, duration: 0.4, type: "tween", ease: "easeInOut" }}
                      className="text-lg font-black text-purple-900 dark:text-purple-200 mt-1"
                    >
                      +{celebration.xpGained} XP
                    </motion.div>
                  </motion.div>

                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.8 }}
                    className="p-3 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100/40 dark:border-amber-950/40 rounded-2xl"
                  >
                    <div className="text-[10px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wider">Серия успехов</div>
                    <motion.div 
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ delay: 1.3, duration: 0.4, type: "tween", ease: "easeInOut" }}
                      className="text-lg font-black text-amber-900 dark:text-amber-250 mt-1 flex items-center justify-center gap-1"
                    >
                      <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <span>{celebration.streakDays} дн</span>
                    </motion.div>
                  </motion.div>
                </div>

                {/* Поздравление с Level Up, если оно есть */}
                {celebration.levelUp && (
                  <motion.div 
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", delay: 1 }}
                    className="w-full p-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-2xl space-y-1 relative overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-white/10 -skew-x-12 translate-x-1/2 pointer-events-none" />
                    <div className="text-xs font-black uppercase tracking-widest flex items-center justify-center gap-1.5 animate-pulse">
                      <Sparkles className="w-4 h-4 text-yellow-350" /> Повышение уровня! <Sparkles className="w-4 h-4 text-yellow-350" />
                    </div>
                    <div className="text-[10px] font-medium leading-relaxed">
                      Вы достигли уровня <span className="text-xs font-black text-yellow-355">{celebration.newLevel}</span>! Доступны новые заморозки и адаптация!
                    </div>
                  </motion.div>
                )}

                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1.2 }}
                  onClick={() => setCelebration(null)}
                  className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-black rounded-xl cursor-pointer shadow-lg hover:shadow-slate-500/10 active:translate-y-px transition"
                >
                  Продолжить восхождение
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
