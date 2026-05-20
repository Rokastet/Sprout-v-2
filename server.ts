/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { Habit } from "./src/types";
import { db, DEFAULT_HABITS_CATALOG } from "./server/db";

// Загрузка переменных окружения
dotenv.config();

const app = express();
const PORT = 3000;

// Поддержка JSON в теле запросов
app.use(express.json());

// Инициализация ИИ-клиента Gemini с заголовком aistudio-build для телеметрии
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

/**
 * Middleware для аутентификации пользователя для работы в iframe.
 * Решает проблему блокировки сторонних Сookies в iframe (SameSite policy)
 * путем передачи токена пользователя в заголовке `Authorization: Bearer <userId>`.
 */
const authenticateToken = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: "Требуется авторизация пользователя" });
    return;
  }

  const user = db.getUser(token);
  if (!user) {
    res.status(403).json({ error: "Недействительный сеанс или пользователь не найден" });
    return;
  }

  // Прикрепляем пользователя к объекту запроса
  (req as any).user = user;
  next();
};

// ================= API ЭНДПОИНТЫ =================

// 1. АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ

// Регистрация нового аккаунта
app.post("/api/auth/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || username.trim() === "" || password.trim() === "") {
    res.status(400).json({ error: "Имя пользователя и пароль не могут быть пустыми" });
    return;
  }

  const user = db.createUser(username.trim(), password.trim());
  if (!user) {
    res.status(400).json({ error: "Имя пользователя уже занято" });
    return;
  }

  // Автоматическое добавление базового каталога навыков для старта без стресса
  DEFAULT_HABITS_CATALOG.forEach(catalogHabit => {
    db.createHabit(user.id, {
      title: catalogHabit.title,
      category: catalogHabit.category,
      description: catalogHabit.description,
      microstep_title: catalogHabit.microstep_title,
      difficulty_level: catalogHabit.difficulty_level as any,
    });
  });

  res.status(201).json({
    message: "Регистрация успешна",
    user,
    token: user.id
  });
});

// Авторизация
app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  const user = db.authenticateUser(username || "", password || "");
  
  if (!user) {
    res.status(401).json({ error: "Неправильное имя пользователя или пароль" });
    return;
  }

  res.json({
    message: "Авторизация успешна",
    user,
    token: user.id
  });
});

// Получить профиль авторизованного пользователя
app.get("/api/auth/me", authenticateToken, (req, res) => {
  res.json({ user: (req as any).user });
});

// Обновление профиля, настроек цветовой темы
app.put("/api/user/profile", authenticateToken, (req, res) => {
  const userId = (req as any).user.id;
  const { theme, custom_color, streak_freeze_count } = req.body;

  const validThemes = ['light', 'dark', 'emerald', 'ocean', 'peach', 'custom'];
  const validColors = ['purple', 'emerald', 'blue', 'rose', 'amber', 'teal', 'red'];
  const updateData: any = {};
  
  if (theme && validThemes.includes(theme)) {
    updateData.theme = theme;
  }
  if (custom_color && validColors.includes(custom_color)) {
    updateData.custom_color = custom_color;
  }
  if (typeof streak_freeze_count === 'number') {
    updateData.streak_freeze_count = streak_freeze_count;
  }

  const updatedUser = db.updateUser(userId, updateData);
  res.json({ user: updatedUser });
});

// 2. УПРАВЛЕНИЕ НАВЫКАМИ (HABITS)

// Список привычек пользователя
app.get("/api/habits", authenticateToken, (req, res) => {
  const habits = db.getHabits((req as any).user.id);
  res.json({ habits });
});

// Добавление новой привычки (пользовательской или из каталога)
app.post("/api/habits", authenticateToken, (req, res) => {
  const userId = (req as any).user.id;
  const { title, category, description, microstep_title, difficulty_level, reminder_time, reminder_frequency } = req.body;

  if (!title || !description || !microstep_title) {
    res.status(400).json({ error: "Поля Название, Описание и Микрошаг обязательны к заполнению" });
    return;
  }

  const newHabit = db.createHabit(userId, {
    title,
    category: category || "Другое",
    description,
    microstep_title,
    difficulty_level: difficulty_level || "micro",
    ...(reminder_time !== undefined && { reminder_time }),
    ...(reminder_frequency !== undefined && { reminder_frequency }),
  });

  res.status(201).json({ habit: newHabit });
});

