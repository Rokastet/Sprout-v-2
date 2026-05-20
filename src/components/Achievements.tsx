/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Award, Flame, Shield, CheckCircle, Zap, Compass, Star, Trophy, Users, PlusCircle } from 'lucide-react';
import { Achievement, User } from '../types';

interface AchievementsProps {
  user: User;
  achievements: Achievement[];
}

// Карта иконок Lucide для динамической подгрузки изображений игрового интерфейса
const iconMap: Record<string, React.ComponentType<any>> = {
  Sprout: Star,
  Award: Award,
  Shield: Shield,
  CheckCircle: CheckCircle,
  Flame: Flame,
  Zap: Zap,
  Compass: Compass
};

/**
 * Эргономичный шкаф наград и панель геймификации Sprout.
 * Награждает за активность, серии выживания и преодоление психологических барьеров.
 * Обеспечивает мгновенную поведенческую обратную связь (Reward в Habit Loop).
 */
export default function Achievements({ user, achievements }: AchievementsProps) {
  // Расчет прогресса в XP до следующего уровня
  const xpNeeded = user.level * 180;
  const xpPercent = Math.min(100, Math.floor((user.xp / xpNeeded) * 100));

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Шапка раздела */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-500" />
          Сейф достижений и уровень
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Формирование привычек — это не сутина, а увлекательный путь психологического роста. Повышайте уровень и открывайте награды за стойкость.
        </p>
      </div>

      {/* Панель уровней и прогресса */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-gradient-to-r from-emerald-600 to-teal-700 dark:from-emerald-800 dark:to-teal-900 rounded-3xl p-6 md:p-8 text-white shadow-lg space-y-4">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-100">Игровой статус</span>
              <h3 className="text-3xl font-extrabold tracking-tight">
                Уровень {user.level}
              </h3>
            </div>
            <div className="p-3 bg-white/15 backdrop-blur-md rounded-2xl text-amber-300 font-black text-xl flex items-center gap-2">
              <Star className="w-6 h-6 fill-amber-300 stroke-amber-300" />
              <span>{user.xp} XP</span>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs font-bold text-emerald-100 uppercase tracking-wider">
              <span>Прогресс уровня</span>
              <span>{user.xp} / {xpNeeded} XP для {user.level + 1} уровня</span>
            </div>
            {/* Эргономичная шкала прогресса */}
            <div className="w-full h-4 bg-emerald-950/40 rounded-full overflow-hidden p-0.5 border border-white/10">
              <div
                style={{ width: `${xpPercent}%` }}
                className="h-full bg-gradient-to-r from-amber-300 to-yellow-400 rounded-full shadow-inner transition-all duration-1000 ease-out"
              />
            </div>
          </div>

          <p className="text-xs text-emerald-100/85 italic leading-relaxed">
            Переход на четные уровни автоматически добавляет 1 жетон «заморозки» серии, который защитит вас в трудные, эмоционально загруженные дни.
          </p>
        </div>

        {/* Сводная карточка результатов */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Сводная статистика
            </span>
            <div className="text-4xl font-extrabold text-slate-800 dark:text-white pt-2">
              {achievements.length} <span className="text-lg font-medium text-slate-500">наград</span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100/80 dark:border-slate-800/80 mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <div className="flex justify-between">
              <span>Жетоны заморозки серии:</span>
              <span className="text-blue-600 dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded-full">
                {user.streak_freeze_count} шт.
              </span>
            </div>
            <div className="flex justify-between">
              <span>Бонусных XP за достижения:</span>
              <span className="text-amber-600 font-bold">
                {achievements.length * 50} XP
              </span>
            </div>
            <div className="flex justify-between">
              <span>Статус нейроадаптации:</span>
              <span className="text-emerald-600 font-bold uppercase">
                {achievements.length > 5 ? 'Высокий' : achievements.length > 2 ? 'Средний' : 'Развивается'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Сетка достижений */}
      <div className="space-y-4">
        <h4 className="text-md font-bold text-slate-800 dark:text-white uppercase tracking-wider">
          Открытые награды
        </h4>

        {achievements.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {achievements.map(ach => {
              const IconComp = iconMap[ach.icon_name] || Award;
              return (
                <div
                  key={ach.id}
                  className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition duration-300 flex items-start gap-4 relative overflow-hidden"
                >
                  {/* Радужная окантовка медали */}
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/25 rounded-2xl text-amber-500 shrink-0">
                    <IconComp className="w-6 h-6 stroke-[2.5]" />
                  </div>

                  <div className="space-y-1">
                    <h5 className="font-bold text-slate-800 dark:text-white text-sm leading-tight">
                      {ach.title}
                    </h5>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal">
                      {ach.description}
                    </p>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 pt-1 font-semibold">
                      Разблокировано: {new Date(ach.unlocked_at).toLocaleDateString('ru-RU')}
                    </div>
                  </div>

                  {/* Микро-подсветка разблокированной ачивки в углу */}
                  <div className="absolute top-2 right-2 flex items-center gap-0.5 text-[8.5px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded-full">
                    <PlusCircle className="w-2.5 h-2.5 text-amber-500 swap-to-plus inline" style={{ display: 'none' }} />
                    <span>+50 XP</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-12 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 text-center rounded-2xl">
            <Star className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-2">
              Вы еще не заработали игровых наград. Проявите активность в ежедневном прохождении習慣!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
