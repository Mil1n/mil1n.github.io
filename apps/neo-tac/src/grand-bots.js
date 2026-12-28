/* NeoTac Grand Arena — independent local Coach vs Coach spectator series. */
(function (rules, coach) {
  'use strict';
  const levels = ['rookie', 'balanced', 'adaptive', 'master'];
  const styles = ['balanced', 'attack', 'defense', 'chaos'];
  const speeds = [100, 350, 800, 1500];
  const MAX_GAMES = 20;
  const MAX_PLIES = 120;

  function pick(value, allowed, fallback) {
    return allowed.includes(value) ? value : fallback;
  }
  function options(input = {}) {
    const validGames = Number(input.games);
    return {
      mode: pick(input.mode, rules.modes, 'classic'),
      games: Number.isInteger(validGames) && validGames > 0 && validGames <= MAX_GAMES ? validGames : 5,
      X: { difficulty: pick(input.X?.difficulty, levels, 'master'), personality: pick(input.X?.personality, styles, 'balanced') },
      O: { difficulty: pick(input.O?.difficulty, levels, 'adaptive'), personality: pick(input.O?.personality, styles, 'attack') },
    };
  }
  function createSeries(input, chooser = coach.choose) {
    const config = options(input);
    let game, initial, moves, number;
    let score = { X: 0, O: 0, draw: 0 };
    let records = [];
    let error = '';
    function newMatch(n) {
      number = n;
      initial = rules.start(config.mode, { first: n % 2 ? 'X' : 'O', seconds: 60 });
      game = initial;
      moves = [];
    }
    newMatch(1);
    function done() { return Boolean(error) || records.length === config.games; }
    function snapshot() {
      return {
        config: { ...config, X: { ...config.X }, O: { ...config.O } },
        game, moves: moves.slice(), number, completed: records.length,
        score: { ...score }, records: records.slice(), done: done(), error,
        totalMoves: records.reduce((sum, record) => sum + record.moves.length, 0),
      };
    }
    function step() {
      if (done()) return snapshot();
      if (game.winner) newMatch(number + 1);
      try {
        if (game.ply >= MAX_PLIES) throw new Error('move-limit');
        const player = game.turn;
        const bot = config[player];
        // Adaptive difficulty expects X as the human and O as the bot in the base game.
        // For each virtual bot pass opponent/bot tallies in those respective roles.
        const action = chooser(game, bot.difficulty, bot.personality, { X: score[rules.other(player)], O: score[player] });
        if (!action || !rules.canPlay(game, action.i, action.power || '')) throw new Error('illegal-move');
        const move = { i: action.i, power: action.power || '', elapsed: 1000 };
        const next = rules.play(game, move);
        if (!next) throw new Error('illegal-transition');
        moves.push({ ...move, player });
        game = next;
        if (game.winner) {
          score = { ...score, [game.winner]: score[game.winner] + 1 };
          records = [...records, { number, first: initial.turn, initial, winner: game.winner, reason: game.reason, moves: moves.slice() }];
        }
      } catch (_) {
        // A bad AI action stops the series; never award a fabricated win or corrupt the board.
        error = 'move-error';
      }
      return snapshot();
    }
    return { step, snapshot };
  }

  function createController(series, onChange = () => {}, scheduler = globalThis) {
    let timer = null, running = false, disposed = false, delay = 350;
    function state() { return { ...series.snapshot(), running, disposed, delay }; }
    function notify() { const s = state(); onChange(s); return s; }
    function clear() { if (timer !== null) scheduler.clearTimeout(timer); timer = null; }
    function pause() { running = false; clear(); return notify(); }
    function tick() {
      timer = null;
      if (disposed || !running) return;
      const next = series.step();
      if (next.done) running = false;
      notify();
      schedule();
    }
    function schedule() {
      if (!disposed && running && !series.snapshot().done && timer === null) timer = scheduler.setTimeout(tick, delay);
    }
    function play() {
      if (!disposed && !series.snapshot().done) { running = true; schedule(); }
      return notify();
    }
    function step() {
      if (!disposed && !running && !series.snapshot().done) series.step();
      return notify();
    }
    function setSpeed(ms) {
      delay = pick(Number(ms), speeds, 350);
      clear();
      schedule();
      return notify();
    }
    function dispose() { disposed = true; running = false; clear(); }
    return { play, pause, step, setSpeed, dispose, state };
  }

  function mount(ctx) {
    const { root, tr } = ctx;
    const t = tr || ((ru, en) => ctx.lang === 'en' ? en : ru);
    const el = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const modeNames = {
      classic: ['Классика','Classic'], infinity: ['Бесконечность','Infinity'], blitz: ['Блиц','Blitz'],
      ultimate: ['Ультимейт','Ultimate'], powerups: ['Усиления','Power-ups'], timed: ['На время','Timed'],
      survival: ['Выживание','Survival'], big: ['5×5','5×5'], gomoku: ['Гомоку 7×7','Gomoku 7×7'], misere: ['Мизер','Misère'],
    };
    const levelNames = { rookie: ['Новичок','Rookie'], balanced: ['Средний','Balanced'], adaptive: ['Адаптивный','Adaptive'], master: ['Мастер','Master'] };
    const styleNames = { balanced: ['Баланс','Balanced'], attack: ['Атака','Attack'], defense: ['Защита','Defense'], chaos: ['Хаос','Chaos'] };
    const optionSelect = (label, values, names, selected) => {
      const wrapper = el('label', 'ga-field', label);
      const select = el('select', ''); select.setAttribute('aria-label',label);
      for (const value of values) {
        const name = names[value];
        const item = el('option', '', name ? t(...name) : String(value));
        item.value = value; select.append(item);
      }
      select.value = String(selected); wrapper.append(select); return { wrapper, select };
    };
    const initial = options();
    const card = el('section', 'ga-card ga-bots');
    card.append(el('h2','',t('🤖 Арена ботов','🤖 Bot Arena')),
      el('p','',t('Наблюдай за двумя тренерами NeoTac. Серия из 1–20 партий, первый игрок меняется после каждого матча. Режимы используют правила игры; секундомер симулируется по одной секунде на ход.','Watch two NeoTac coaches. A series of 1–20 games alternates the starting mark; the game rules are shared. Clocks simulate one second per move.')));
    const filters = el('div', 'ga-form');
    const mode = optionSelect(t('Режим','Variant'), rules.modes, modeNames, initial.mode);
    const count = optionSelect(t('Партий','Matches'), Array.from({length:MAX_GAMES}, (_,i)=>i+1), {}, initial.games);
    const xLevel = optionSelect(t('X — сложность','X — difficulty'), levels, levelNames, initial.X.difficulty);
    const xStyle = optionSelect(t('X — стиль','X — personality'), styles, styleNames, initial.X.personality);
    const oLevel = optionSelect(t('O — сложность','O — difficulty'), levels, levelNames, initial.O.difficulty);
    const oStyle = optionSelect(t('O — стиль','O — personality'), styles, styleNames, initial.O.personality);
    const configFields = [mode,count,xLevel,xStyle,oLevel,oStyle];
    filters.append(...configFields.map(f=>f.wrapper)); card.append(filters);
    const controls = el('div','ga-actions');
    const button = (text, fn) => {const node=el('button','',text);node.type='button';node.addEventListener('click',fn);controls.append(node);return node;};
    let controller, savedReplays=new Set();
    const playBtn = button(t('▶ Старт','▶ Play'),()=>controller.play());
    const pauseBtn = button(t('⏸ Пауза','⏸ Pause'),()=>controller.pause());
    const stepBtn = button(t('⏭ Ход','⏭ Step'),()=>controller.step());
    const resetBtn = button(t('↻ Новая серия','↻ New series'),()=>reset());
    const speed = optionSelect(t('Скорость','Speed'),speeds,{100:['Очень быстро','Very fast'],350:['Быстро','Fast'],800:['Нормально','Normal'],1500:['Медленно','Slow']},350);
    speed.select.addEventListener('change',()=>controller.setSpeed(speed.select.value));
    controls.append(speed.wrapper); card.append(controls);
    const status = el('p','ga-bot-status'); status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    const stats = el('div','ga-stats');
    const board = el('div','ga-bot-grid');
    board.setAttribute('role','img');
    const legends = el('p','ga-bot-legend');
    const results = el('ol','ga-bot-results');
    card.append(status,stats,board,legends,el('h3','',t('Результаты серии','Series results')),results);
    root.append(card);
    function show(s) {
      const g = s.game;
      const winner = g.winner === 'draw' ? t('Ничья','Draw') : g.winner ? t('Победил ','Winner: ') + g.winner : t('Ход: ','Turn: ') + g.turn;
      status.textContent = `${t('Матч','Game')} ${s.number}/${s.config.games} · ${winner} · ${t('Ходов','Moves')}: ${g.ply}${s.error ? ' · '+t('Ошибка хода. Серия остановлена.','Move error. Series stopped.') : s.done ? ' · '+t('Серия завершена','Series complete') : s.running ? '' : ' · '+t('Пауза','Paused')}`;
      playBtn.disabled = s.running || s.done; pauseBtn.disabled = !s.running; stepBtn.disabled = s.running || s.done;
      for (const f of configFields) f.select.disabled = s.running || (s.game.ply > 0 && !s.done);
      stats.replaceChildren(...[
        `X · ${s.score.X}`, `O · ${s.score.O}`, `${t('Ничьи','Draws')} · ${s.score.draw}`,
        `${t('Завершено','Completed')} · ${s.completed}/${s.config.games}`,
        `${t('Средние ходы','Avg. moves')} · ${s.completed ? (s.totalMoves/s.completed).toFixed(1) : '—'}`,
      ].map(v=>el('span','ga-stat',v)));
      board.replaceChildren();
      board.style.display='grid'; board.style.gap='4px';
      const ultimate = g.mode === 'ultimate';
      const columns = ultimate ? 3 : Math.sqrt(g.board.length);
      board.style.gridTemplateColumns=`repeat(${columns}, minmax(0, 1fr))`;
      board.setAttribute('aria-label',t('Игровое поле','Game board')+' · '+g.board.map(v=>v||'–').join(' '));
      const cell = i => {
        const value = g.board[i];
        const node = el('div','ga-bot-cell '+(value === 'X' ? 'ga-x' : value === 'O' ? 'ga-o' : value === '#' ? 'ga-blocked' : '')+(i === g.last ? ' ga-last' : '')+(!ultimate && g.line.includes(i) ? ' ga-win' : ''), value === '#' ? '■' : value || '·');
        node.setAttribute('aria-hidden','true'); return node;
      };
      if (ultimate) {
        for (let z=0;z<9;z++) {
          const zone = el('div','ga-bot-zone'+(g.target===z?' ga-target':'')+(g.line.includes(z)?' ga-win':''));
          zone.style.display='grid';zone.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';zone.style.gap='2px';
          for (let i=0;i<9;i++) zone.append(cell(z*9+i));
          if (g.zones[z]) zone.dataset.claimed=g.zones[z];board.append(zone);
        }
      } else for(let i=0;i<g.board.length;i++) board.append(cell(i));
      const last = s.moves.at(-1);
      const powers = {swap:['Обмен','Swap'],block:['Блок','Block'],double:['Двойной ход','Double']};
      legends.textContent = (last?.power ? t(...powers[last.power])+ ' · ' : '') +
        ((g.mode === 'timed'||g.mode==='blitz') ? `X ${Math.ceil(g.clocks.X/1000)}s · O ${Math.ceil(g.clocks.O/1000)}s · ` : '') +
        (g.mode === 'ultimate' && g.target!==-1 ? t('Активная зона: ','Active zone: ')+(g.target+1)+' · ' : '') +
        t('Только локальная симуляция, профиль не меняется.','Local simulation only; profile unchanged.');
      results.replaceChildren(...s.records.map(r=>{
        const item=el('li','', '#'+r.number+' · '+(r.winner==='draw'?t('Ничья','Draw'):t('Победа ','Win ')+r.winner)+' · '+r.moves.length+' '+t('ходов','moves'));
        if(typeof ctx.saveReplay==='function' && r.reason!=='timeout'){
          const b=el('button','ga-btn',savedReplays.has(r.number)?t('Сохранено','Saved'):t('Сохранить повтор','Save replay'));
          b.type='button'; b.disabled=savedReplays.has(r.number);
          b.addEventListener('click',()=>{
            if(ctx.saveReplay({...r,mode:r.initial.mode,source:'bot-arena'})){savedReplays.add(r.number);b.textContent=t('Сохранено','Saved');b.disabled=true;}
            else b.textContent=t('Уже сохранено или нет места','Already saved or no space');
          });
          item.append(b);
        }
        return item;
      }));
    }
    function reset() {
      controller?.dispose(); savedReplays=new Set();
      controller = createController(createSeries({mode:mode.select.value,games:count.select.value,X:{difficulty:xLevel.select.value,personality:xStyle.select.value},O:{difficulty:oLevel.select.value,personality:oStyle.select.value}}),show);
      controller.setSpeed(speed.select.value);
    }
    for (const f of configFields) f.select.addEventListener('change',reset);
    reset();
    ctx.onCleanup(()=>controller?.dispose());
  }

  const api = { options, createSeries, createController, mount, MAX_GAMES, MAX_PLIES };
  if (typeof module === 'object') module.exports = api;
  else (window.GrandFeatures ||= {}).bots = { mount };
})(typeof module === 'object' ? require('./rules') : Rules, typeof module === 'object' ? require('./coach') : Coach);
