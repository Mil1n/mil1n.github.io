import { icon } from './icons.js';
export { icon };
export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => [...document.querySelectorAll(selector)];
export let english = false;
export function useLanguage(lang) {
  english = lang === 'en';
}
export const t = (ru, en) => (english ? en : ru);
export const locale = () => t('ru-RU', 'en-GB');
export const esc = (text) =>
  String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export function title(key) {
  const labels = {
    countdown: ['Таймер', 'Timer'],
    stopwatch: ['Секундомер', 'Stopwatch'],
    pomodoro: ['Pomodoro', 'Pomodoro'],
    interval: ['Интервалы', 'Intervals'],
    multi: ['Мульти', 'Multi'],
    scenario: ['Сценарий', 'Routine'],
    scenarios: ['Сценарии', 'Routines'],
    stats: ['Статистика', 'Statistics'],
    history: ['История', 'History'],
    studio: ['Studio', 'Studio'],
    focus: ['Фокус', 'Focus'],
    short: ['Короткий перерыв', 'Short break'],
    long: ['Длинный перерыв', 'Long break'],
    warmup: ['Разминка', 'Warm-up'],
    work: ['Работа', 'Work'],
    rest: ['Отдых', 'Rest'],
    cooldown: ['Заминка', 'Cool-down'],
    idle: ['Готов к старту', 'Ready'],
    running: ['Идёт отсчёт', 'Running'],
    paused: ['Пауза', 'Paused'],
    done: ['Завершено', 'Complete'],
    start: ['Старт', 'Start'],
    resume: ['Продолжить', 'Resume'],
    reset: ['Сброс', 'Reset'],
    edit: ['Изменить', 'Edit'],
    save: ['Сохранить', 'Save'],
    close: ['Закрыть', 'Close'],
    delete: ['Удалить', 'Delete'],
    add: ['Добавить', 'Add'],
    name: ['Название', 'Name'],
    minutes: ['Минуты', 'Minutes'],
    seconds: ['Секунды', 'Seconds'],
    min: ['мин', 'min'],
    settings: ['Настройки', 'Settings'],
    sound: ['Сигнал', 'Alarm'],
    classic: ['Классика', 'Classic'],
    soft: ['Мягкий', 'Soft'],
    alert: ['Будильник', 'Alarm'],
    silent: ['Без звука', 'Silent'],
    custom: ['Свой звук', 'My sound'],
    off: ['Выключен', 'Off'],
    rain: ['Дождь', 'Rain'],
    ocean: ['Океан', 'Ocean'],
    fire: ['Костёр', 'Campfire'],
    white: ['Белый шум', 'White noise'],
    tasks: ['Задачи', 'Tasks'],
    category: ['Категория', 'Category'],
    sessions: ['Сессии', 'Sessions'],
    goal: ['Цель на сегодня', 'Daily goal'],
    share: ['Поделиться', 'Share'],
    laps: ['Круги', 'Laps'],
    lap: ['Круг', 'Lap'],
    modeSettings: ['Настроить таймер', 'Configure timer'],
    focusBtn: ['На весь экран', 'Full screen'],
    pip: ['Плавающее окно', 'Picture-in-picture'],
    ambient: ['Фоновый звук', 'Soundscape'],
    export: ['Экспорт JSON', 'Export JSON'],
    import: ['Импорт JSON', 'Import JSON'],
    clear: ['Очистить историю', 'Clear history'],
    resetAll: ['Сбросить всё', 'Reset all'],
    shortcuts: ['Горячие клавиши', 'Keyboard shortcuts'],
    from: ['От', 'From'],
    to: ['До', 'To'],
    repeats: ['Повторения', 'Repeats'],
    back: ['Назад', 'Back']
  };
  return labels[key]?.[english ? 1 : 0] || key;
}

export function button(action, symbol, label, cls = 'icon', data = '', visible = false) {
  return `<button type="button" class="${cls}" data-action="${action}" ${data}
    title="${esc(label)}" aria-label="${esc(label)}">${symbol ? icon(symbol) : ''}${visible ? esc(label) : ''}</button>`;
}

export function options(items, selected, label = title) {
  return items
    .map((k) => `<option value="${esc(k)}" ${selected === k ? 'selected' : ''}>${esc(label(k))}</option>`)
    .join('');
}
export function duration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (!minutes && seconds) return Math.round(seconds) + t(' с', ' s');
  return (hours ? hours + t(' ч ', ' h ') : '') + (minutes % 60) + ' ' + title('min');
}
export const clock = (time) =>
  new Date(time).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

let toastId;
export function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastId);
  toastId = setTimeout(() => {
    node.hidden = true;
  }, 3500);
}

export function dialog(heading, content, action = '', submit = title('save'), cls = '') {
  const el = $('#dialog');
  el.className = cls;
  el.innerHTML = `<form id="modalForm" data-form="${action}">
    <div class="dialog-top"><h2 id="modalHeading">${esc(heading)}</h2>${button('close', 'close', title('close'))}</div>
    <div class="dialog-body">${content}</div>
    ${action ? `<div class="dialog-bottom"><button class="primary" type="submit">${esc(submit)}</button></div>` : ''}
  </form>`;
  el.setAttribute('aria-labelledby', 'modalHeading');
  if (!el.open) el.showModal();
}
