/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Вспомогательный класс для категоризации ошибок и предоставления 
 * интуитивно понятных и понятных пользователю подсказок (в соответствии с эргономическим заданием).
 */

export interface CategorizedError {
  type: 'network' | 'auth' | 'server' | 'validation' | 'unknown';
  title: string;
  message: string;
  originalError?: any;
}

/**
 * Обрабатывает ответ от внешней серверной службы. 
 * Если ответ успешный (ok), возвращает разобранный JSON. 
 * В случае провала генерирует строго типизированную ошибку CategorizedError.
 */
export async function processResponse(response: Response): Promise<any> {
  if (response.ok) {
    return await response.json();
  }

  let errorMessage = '';
  try {
    const data = await response.json();
    if (data && data.error) {
      errorMessage = data.error;
    }
  } catch (e) {
    // Безопасный игнор в случае отсутствия валидного JSON в теле ответа
  }

  const status = response.status;
  
  if (status === 401 || status === 403) {
    const err: CategorizedError = {
      type: 'auth',
      title: 'Требуется авторизация',
      message: 'Ваша сессия устарела или прекращена по соображениям безопасности. Пожалуйста, выполните вход в систему заново.',
      originalError: new Error(errorMessage || 'Сессия недействительна')
    };
    throw err;
  }
  
  if (status === 400) {
    const err: CategorizedError = {
      type: 'validation',
      title: 'Ошибка отправки данных',
      message: errorMessage || 'Пожалуйста, проверьте корректность заполнения полей ввода и попробуйте отправить заново.',
      originalError: new Error(errorMessage)
    };
    throw err;
  }
  
  if (status >= 500) {
    const err: CategorizedError = {
      type: 'server',
      title: `Внутренний сбой сервера (${status})`,
      message: 'Сервер Sprout испытывает временные технические трудности. Мы уже восстанавливаем систему, попробуйте повторить действие через пару минут.',
      originalError: new Error(errorMessage || `Server returned ${status}`)
    };
    throw err;
  }

  const err: CategorizedError = {
    type: 'unknown',
    title: 'Веб-ошибка соединения',
    message: errorMessage || 'Приложение Sprout получило некорректный ответ при обращении по API. Пожалуйста, обновите страницу.',
    originalError: new Error(errorMessage)
  };
  throw err;
}

/**
 * Преобразует любую ошибку (включая ошибки сетевого сбоя TypeError) в CategorizedError.
 */
export function handleFetchError(error: any): CategorizedError {
  if (error && typeof error === 'object' && 'type' in error && 'title' in error && 'message' in error) {
    return error as CategorizedError;
  }

  // Является ли это сетевым сбоем (например, сервер недоступен, нет интернета)
  const isNetwork = 
    !navigator.onLine || 
    error instanceof TypeError || 
    (error?.message && error.message.toLowerCase().includes('failed to fetch')) ||
    (error?.message && error.message.toLowerCase().includes('networkerror'));

  if (isNetwork) {
    return {
      type: 'network',
      title: 'Проблема с сетевым соединением',
      message: 'Не удалось связаться с сервером. Проверьте подключение к Wi-Fi/интернету, а также стабильность вашего веб-браузера.',
      originalError: error
    };
  }

  return {
    type: 'unknown',
    title: 'Непредвиденная ситуация',
    message: error?.message || 'Произошел конфликт при синхронизации данных. Рекомендуется обновить страницу приложения.',
    originalError: error
  };
}
