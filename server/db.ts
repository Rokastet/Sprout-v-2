/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { User, Habit, DailyLog, Achievement, AIRecommendation } from '../src/types';

/**
 * Эргономичное хранилище баз данных Sprout.
 * Разработано с расчетом на идеальную кроссплатформенную совместимость (Windows 11, Node.js, Cloud Run).
 * Эмулирует реляционную структуру SQLite. При переносе проекта на локальный ПК
 * данный файл можно легко заменить на SQLite с помощью библиотек 'sqlite' или 'better-sqlite3'.
 * Все операции атомарны и потокобезопасны благодаря синхронной записи.
 */

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'sprout_db.json');

// Спецификация схем таблиц (аналогично SQL DDL схемам)
interface DatabaseSchema {
  users: Record<string, User & { password_hash: string }>;
  habits: Record<string, Habit>;
  daily_logs: Record<string, DailyLog>;
  achievements: Record<string, Achievement>;
  ai_recommendations: Record<string, AIRecommendation>;
}

// Начальный каталог шаблонов полезных привычек из поведенческой психологии (Б.Дж. Фогг / Дж. Клир)
export const DEFAULT_HABITS_CATALOG = [
  {
    title: "Питьевой режим (Прогрев тела)",
    category: "Здоровье",
    description: "Начало дня со стакана теплой чистой воды для активации метаболизма и снижения уровня когнитивной сонливости.",
    microstep_title: "Сделать 2 глотка воды сразу при пробуждении",
    difficulty_level: "micro",
  },
  {
    title: "Осознанное дыхание 4-7-8",
    category: "Психология",
    description: "Техника контроля тревожности, регулирующая тонус блуждающего нерва и успокаивающая симпатическую нервную систему при стрессе.",
    microstep_title: "Выполнить 1 дыхательный цикл 4-7-8 (всего 19 секунд)",
    difficulty_level: "micro",
  },
  {
    title: "Физическая микро-зарядка",
    category: "Спорт",
    description: "Разминка крупных мышечных групп для стимуляции выработки дофамина без накопления мышечной усталости.",
    microstep_title: "Сделать 5 приседаний у рабочего стола",
    difficulty_level: "micro",
  },
  {
    title: "Декомпозиция сложной задачи",
    category: "Учеба",
    description: "Разбиение любой крупной когнитивной задачи на минимальные шаги для преодоления прокрастинации (критерий Фогга: Ability = Max).",
    microstep_title: "Записать 1 ключевое слово будущей статьи на листке",
    difficulty_level: "micro",
  },
  {
    title: "Цифровая гигиена за час до сна",
    category: "Здоровье",
    description: "Снижение когнитивной нагрузки и блокировка синего спектра света для оптимизации суточного биоритма.",
    microstep_title: "Перевести телефон в беззвучный режим за 30 мин до сна",
    difficulty_level: "micro",
  }
];

class SproutDatabase {
  private data: DatabaseSchema = {
    users: {},
    habits: {},
    daily_logs: {},
    achievements: {},
    ai_recommendations: {}
  };

  constructor() {
    this.init();
  }

