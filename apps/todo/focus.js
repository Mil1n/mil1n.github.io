import { clockText, dueReminders, newTimer, reminderAt, secondsLeft, toggleTimer } from './planner.js';
import { read, write } from './storage.js';
import { $ } from './render.js';

export function setupFocus(store, message, checkDay) {
  let timer = read('todo.v4.timer', newTimer());
  let minutes = read('todo.v4.minutes', -1);
  let lastCheck = 0;
  $('reminder').value = minutes;
  $('reminder').onchange = event => {
    minutes = Number(event.target.value);
    write('todo.v4.minutes', minutes);
    lastCheck = 0;
    tick();
  };
  $('notify').onclick = async () => {
    if (!('Notification' in window)) return message('Системные уведомления здесь недоступны.');
    try {
      const allowed = await Notification.requestPermission() === 'granted';
      message(allowed ? 'Уведомления разрешены' : 'Уведомления отключены в браузере');
    } catch {
      message('Не удалось запросить разрешение на уведомления.');
    }
  };

  async function notify(text) {
    message(text);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const options = { body: text, icon: './icon.svg' };
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration?.active) await registration.showNotification('To-Do', options);
      else new Notification('To-Do', options);
    } catch {
      // The in-app alert is still visible on platforms without notification support.
    }
  }

  function setTimer(next) {
    timer = next;
    write('todo.v4.timer', timer);
    displayTimer();
  }

  function displayTimer() {
    const text = clockText(secondsLeft(timer));
    $('digits').textContent = text;
    $('focus-status').textContent = timer.ends || timer.remaining !== newTimer(timer.mode).remaining ? text : 'Фокус';
    $('focus').classList.toggle('running', !!timer.ends);
    $('run').textContent = timer.ends ? 'Пауза' : 'Старт';
    for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.mode === timer.mode);
  }

  $('focus').onclick = () => {
    const select = $('timer-task');
    select.replaceChildren(new Option('Без привязки', ''));
    for (const task of store.data.tasks) {
      if (!task.completed) select.add(new Option(task.title, task.id));
    }
    select.value = timer.taskId;
    if (select.selectedIndex < 0) select.value = '';
    displayTimer();
    $('timer').showModal();
  };
  $('timer-task').onchange = event => setTimer({ ...timer, taskId: event.target.value });
  $('run').onclick = () => setTimer(toggleTimer(timer));
  $('mode').onclick = event => {
    const mode = event.target.dataset.mode;
    if (mode && mode !== timer.mode) setTimer(newTimer(mode, timer.taskId));
  };
  $('reset-timer').onclick = () => setTimer(newTimer(timer.mode, timer.taskId));

  function tick() {
    if (timer.ends && secondsLeft(timer) === 0) {
      const focus = timer.mode === 'focus';
      const title = store.data.tasks.find(t => t.id === timer.taskId)?.title;
      setTimer(newTimer(focus ? 'break' : 'focus', timer.taskId));
      notify((focus ? 'Время отдохнуть' : 'Перерыв окончен') + (title ? ' · ' + title : ''));
    }
    if (timer.ends) displayTimer();
    checkDay();
    if (minutes < 0 || Date.now() - lastCheck < 10000) return;
    lastCheck = Date.now();
    const notified = read('todo.v4.notified', {});
    const due = dueReminders(store.data.tasks, notified, lastCheck, minutes);
    if (!due.length) return;
    const recent = new Map(Object.entries(notified).filter(([, time]) => lastCheck - time < 86400000));
    for (const task of due) recent.set(task.id, reminderAt(task, minutes));
    write('todo.v4.notified', Object.fromEntries(recent));
    notify('Напоминание · ' + due.map(t => t.title).join(', '));
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  displayTimer();
  tick();
  setInterval(tick, 1000);
}
