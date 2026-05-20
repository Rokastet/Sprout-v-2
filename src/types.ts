/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Типы данных Sprout для обеспечения строгости типов TypeScript
 * и удобного разделения данных между клиентом и сервером.
 * Все термины и статусы однозначно сформулированы на русском языке (эргономический критерий).
 */

export interface User {
  id: string;
  username: string;
  theme: 'light' | 'dark' | 'emerald' | 'ocean' | 'peach' | 'custom';
  custom_color?: 'purple' | 'emerald' | 'blue' | 'rose' | 'amber' | 'teal' | 'red';
  streak_freeze_count: number; // Количество доступных "заморозок" серии
  level: number;
  xp: number;
  created_at: string;
}

// Уровни сложности в соответствии с теорией Б.Дж. Фогга (увеличение или снижение объема задачи)
export type HabitDifficulty = 'micro' | 'easy' | 'medium' | 'normal';

export interface Habit {
  id: string;
  user_id: string;
  title: string;
  category: string; // "Здоровье" | "Учеба" | "Психология" | "Спорт" | "Работа"
  description: string;
  
  // Текущий микрошаг - эргономический элемент минимизации когнитивной нагрузки
  microstep_title: string; 
  
  // Текущий уровень сложности, динамически регулируемый ИИ
  difficulty_level: HabitDifficulty;
  
  streak_days: number; // Серия успешных дней
  max_streak: number;  // Рекорд серии
  is_frozen: boolean;  // Была ли использована заморозка сегодня
  
  // Однозначные статусы активности (согласно эргономическому заданию)
  status: 'active' | 'completed_today' | 'frozen_today';
  
  created_at: string;

  // Кастомные напоминания
  reminder_time?: string; // Формат HH:MM (например, "08:30")
  reminder_frequency?: 'daily' | 'weekdays' | 'weekends' | 'weekly';
}

// Ежедневный лог прохождения привычек для сбора статистики и ИИ-аналитики
export interface DailyLog {
  id: string;
  user_id: string;
  habit_id: string;
  date: string; // Формат YYYY-MM-DD
  status: 'completed' | 'frozen' | 'skipped';
  difficulty_recorded: HabitDifficulty;
  user_stress_level: number; // Оценка стресса от 1 до 5
  user_motivation: number;  // Оценка мотивации от 1 до 5
}

// Игровая система достижений и наград за активность
export interface Achievement {
  id: string;
  user_id: string;
  title: string;
  description: string;
  icon_name: string; // Названии иконки из Lucide (например, "Award", "Flame", "Zap", "Shield")
  unlocked_at: string;
}

// Интеллектуальные советы и адаптации от ИИ Gemini
export interface AIRecommendation {
  id: string;
  user_id: string;
  date: string;
  recommendation_text: string; // Аналитика и мягкие слова поддержки
  suggested_action: 'suggest_microsteps' | 'maintain' | 'escalate'; // Совет снизить нагрузку или идти дальше
  motivational_quote: string; // Мотивирующая фраза на день
}