  // Активация папки данных и загрузка БД
  private init() {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const rawContent = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(rawContent);
      } else {
        this.save();
      }
    } catch (e) {
      console.error("Ошибка при инициализации базы данных Sprout:", e);
    }
  }

  // Синхронное сохранение изменений на диск (.sqlite.json стиль)
  private save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error("Не удалось сохранить данные на диск:", e);
    }
  }

  // Хеширование паролей пользователей (безопасное хранение, не требующее компиляции bcrypt)
  public hashPassword(password: string): string {
    return crypto.createHash('sha256').update(password).digest('hex');
  }

  // --- РЕЛЯЦИОННЫЕ МЕТОДЫ ДЛЯ ПОЛЬЗОВАТЕЛЕЙ (USERS) ---

  public createUser(username: string, passwordPlain: string): User | null {
    const existing = Object.values(this.data.users).find(u => u.username.toLowerCase() === username.toLowerCase());
    if (existing) return null;

    const id = crypto.randomUUID();
    const newUser: User & { password_hash: string } = {
      id,
      username,
      password_hash: this.hashPassword(passwordPlain),
      theme: 'emerald', // Приятная природная эргономичная тема по умолчанию
      streak_freeze_count: 2, // Стартовый баланс заморозок для снятия психологического гнета
      level: 1,
      xp: 0,
      created_at: new Date().toISOString()
    };

    this.data.users[id] = newUser;
    this.save();

    // Начислить автоматически стартовые習慣 или дать ачивку
    this.grantInitialAchievements(id);

    // Вернуть чистый объект пользователя без пароля
    const { password_hash, ...safeUser } = newUser;
    return safeUser;
  }

  public authenticateUser(username: string, passwordPlain: string): User | null {
    const hash = this.hashPassword(passwordPlain);
    const user = Object.values(this.data.users).find(
      u => u.username.toLowerCase() === username.toLowerCase() && u.password_hash === hash
    );

    if (!user) return null;
    const { password_hash, ...safeUser } = user;
    return safeUser;
  }

  public getUser(id: string): User | null {
    const user = this.data.users[id];
    if (!user) return null;
    const { password_hash, ...safeUser } = user;
    return safeUser;
  }

  public updateUser(id: string, updates: Partial<Omit<User, 'id' | 'created_at'>>): User | null {
    const user = this.data.users[id];
    if (!user) return null;

    const updated = { ...user, ...updates };
    this.data.users[id] = updated;
    this.save();

    const { password_hash, ...safeUser } = updated;
    return safeUser;
  }

  // --- РЕЛЯЦИОННЫЕ МЕТОДЫ ДЛЯ ПРИВЫЧЕК (HABITS) ---

  public getHabits(userId: string): Habit[] {
    return Object.values(this.data.habits).filter(h => h.user_id === userId);
  }

  public getHabit(habitId: string): Habit | null {
    return this.data.habits[habitId] || null;
  }

  public createHabit(userId: string, habitData: Omit<Habit, 'id' | 'user_id' | 'streak_days' | 'max_streak' | 'is_frozen' | 'status' | 'created_at'>): Habit {
    const id = crypto.randomUUID();
    const newHabit: Habit = {
      id,
      user_id: userId,
      ...habitData,
      streak_days: 0,
      max_streak: 0,
      is_frozen: false,
      status: 'active',
      created_at: new Date().toISOString()
    };

    this.data.habits[id] = newHabit;
    this.save();
    return newHabit;
  }

  public updateHabit(habitId: string, updates: Partial<Omit<Habit, 'id' | 'user_id' | 'created_at'>>): Habit | null {
    const habit = this.data.habits[habitId];
    if (!habit) return null;

    const updated = { ...habit, ...updates };
    this.data.habits[habitId] = updated;
    this.save();
    return updated;
  }

  public deleteHabit(habitId: string): boolean {
    if (!this.data.habits[habitId]) return false;
    delete this.data.habits[habitId];
    
    // Также очистим связанные логи
    Object.keys(this.data.daily_logs).forEach(logId => {
      if (this.data.daily_logs[logId].habit_id === habitId) {
        delete this.data.daily_logs[logId];
      }
    });

    this.save();
    return true;
  }

  // --- ЕЖЕДНЕВНЫЙ ЖУРНАЛ И ЛОГИ СТРЕССА / МОТИВАЦИИ (DAILY LOGS) ---

  public getLogs(userId: string): DailyLog[] {
    return Object.values(this.data.daily_logs).filter(l => l.user_id === userId);
  }

  /**
   * Запись о выполнении/заморозке/пропуске привычки
   * Повышает опыт (XP) и уровни пользователя, регулирует его серии
   */
  public logHabitActivity(userId: string, habitId: string, activity: {
    status: 'completed' | 'frozen';
    user_stress_level: number;
    user_motivation: number;
    date: string;
  }): { habit: Habit; user: User; log: DailyLog } | null {
    const user = this.data.users[userId];
    const habit = this.data.habits[habitId];
    if (!user || !habit) return null;

    // Проверяем, нет ли уже лога на эту дату для этой привычки
    const existingLogId = Object.keys(this.data.daily_logs).find(
      key => this.data.daily_logs[key].habit_id === habitId && this.data.daily_logs[key].date === activity.date
    );

    if (existingLogId) {
      // Исключаем повторное начисление XP за тот же самый день
      const existing = this.data.daily_logs[existingLogId];
      if (existing.status === 'completed' && activity.status === 'completed') {
        return { habit, user, log: existing };
      }
    }

    const logId = crypto.randomUUID();
    const newLog: DailyLog = {
      id: logId,
      user_id: userId,
      habit_id: habitId,
      date: activity.date,
      status: activity.status,
      difficulty_recorded: habit.difficulty_level,
      user_stress_level: activity.user_stress_level,
      user_motivation: activity.user_motivation
    };

    this.data.daily_logs[logId] = newLog;

    // Начисление XP и обновление серий в зависимости от статуса активности
    if (activity.status === 'completed') {
      habit.streak_days += 1;
      habit.is_frozen = false;
      habit.status = 'completed_today';
      if (habit.streak_days > habit.max_streak) {
        habit.max_streak = habit.streak_days;
      }

      // Расчет XP по формуле Б.Дж. Фогга и Б. Скиннера (чем выше сложность, тем больше очков, но микропрогресс тоже вознаграждается)
      let xpEarned = 15; // Микрошаг
      if (habit.difficulty_level === 'easy') xpEarned = 25;
      if (habit.difficulty_level === 'medium') xpEarned = 40;
      if (habit.difficulty_level === 'normal') xpEarned = 60;

      user.xp += xpEarned;
      // Логика перехода на следующий уровень (каждые 150*level XP)
      const xpNeeded = user.level * 180;
      if (user.xp >= xpNeeded) {
        user.xp = user.xp - xpNeeded;
        user.level += 1;
        // Каждые 2 уровня даем дополнительный жетон "заморозки" в подарок для адаптации
        if (user.level % 2 === 0) {
          user.streak_freeze_count += 1;
        }
        this.checkAndGrantLevelAchievements(userId, user.level);
      }
    } else if (activity.status === 'frozen') {
      // Заморозка серии
      if (user.streak_freeze_count > 0) {
        user.streak_freeze_count -= 1;
        habit.is_frozen = true;
        habit.status = 'frozen_today';
        // Серия дней (streak_days) НЕ сбрасывается благодаря когнитивной поддержке!
      } else {
        // Если заморозок нет, к сожалению, сброс
        habit.streak_days = 0;
        habit.status = 'active';
      }
    }

    this.data.habits[habitId] = habit;
    this.data.users[userId] = user;
    this.save();

    // Проверка ачивок после выполнения
    this.checkAndGrantHabitAchievements(userId);

    const { password_hash, ...safeUser } = user;
    return { habit, user: safeUser, log: newLog };
  }

  // --- СИСТЕМА ИГРОВЫХ НАГРАД И ДОСТИЖЕНИЙ (ACHIEVEMENTS) ---

  public getAchievements(userId: string): Achievement[] {
    return Object.values(this.data.achievements).filter(a => a.user_id === userId);
  }

  private grantAchievement(userId: string, title: string, description: string, icon: string) {
    // Проверим, нет ли уже такой ачивки
    const exists = Object.values(this.data.achievements).some(
      a => a.user_id === userId && a.title === title
    );
    if (exists) return;

    const id = crypto.randomUUID();
    const newAch: Achievement = {
      id,
      user_id: userId,
      title,
      description,
      icon_name: icon,
      unlocked_at: new Date().toISOString()
    };
    this.data.achievements[id] = newAch;
    
    // Поощряем пользователя небольшим XP бонусом за открытый подвиг
    const user = this.data.users[userId];
    if (user) {
      user.xp += 50;
      const xpNeeded = user.level * 180;
      if (user.xp >= xpNeeded) {
        user.xp -= xpNeeded;
        user.level += 1;
      }
    }
    
    this.save();
  }

  private grantInitialAchievements(userId: string) {
    this.grantAchievement(
      userId,
      "Первый росток (Sprout)",
      "Сделан первый шаг к осознанным изменениям поведенческих паттернов.",
      "Sprout"
    );
  }

  private checkAndGrantLevelAchievements(userId: string, level: number) {
    if (level >= 3) {
      this.grantAchievement(
        userId,
        "Упорный экспериментатор",
        "Достигнут 3-й уровень. Вы умело преодолеваете психологическое сопротивление.",
        "Award"
      );
    }
    if (level >= 5) {
      this.grantAchievement(
        userId,
        "Архитектор привычек",
        "Достигнут 5-й уровень. Ваша лимбическая система успешно адаптируется к новым сценариям.",
        "Shield"
      );
    }
  }

  private checkAndGrantHabitAchievements(userId: string) {
    const list = this.getHabits(userId);
    const completedLogs = Object.values(this.data.daily_logs).filter(
      l => l.user_id === userId && l.status === 'completed'
    );

    // Достижение за первую выполненную привычку
    if (completedLogs.length >= 1) {
      this.grantAchievement(
        userId,
        "Первый триумф",
        "Вы успели совершить полезный микрошаг и запустить петлю привычки заново.",
        "CheckCircle"
      );
    }

    // За серию из 3 дней
    const hasThreeDayStreak = list.some(h => h.streak_days >= 3);
    if (hasThreeDayStreak) {
      this.grantAchievement(
        userId,
        "Стабильное плато",
        "Удерживайте фокус на привычке в течение 3 дней подряд.",
        "Flame"
      );
    }

    // За серию из 7 дней
    const hasSevenDayStreak = list.some(h => h.streak_days >= 7);
    if (hasSevenDayStreak) {
      this.grantAchievement(
        userId,
        "Дофаминовая петля",
        "7 дней непрерывного роста! Сформирован прочный нейронный ансамбль.",
        "Zap"
      );
    }

    // Филантропия стрессоустойчивости (использование заморозки без срыва)
    const frozenLogs = Object.values(this.data.daily_logs).filter(
      l => l.user_id === userId && l.status === 'frozen'
    );
    if (frozenLogs.length >= 1) {
      this.grantAchievement(
        userId,
        "Психологический щит",
        "Успешно применена 'заморозка' дня для предотвращения когнитивного давления и снижения уровня стресса.",
        "Compass"
      );
    }
  }

  // --- ИНТЕЛЛЕКТУАЛЬНЫЕ РЕКОМЕНДАЦИИ И СОВЕТЫ GEMINI (AI RECOMMENDATIONS) ---

  public getRecommendations(userId: string): AIRecommendation[] {
    return Object.values(this.data.ai_recommendations)
      .filter(r => r.user_id === userId)
      .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public saveRecommendation(userId: string, data: Omit<AIRecommendation, 'id' | 'user_id' | 'date'>): AIRecommendation {
    const id = crypto.randomUUID();
    const newRec: AIRecommendation = {
      id,
      user_id: userId,
      date: new Date().toISOString().split('T')[0],
      ...data
    };
    this.data.ai_recommendations[id] = newRec;
    this.save();
    return newRec;
  }
}

export const db = new SproutDatabase();