// Обновление конкретной привычки (изменение параметров, удаление/сброс, изменение сложности)
app.put("/api/habits/:id", authenticateToken, (req, res) => {
  const habitId = req.params.id;
  const habit = db.getHabit(habitId);

  if (!habit || habit.user_id !== (req as any).user.id) {
    res.status(404).json({ error: "Привычка не найдена" });
    return;
  }

  const { title, category, description, microstep_title, difficulty_level, streak_days, status, is_frozen, reminder_time, reminder_frequency } = req.body;

  const updated = db.updateHabit(habitId, {
    ...(title !== undefined && { title }),
    ...(category !== undefined && { category }),
    ...(description !== undefined && { description }),
    ...(microstep_title !== undefined && { microstep_title }),
    ...(difficulty_level !== undefined && { difficulty_level }),
    ...(streak_days !== undefined && { streak_days }),
    ...(status !== undefined && { status }),
    ...(is_frozen !== undefined && { is_frozen }),
    ...(reminder_time !== undefined && { reminder_time }),
    ...(reminder_frequency !== undefined && { reminder_frequency })
  });

  res.json({ habit: updated });
});

// Удаление привычки
app.delete("/api/habits/:id", authenticateToken, (req, res) => {
  const habitId = req.params.id;
  const habit = db.getHabit(habitId);

  if (!habit || habit.user_id !== (req as any).user.id) {
    res.status(404).json({ error: "Привычка не найдена" });
    return;
  }

  db.deleteHabit(habitId);
  res.json({ success: true, message: "Привычка успешно удалена" });
});

// Логирование выполнения / заморозки привычки
app.post("/api/habits/:id/log", authenticateToken, (req, res) => {
  const userId = (req as any).user.id;
  const habitId = req.params.id;
  const { status, user_stress_level, user_motivation, date } = req.body;

  if (!status || !['completed', 'frozen'].includes(status)) {
    res.status(400).json({ error: "Недопустимый статус лога習慣" });
    return;
  }

  const targetDate = date || new Date().toISOString().split('T')[0];
  const habit = db.getHabit(habitId);

  if (!habit || habit.user_id !== userId) {
    res.status(404).json({ error: "Привычка не найдена" });
    return;
  }

  // Проверка на баланс заморозок в случае применения льготного периода
  if (status === 'frozen' && (req as any).user.streak_freeze_count <= 0) {
    res.status(400).json({ error: "Недостаточно жетонов заморозки привычек. Накапливайте их при повышении уровней!" });
    return;
  }

  const result = db.logHabitActivity(userId, habitId, {
    status,
    user_stress_level: Number(user_stress_level || 1),
    user_motivation: Number(user_motivation || 5),
    date: targetDate
  });

  if (!result) {
    res.status(500).json({ error: "Не удалось сохранить активность" });
    return;
  }

  res.json({
    message: status === 'completed' ? "Успешное выполнение!" : "День заморожен для нейтрализации стресса",
    user: result.user,
    habit: result.habit,
    log: result.log
  });
});

// 3. ДОСТИЖЕНИЯ И РЕКОМЕНДАЦИИ

// Список достижений
app.get("/api/achievements", authenticateToken, (req, res) => {
  const achievements = db.getAchievements((req as any).user.id);
  res.json({ achievements });
});

// Список ИИ-рекомендаций
app.get("/api/ai/recommendations", authenticateToken, (req, res) => {
  const recommendations = db.getRecommendations((req as any).user.id);
  res.json({ recommendations });
});

// Список ежедневных логов для графиков
app.get("/api/logs", authenticateToken, (req, res) => {
  const logs = db.getLogs((req as any).user.id);
  res.json({ logs });
});

// КАТАЛОГ ШАБЛОНОВ ПРИВЫЧЕК
app.get("/api/catalog", (req, res) => {
  res.json({ catalog: DEFAULT_HABITS_CATALOG });
});

/**
 * ИНТЕЛЛЕКТУАЛЬНАЯ АДАПТАЦИЯ (GEMINI API)
 * Самая продвинутая функция Sprout: анализирует статистику выполнения привычек, стресс и мотивацию.
 * В случае высоких перегрузок Gemini переводит привычки в режим "микрошагов", чтобы поддержать
 * дофаминовую петлю и спасти психологическое здоровье пользователя от жестких срывов.
 */
