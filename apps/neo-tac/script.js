(() => {
  const $ = id => document.getElementById(id);
  const p = Profile.load();
  const t = key => Locale(key, p.lang);
  const { button, icon } = UI;
  const dialog = $('dialog');
  const app = { p, t, g: null, focus: 0, pending: '', room: null, qr: '', practice: false };
  let roundStart, turnStart, pauseStart, botTimer, replayTimer, toastTimer, review;
  let pausedMatch, audio, screen = '', connection = false;
  const save = () => { if (!Profile.save(p)) toast(t('storage')); };

  function toast(message) {
    (dialog.open ? dialog : document.body).appendChild($('toast'));
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
  }

  function sound(win = false) {
    if (!p.sound || !window.AudioContext) return;
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const frequencies = win ? [523, 659, 784, 1047] : [app.g.turn === 'O' ? 510 : 392];
    frequencies.forEach((f, index) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const at = audio.currentTime + 0.075 * index;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, at);
      gain.gain.setValueAtTime(0.055, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.23);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.24);
    });
  }

  function celebrate() {
    if (!p.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = $('board').getBoundingClientRect();
    for (let n = 0; n < 52; n++) {
      const part = document.createElement('i');
      const radians = Math.random() * Math.PI * 2;
      const speed = 180 + Math.random() * 260;
      part.style.left = rect.left + rect.width / 2 + 'px';
      part.style.top = rect.top + rect.height / 2 + 'px';
      part.style.background = ['#77efff', '#ff64ce', '#a97aff', '#ffc64c'][n % 4];
      $('particles').appendChild(part);
      const frames = Array.from({ length: 17 }, (_, i) => {
        const a = i / 16;
        const x = speed * Math.cos(radians) * a;
        const y = (speed * Math.sin(radians) - 170) * a + 460 * a * a;
        return { transform: `translate(${x}px, ${y}px) rotate(${720 * a}deg)`, opacity: Math.min(1, (1 - a) * 3) };
      });
      part.animate(frames, 1150).onfinish = () => part.remove();
    }
  }

  function render() {
    const { round, g, room, ready } = app;
    document.documentElement.lang = p.lang;
    document.title = p.lang === 'ru' ? 'NeoTac · Крестики-нолики' : 'NeoTac · Tic-Tac-Toe';
    document.body.dataset.theme = p.theme;
    document.body.dataset.skin = p.skin;
    document.body.classList.toggle('still', !p.motion);
    $('bar').innerHTML = Arena.header(p, t);
    $('modes').innerHTML = Arena.modes(round.mode, t, !!room);
    $('options').innerHTML = Arena.options(app);
    $('quick').innerHTML = room
      ? button('invite', icon('online', 17) + room.code) + button('rules', icon('info', 17) + t('rules'))
      : button('modes', icon(round.mode, 17) + t(round.mode) + icon('down', 14)) +
        button('options', icon('sliders', 17) + t('options'));
    $('score').innerHTML = Arena.score(app);
    $('status').innerHTML = Arena.status(app);
    $('controls').innerHTML = Arena.controls(app);
    const keyboard = $('board').contains(document.activeElement);
    const locked = !canMove();
    if (!locked && !Rules.canPlay(g, app.focus, app.power)) app.focus = Rules.moves(g, app.power)[0] ?? 0;
    $('board').setAttribute('aria-label', t('board'));
    $('board').innerHTML = Arena.board(g, p, t, { ...app, locked });
    if (!ready) {
      $('board').insertAdjacentHTML('beforeend', `<div class="start-layer">
        <p>${t(g.mode + 'Info')}</p>${button('start', icon('play') + t('ready'), '', 'btn primary')}</div>`);
    }
    if (keyboard) focusCell();
    clocks();
  }

  function clocks() {
    const { g } = app;
    if (!g || !app.ready || g.winner || !g.clocks[g.turn] || screen) return;
    const elapsed = Math.max(0, Math.round(performance.now() - turnStart));
    if (Rules.expired(g, elapsed)) {
      app.g = Rules.finish(g, Rules.other(g.turn), 'timeout');
      finish();
      render();
      return;
    }
    const timer = document.querySelector(`[data-clock="${g.turn}"]`);
    if (timer) {
      const left = UI.time(g.clocks[g.turn] - elapsed);
      timer.textContent = left + t('seconds');
      timer.classList.toggle('danger', left <= 5);
    }
  }

  function begin(initial, practice = false) {
    clearTimeout(botTimer);
    const g = initial || Rules.start(p.mode, { seconds: p.timerLength });
    const daily = g.mode === 'daily', survival = g.mode === 'survival';
    if (!practice) pausedMatch = null;
    const difficulty = daily ? 'master' : survival ? 'survival' : p.difficulty;
    app.round = {
      initial: g, mode: g.mode, moves: [], day: Rules.dateKey(), player: 'X',
      opponent: practice ? 'human' : daily || survival ? 'ai' : p.opponent,
      difficulty, personality: daily || survival ? 'balanced' : p.personality,
    };
    Object.assign(app, {
      g, practice, focus: 0, xp: 0, power: '', hint: null, room: null, qr: '', pending: '',
      ready: practice || !['timed', 'blitz'].includes(g.mode),
    });
    roundStart = turnStart = performance.now();
    render();
  }

  function canMove() {
    const { g, round, room, ready, pending } = app;
    if (g.winner || !ready || pending) return false;
    if (room && (room.ended || !room.players.X.connected || !room.players.O?.connected)) return false;
    return round.opponent === 'human' || g.turn === round.player;
  }

  function scheduleBot() {
    clearTimeout(botTimer);
    const { g, round } = app;
    if (screen || !app.ready || g.winner || g.turn !== 'O' || round.opponent !== 'ai') return;
    botTimer = setTimeout(() => {
      const level = round.difficulty === 'survival' ? Coach.survivalDifficulty(p.survival) : round.difficulty;
      const action = Coach.choose(g, level, round.personality, p.scores);
      if (action) move(action.i, action.power);
    }, 450);
  }

  function move(i, power = '') {
    const { g, round } = app;
    const elapsed = Math.max(0, Math.round(performance.now() - turnStart));
    const action = { i, power, elapsed, player: g.turn };
    const next = Rules.play(g, action);
    if (!next) return;
    if (next.reason !== 'timeout') round.moves.push(action);
    app.g = next;
    turnStart = performance.now();
    app.hint = null;
    app.power = '';
    if (p.vibration && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12);
    if (next.winner) finish();
    else sound();
    render();
    scheduleBot();
  }

  function finish() {
    const { g, round, room } = app;
    app.hint = null;
    app.power = '';
    if (!app.practice) {
      const entry = {
        ...round, winner: g.winner, reason: g.reason, at: Date.now(),
        remaining: g.clocks[round.player], duration: Math.max(1, Math.round((performance.now() - roundStart) / 1000)),
        onlineId: room ? room.code + '-' + room.round : undefined,
      };
      if (!room || !p.history.some(e => e.onlineId === entry.onlineId)) {
        app.xp = Profile.record(p, entry);
        save();
        if (g.winner !== 'draw' && (round.opponent === 'human' || round.player === g.winner)) celebrate();
        sound(g.winner !== 'draw');
      }
    }
  }

  function hint() {
    if (!canMove() || app.room) return;
    app.hint = Coach.analyse(app.g)[0];
    app.power = app.hint?.power || '';
    render();
  }

  function open(id, html) {
    if (screen === 'grand' && id !== 'grand') GrandArena.unmount();
    if (!screen) {
      pauseStart = performance.now();
      clearTimeout(botTimer);
    }
    screen = id;
    const oldScroll = dialog.querySelector('.modal-body')?.scrollTop || 0;
    document.body.appendChild($('toast'));
    dialog.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    else if (screen === 'review') dialog.querySelector('.modal-body').scrollTop = oldScroll;
  }

  function close() {
    if (!screen) return;
    clearInterval(replayTimer);
    if (screen === 'grand') GrandArena.unmount();
    if (connection) { Online.close(); connection = false; app.pending = ''; }
    screen = '';
    dialog.close();
    if (!app.room) {
      const delta = performance.now() - pauseStart;
      turnStart += delta;
      roundStart += delta;
    }
    render();
    scheduleBot();
  }

  function showGrand(tab = 'campaign') {
    // Local rounds are paused by open(); online games must not be disrupted.
    if (app.room || connection) {
      toast(p.lang === 'en' ? 'Leave the online room before opening Grand Arena.' : 'Выйдите из онлайн-комнаты перед открытием Grand Arena.');
      return;
    }
    open('grand', Menus.modal('Grand Arena', '<div id="ga-host"></div>', t, 'cup'));
    GrandArena.mount(dialog, p, tab);
  }

  function showReview(index = 0) {
    const entry = p.history[index];
    if (!entry?.initial) return;
    clearInterval(replayTimer);
    review = { entry, step: 0, running: false, analysis: Coach.review(entry) };
    open('review', Menus.review(app, review));
  }

  function step(n, running = false) {
    review.step = Math.max(0, Math.min(n, review.entry.moves.length));
    review.running = running && review.step < review.entry.moves.length;
    if (!review.running) clearInterval(replayTimer);
    open('review', Menus.review(app, review));
  }

  function leave() {
    if (app.room && !app.g.winner && app.g.ply && !app.room.ended && !confirm(t('leavePrompt'))) return;
    Online.close();
    close();
    begin();
  }

  async function lobby(code = '', error = '') {
    if (app.room) return invite();
    open('online', Menus.online(app, code, error));
    try {
      const response = await fetch('/api/leaders', { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const list = await response.json();
      if ($('leaders')) $('leaders').innerHTML = Menus.leaders(list, t);
    } catch { if ($('leaders')) $('leaders').textContent = t('offline'); }
  }

  function invite() {
    open('invite', Menus.modal(t('invite'), Arena.options(app), t, 'online'));
  }

  function receive(room) {
    const first = !app.room || app.room.round !== room.round;
    if (first) {
      connection = false;
      close();
      clearTimeout(botTimer);
      app.round = {
        mode: 'online', initial: Rules.start('classic', { first: room.first }), player: room.side,
        opponent: 'online', day: Rules.dateKey(),
      };
      Object.assign(app, { practice: false, ready: true, power: '', hint: null, xp: 0 });
      roundStart = performance.now();
    }
    if (!first && room.game.ply > app.g.ply && !room.game.winner) sound();
    const joined = room.players.O && !app.room?.players.O;
    if (joined && !room.moves.length) roundStart = performance.now();
    Object.assign(app, { room, g: room.game, pending: '' });
    app.round.moves = room.moves;
    if (room.game.winner) finish();
    if (joined && screen === 'invite') close();
    if (room.ended) {
      if (screen === 'invite') close();
      toast(t('left'));
    }
    render();
    if (!room.players.O && !room.ended && first) invite();
  }

  function connect(type, code = '') {
    if (connection) return;
    connection = true;
    Online.open(type, code, p.name || t('player'), p.avatar, {
      state: receive,
      reaction: toast,
      status(key) {
        if (key === 'invalid' || key === 'waiting') return toast(t(key));
        app.pending = key;
        if ($('network')) $('network').textContent = t(key);
        else render();
      },
      qr(url) {
        app.qr = url;
        if (screen === 'invite') invite();
        render();
      },
      error(key) {
        connection = false;
        app.pending = '';
        if (app.room) { close(); begin(); }
        lobby(code, key);
      },
    });
  }

  function showMobile(section) {
    const content = section === 'modes'
      ? Arena.modes(app.round.mode, t, false) + button('mode', icon('daily') + t('daily') + ' · +5 XP', 'daily', 'btn')
      : Arena.options(app);
    open(section, Menus.modal(t(section), content, t, section === 'modes' ? 'grid' : 'sliders'));
  }

  function changeMatch(key, value) {
    if (app.room) return;
    close();
    p[key] = value;
    Profile.resetMatch(p);
    save();
    begin();
  }

  async function copy(what) {
    const code = app.room.code;
    const value = what === 'code' ? code : location.origin + '/?room=' + code;
    try { await navigator.clipboard.writeText(value); toast(t('copy')); }
    catch { prompt(t(what), value); }
  }

  const handlers = {
    home: close, game: close, close, grand: () => showGrand(),
    mode: id => changeMatch('mode', id),
    opponent: id => { const mobile = screen === 'options'; changeMatch('opponent', id); if (mobile) showMobile('options'); },
    modes: () => showMobile('modes'), options: () => showMobile('options'),
    sound: () => { p.sound = !p.sound; sound(); save(); render(); },
    settings: () => open('settings', Menus.settings(app)),
    profile: () => open('profile', Menus.profile(app)),
    tab: tab => open('profile', Menus.profile(app, tab)),
    style: value => {
      const [key, id] = value.split('.');
      if (p.xp < Profile.unlocks[key][id]) return;
      p[key] = id;
      save(); render(); handlers.tab('style');
    },
    symbols: pair => {
      p.symbols = [...pair]; save(); render();
      if (screen === 'options') showMobile('options');
    },
    rules: () => open('rules', Menus.modal(t(app.round.mode), `<p>${t(app.round.mode + 'Info')}</p>`, t, app.round.mode)),
    cell: value => {
      const i = Number(value);
      if (!canMove() || !Rules.canPlay(app.g, i, app.power)) return;
      app.focus = i;
      if (app.room) Online.send({ type: 'move', i, ply: app.g.ply, round: app.room.round });
      else move(i, app.power);
    },
    power: power => {
      if (!canMove()) return;
      app.power = app.power === power ? '' : power;
      app.hint = null;
      render();
    },
    start: () => { app.ready = true; roundStart = turnStart = performance.now(); render(); },
    restart: () => begin(),
    match: () => { Profile.resetMatch(p); save(); begin(); },
    hint,
    review: value => showReview(Number(value)),
    step: value => step(Number(value)),
    auto: () => {
      if (review.running) return step(review.step);
      step(review.step >= review.entry.moves.length ? 0 : review.step, true);
      if (review.running) replayTimer = setInterval(() => step(review.step + 1, true), 650);
    },
    branch: () => {
      const g = Rules.position(review.entry, review.step);
      close();
      if (!app.practice) pausedMatch = { state: { ...app }, at: performance.now(), turnStart, roundStart };
      begin(g, true);
    },
    trainHere: () => {
      if (app.room || app.practice || !app.ready || app.g.winner || ['timed','blitz'].includes(app.g.mode) || !canMove()) return;
      clearTimeout(botTimer);
      pausedMatch = { state: { ...app }, at: performance.now(), turnStart, roundStart };
      begin(app.g, true);
    },
    undoPractice: () => {
      if (!app.practice || !app.round.moves.length) return;
      app.round.moves.pop();
      app.g = Rules.position(app.round, app.round.moves.length);
      app.power = '';
      app.hint = null;
      turnStart = performance.now();
      render();
    },
    exitPractice: () => {
      const elapsed = performance.now() - pausedMatch.at;
      Object.assign(app, pausedMatch.state);
      turnStart = pausedMatch.turnStart + elapsed;
      roundStart = pausedMatch.roundStart + elapsed;
      pausedMatch = null;
      render();
      scheduleBot();
    },
    online: () => lobby(), invite, leave, copy,
    create: () => connect('create'),
    again: () => Online.send({ type: 'again', round: app.room.round }),
    reactions: () => open('reactions', Menus.modal(t('reactions'),
      `<div class="segment">${['🔥', '🤖', '😮', 'GG'].map(v => button('reaction', v, v)).join('')}</div>`, t, 'smile')),
    reaction: value => { close(); Online.send({ type: 'reaction', value }); toast(value); },
    reset: () => {
      if (app.room || !confirm(t('resetConfirm'))) return;
      close();
      Object.assign(p, Profile.fresh(), { lang: p.lang, name: p.name });
      save(); begin();
    },
  };

  document.addEventListener('click', event => {
    const target = event.target.closest('[data-act]');
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
    if (screen === 'grand' && dialog.contains(target) && target.dataset.act !== 'close') return;
    event.preventDefault();
    handlers[target.dataset.act]?.(target.dataset.value);
  });
  document.addEventListener('input', event => {
    if (screen === 'grand') return;
    if (event.target.id === 'name') {
      p.name = event.target.value.trim().slice(0, 20);
      save();
    }
  });
  document.addEventListener('change', event => {
    if (screen === 'grand') return;
    const el = event.target, key = el.dataset.choice;
    if (!key) return;
    const value = el.type === 'checkbox' ? el.checked : el.value;
    if (['difficulty', 'timerLength', 'personality'].includes(key)) {
      const mobile = screen === 'options';
      changeMatch(key, key === 'timerLength' ? Number(value) : value);
      if (mobile) showMobile('options');
    } else {
      p[key] = value; save(); render();
      if (screen === 'settings' && key === 'lang') handlers.settings();
    }
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('submit', event => {
    event.preventDefault();
    if (screen === 'grand') return;
    connect('join', $('code').value.trim().toUpperCase());
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
    }
  });

  function focusCell() {
    const buttons = $('board').querySelectorAll('.cell');
    buttons.forEach((b, i) => { b.tabIndex = i === app.focus ? 0 : -1; });
    buttons[app.focus]?.focus({ preventScroll: true });
  }
  window.addEventListener('keydown', event => {
    if (screen || event.altKey || event.ctrlKey || event.metaKey || event.target.matches('input, select, textarea')) return;
    if (event.key.toLowerCase() === 'u' && app.practice) handlers.undoPractice();
    if (event.key.toLowerCase() === 'h') hint();
    if (event.key.toLowerCase() === 'r' && !app.room) showReview();
    if (!event.target.classList.contains('cell')) return;
    const size = Math.sqrt(app.g.board.length);
    const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: size, ArrowUp: -size }[event.key];
    if (!delta) return;
    event.preventDefault();
    const toGrid = i => size === 9 ? Math.floor(i / 27) * 27 + Math.floor(i % 9 / 3) * 9 + Math.floor(i % 27 / 9) * 3 + i % 3 : i;
    const index = toGrid(Number(event.target.dataset.value));
    app.focus = toGrid((index + delta + size * size) % (size * size));
    focusCell();
  });

  begin();
  setInterval(clocks, 100);
  const code = new URLSearchParams(location.search).get('room')?.toUpperCase();
  const previous = Online.previous();
  if (previous) connect('resume', previous);
  else if (code && /^[A-Z2-9]{6}$/.test(code)) lobby(code);
  if (code) history.replaceState(null, '', location.pathname);
  if (!previous && !code && location.hash.startsWith('#grand-puzzle=')) showGrand('workshop');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