app.post("/api/ai/analyze-and-adapt", authenticateToken, async (req, res) => {
  const userId = (req as any).user.id;
  const user = (req as any).user;
  
  const habits = db.getHabits(userId);
  const logs = db.getLogs(userId);
  const recentLogs = logs.slice(-10); // Анализ последних 10 записей для выявления упадка мотивации

  // Расчет средних показателей психологического статуса
  let avgStress = 1.0;
  let avgMotivation = 5.0;
  
  if (recentLogs.length > 0) {
    avgStress = recentLogs.reduce((sum, l) => sum + l.user_stress_level, 0) / recentLogs.length;
    avgMotivation = recentLogs.reduce((sum, l) => sum + l.user_motivation, 0) / recentLogs.length;
  }

  // Формулирование контекстного запроса к Gemini
  const habitsContext = habits.map(h => 
    `- "${h.title}" (Сложность: ${h.difficulty_level}, Статус: ${h.status}, Текущая серия: ${h.streak_days}дн, Микрошаг: "${h.microstep_title}")`
  ).join('\n');

  const systemMessage = `Вы — ИИ-ассистент в эргономичном приложении привычек Sprout. 
Ваша задача — проанализировать психологическую загруженность пользователя, дать заботливую, научно выверенную психологическую оценку 
с позиции поведенческих моделей Б.Дж. Фогга (Tiny Habits) и Джеймса Клира (Atomic Habits), составить короткую душевную рекомендацию
и мягко принять решение об адаптивном снижении сложности задач.

Текущий психологический фон пользователя:
- Средний уровень стресса пользователя (1-5, где 5 - жесткое выгорание): ${avgStress.toFixed(1)}
- Средний уровень мотивации пользователя (1-5, где 1 - нет сил делать что-либо): ${avgMotivation.toFixed(1)}

Список текущих навыков/привычек пользователя:
${habitsContext}

Если стресс повышенный (> 3.0) или мотивация понижена (< 3.0), рекомендуется СНИЗИТЬ сложность привычек до "micro" или "easy",
потому что согласно модели Фогга (B=MAP) при падении мотивации мы обязаны экспоненциально упрощать поведение (повышать Ability), иначе привычка сломается.

Отправьте ответ строго в формате JSON со следующими полями:
{
  "recommendation_text": "Заботливое письмо поддержки на русском языке (2-3 предложения), объясняющее психологическое состояние пользователя и важность бережного отношения к себе.",
  "suggested_action": "suggest_microsteps" (при высоком стрессе/низкой мотивации), "maintain" (если все стабильно) или "escalate" (если стресс <2.0 и мотивация высока, можно усложнить!),
  "motivational_quote": "Мощная, но не навязчивая мотивирующая психологическая фраза дня на русском языке."
}`;

  try {
    // Вызываем модель gemini-3.5-flash в соответствии с инструкциями, используя JSON-схему
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: "Проведи интеллектуальный анализ поведенческого давления пользователя и создай адаптивные инструкции.",
      config: {
        systemInstruction: systemMessage,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendation_text: { type: Type.STRING, description: "Психологическое письмо поддержки" },
            suggested_action: { type: Type.STRING, description: "Один из статусов: 'suggest_microsteps', 'maintain', 'escalate'" },
            motivational_quote: { type: Type.STRING, description: "Вдохновляющая фраза на русском языке" }
          },
          required: ["recommendation_text", "suggested_action", "motivational_quote"]
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error("Пустой ответ от API Gemini");
    }

    const jsonResult = JSON.parse(resultText.trim());
    
    // Применяем адаптацию сложности автоматически в БД, если ИИ принял решение снизить когнитивное давление!
    const updatedHabits: Habit[] = [];
    if (jsonResult.suggested_action === "suggest_microsteps") {
      habits.forEach(h => {
        if (h.difficulty_level !== 'micro' && h.difficulty_level !== 'easy') {
          const updated = db.updateHabit(h.id, { difficulty_level: 'micro' });
          if (updated) updatedHabits.push(updated);
        }
      });
    } else if (jsonResult.suggested_action === "escalate") {
      // Предлагаем повысить сложность для активного роста до уровня normal
      habits.forEach(h => {
        if (h.difficulty_level === 'micro') {
          const updated = db.updateHabit(h.id, { difficulty_level: 'easy' });
          if (updated) updatedHabits.push(updated);
        } else if (h.difficulty_level === 'easy') {
          const updated = db.updateHabit(h.id, { difficulty_level: 'medium' });
          if (updated) updatedHabits.push(updated);
        }
      });
    }

    // Сохраняем рекомендацию в архив пользователя
    const savedRec = db.saveRecommendation(userId, {
      recommendation_text: jsonResult.recommendation_text,
      suggested_action: jsonResult.suggested_action,
      motivational_quote: jsonResult.motivational_quote
    });

    res.json({
      recommendation: savedRec,
      habitsAdapted: updatedHabits.length > 0,
      adaptedCount: updatedHabits.length,
      currentAction: jsonResult.suggested_action,
    });

  } catch (error: any) {
    console.error("Ошибка при ИИ-интеграции Gemini:", error);
    
    // Мягкий откат к базовым правилам при отсутствии ключа или сбое интернета (эргономичная надежность)
    const fallbackQuote = "Маленькие шаги ведут к большим изменениям. Не вините себя за дни затишья — это часть пути.";
    let fallbackAction: 'suggest_microsteps' | 'maintain' = 'maintain';
    let fallbackText = "Мы отслеживаем вашу активность. Показатели стабильны, продолжайте двигаться в удобном для вас ритме.";
    
    if (avgStress > 3.0 || avgMotivation < 3.0) {
      fallbackAction = "suggest_microsteps";
      fallbackText = "Мы зафиксировали повышенный уровень когнитивного давления или упадка сил. В целях психологической адаптации мы автоматически перевели ваши привычки в щадящий режим 'микрошагов' — это спасет вашу серию без чувства вины!";
      
      // Автоматическая адаптация при оффлайн-сбое
      habits.forEach(h => {
        if (h.difficulty_level !== 'micro') {
          db.updateHabit(h.id, { difficulty_level: 'micro' });
        }
      });
    }

    const savedRec = db.saveRecommendation(userId, {
      recommendation_text: fallbackText,
      suggested_action: fallbackAction,
      motivational_quote: fallbackQuote
    });

    res.json({
      recommendation: savedRec,
      habitsAdapted: fallbackAction === "suggest_microsteps",
      adaptedCount: habits.length,
      currentAction: fallbackAction,
      note: "Используются эргономичные оффлайн-алгоритмы адаптации"
    });
  }
});

// 4. ДЕКОМПОЗИЦИЯ ЦЕЛЕЙ С ПОМОЩЬЮ ИИ
app.post("/api/ai/breakdown-goal", authenticateToken, async (req, res) => {
  const { goal, category } = req.body;
  if (!goal || goal.trim() === '') {
    res.status(400).json({ error: "Описание долгосрочной цели не может быть пустым" });
    return;
  }
  
  const systemInstruction = `Вы — ИИ-ассистент в приложении Sprout. Ваша цель — помочь пользователю декомпозировать его крупную долгосрочную цель на 3-4 адаптивных, вдохновляющих и крайне простых в реализации микропривычки по методологии Tiny Habits Б.Дж. Фогга и Джеймса Клира. 
Каждая привычка должна содержать конкретный микрошаг (microstep) — микродействие, которое можно выполнить менее чем за 2 минуты (например, прочитать 1 строчку, положить коврик на пол, сделать 1 глоток, открыть файл). Это снижает когнитивное сопротивление мозга.
Предоставьте ответ строго на русском языке в формате структуры JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Декомпозируй крупную цель пользователя: "${goal}" в категории "${category || 'Другое'}". Разбей её на 3-4 маленьких, ультра-простых привычки.`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            habits: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "Краткое привлекательное название привычки по-русски" },
                  category: { type: Type.STRING, description: "Подходящая категория (например: Здоровье, Спорт, Психология, Учеба, Работа, Промец, Душа)" },
                  description: { type: Type.STRING, description: "Описание того, зачем нужна эта привычка и как она помогает двигаться к цели" },
                  microstep_title: { type: Type.STRING, description: "Минимальный стартовый микрошаг (действие до 2 минут)" },
                  difficulty_level: { type: Type.STRING, description: "Уровень сложности, строго один из: 'micro', 'easy'" }
                },
                required: ["title", "category", "description", "microstep_title", "difficulty_level"]
              }
            },
            explanation: { type: Type.STRING, description: "Заботливое микронапутствие, связывающее эти микрошаги с достижением долгосрочной цели" }
          },
          required: ["habits", "explanation"]
        }
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Пустой ответ от Gemini");
    }

    const data = JSON.parse(text);
    res.json(data);
  } catch (error: any) {
    console.error("Ошибка при разбивке целей ИИ:", error);
    res.status(500).json({ error: "Не удалось декомпозировать цель с помощью ИИ. Пожалуйста, попробуйте еще раз." });
  }
});


// ================= VITE ДЖЕНТЛЬМЕНСКАЯ НАСТРОЙКА =================

async function startServer() {
  // Настройка Vite middleware в режиме разработки
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // В продакшене отдаем скомпилированный билд из папки dist
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Sprout Server] Сервер запущен на порту ${PORT}`);
  });
}

startServer();
