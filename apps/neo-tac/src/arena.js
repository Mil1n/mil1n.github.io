const Arena = (() => {
  const { escape, icon, avatar, button, mark, select, time } = UI;
  const symbolSets = ['XO', '△◇', '✦●'];
  const styles = ['balanced', 'attack', 'defense', 'chaos'];

  function header(p, t) {
    return `<a class="brand" href="./" data-act="home"><img src="icon.svg" alt=""><span>Neo<b>Tac</b></span></a>
      <nav>${['game', 'online', 'profile', 'settings'].map(tab =>
        button(tab, icon(tab) + t(tab), '', tab === 'game' ? 'current' : '')).join('')}${button('grand', icon('cup') + 'Arena', '', 'grand-nav', 'aria-label="Grand Arena"')}</nav>
      <div class="account">
        ${button('sound', icon(p.sound ? 'sound' : 'mute', 22), '', 'round-btn', `aria-label="${t('sound')}" aria-pressed="${p.sound}"`)}
        ${button('profile', avatar(p.avatar, p.frame) + `<span>${escape(p.name || t('player'))}<small>${t('level')} ${Profile.level(p.xp)}</small></span>`, '', 'account-btn', `aria-label="${t('profile')}"`)}
      </div>`;
  }

  function modes(current, t, locked) {
    return `<h2>${icon('grid')}${t('modes')}</h2><div class="modes">
      ${Rules.modes.map(id => button('mode', icon(id, 23) + t(id) +
        (current === id ? icon('right', 16) : ''), id, 'mode ' + id, `aria-pressed="${current === id}" ${locked ? 'disabled' : ''}`)).join('')}
      </div>`;
  }

  function options({ p, t, round, room, qr, practice }) {
    if (room) {
      return `<section class="panel setup"><h2>${icon('online')}${t('online')}</h2>
      <div class="invite"><small>${t('code')}</small>
      ${button('copy', room.code + icon('copy', 16), 'code', 'room-code')}
      ${qr ? `<img src="${qr}" alt="QR">` : ''}
      ${button('copy', icon('copy', 16) + t('link'), 'link', 'btn')}
      <p>${t('scan')}</p></div></section>`;
    }
    const fixed = ['survival', 'daily'].includes(round.mode);
    const ai = round.opponent === 'ai';
    const day = Profile.today(p);
    const done = !!day.puzzle;
    const difficulty = select('difficulty', ['rookie', 'adaptive', 'master'], p.difficulty, t('difficulty'), t, 'bar');
    const personality = select('personality', styles, p.personality, t('personality'), t, 'bot');
    const level = round.mode === 'survival' ? t('level') + ' ' + (p.survival + 1) : t(round.difficulty);
    return `<section class="panel setup"><h2>${icon('sliders')}${t('options')}</h2>
      ${practice ? `<p>${t('practiceHelp')}</p>` : fixed ? `<p>${t(round.mode + 'Info')}</p>
        <strong>${t('difficulty')} · ${level}</strong>` :
        `<div class="field">${t('opponent')}<div class="segment">${['ai', 'human'].map(o =>
          button('opponent', icon(o === 'ai' ? 'bot' : o, 19) + t(o), o, '', `aria-pressed="${p.opponent === o}"`)).join('')}</div></div>
        ${ai ? difficulty + personality : `<p>${t('local')} · ${t(round.mode + 'Info')}</p>`}
        ${round.mode === 'timed' ? select('timerLength', [30, 60, 90], p.timerLength, t('length'), t, 'timed') : ''}`}
      <div class="field">${t('symbols')}<div class="symbols">${symbolSets.map(pair =>
        button('symbols', `<i class="X">${mark(pair[0])}</i><i class="O">${mark(pair[1])}</i>`, pair, '',
          `aria-label="${pair}" aria-pressed="${p.symbols.join('') === pair}"`)).join('')}</div></div>
      </section>
      <section class="panel ga-promo"><div><small>NEOTAC 3.0</small><h3>Grand Arena</h3><p>${p.lang === "en" ? "Campaign, tournaments, workshop, replays and bots." : "Кампания, турниры, мастерская, повторы и боты."}</p></div>${button('grand', icon('cup') + (p.lang === "en" ? "Open Arena" : "Открыть арену"), '', 'btn primary wide')}</section>
      <section class="panel daily-card"><img src="assets/trophy.svg" alt="">
        <div class="tag">${icon(done ? 'check' : 'daily', 15)}${done ? t('done') : '+5 XP'}</div>
        <h3>${t('daily')}</h3>
        ${button('mode', t(done ? 'again' : 'solve') + icon('arrow', 17), 'daily', 'daily-start')}
      </section>`;
  }

  function score({ p, t, g, round, room, practice }) {
    const scores = room?.scores || p.scores;
    const side = player => {
      const me = player === round.player;
      const bot = round.opponent === 'ai' && !me;
      const remote = room?.players[player];
      const name = remote?.name || (room ? '…' : bot ? t('ai') :
        round.opponent === 'human' ? t('player') + ' ' + player : p.name || t('you'));
      const portrait = avatar(remote?.avatar || (me ? p.avatar : 'byte'), me ? p.frame : 'ring');
      const sign = mark(p.symbols[player === 'X' ? 0 : 1]);
      return `<div class="side ${player} ${!g.winner && g.turn === player ? 'active' : ''}">
        <div class="portrait">${portrait}<i>${sign}</i></div>
        <div class="identity"><b>${escape(name)}</b>${g.clocks.X || g.clocks.O
          ? `<small data-clock="${player}">${time(g.clocks[player])}${t('seconds')}</small>`
          : `<small>${escape(remote ? remote.rating + ' Elo' : room ? '—' :
            bot ? (g.mode === 'survival' ? t('level') + ' ' + (p.survival + 1) : t(round.difficulty)) : me && round.opponent === 'ai' ? Profile.rank(p.xp) : 'PvP')}</small>`}
        </div></div>`;
    };
    return `${side('X')}<div class="tally"><strong><span class="X">${practice ? '–' : scores.X}</span><em>:</em><span class="O">${practice ? '–' : scores.O}</span></strong>
      <small>${practice ? t('practice') : g.mode === 'survival' ? t('survival') + ' · ' + p.survival : t('draws') + ' · ' + scores.draw}</small></div>${side('O')}`;
  }

  function status({ p, g, t, ready, round, room, pending, power, hint, xp, practice }) {
    let title;
    const mine = g.turn === round.player;
    const local = round.opponent === 'human';
    let player = g.turn;
    if (g.winner) {
      title = g.winner === 'draw' ? t('draw') : t(g.winner === round.player || local ? 'won' : 'lost');
      player = g.winner;
      if (g.reason !== 'line' && g.reason !== 'draw') title += ' · ' + t(g.reason);
      if (xp) title += ' · +' + xp + ' XP';
    } else if (pending) title = t(pending);
    else if (room?.ended) title = t('left');
    else if (room && (!room.players.O?.connected || !room.players.X.connected)) title = t('waiting');
    else if (!ready) title = t(g.mode);
    else if (power) title = t(power + 'Help');
    else if (g.bonus && (local || mine)) title = t('extra');
    else if (local) title = t('next');
    else if (!mine) title = t(room ? 'theirTurn' : 'thinking');
    else title = t('turn');
    if (hint) title = (hint.power ? t(hint.power) + ' · ' : '') + t(hint.reason);
    if (practice && !g.winner) title = t('practice') + ' · ' + title;
    return `<div class="status-text ${player}">${player === 'draw' ? '' : mark(p.symbols[player === 'X' ? 0 : 1])}
      ${title}</div>${button('rules', icon('info', 17), '', 'info', `aria-label="${t('rules')}"`)}`;
  }

  function board(g, p, t, { power = '', hint, focus = 0, locked = false, preview = false } = {}) {
    const ultimate = g.mode === 'ultimate';
    const fading = !g.winner && g.mode === 'infinity' && g.queues[g.turn].length === 3 ? g.queues[g.turn][0] : -1;
    const cells = g.board.map((value, i) => {
      const symbol = value === '#' ? icon('block', 35) : value ? mark(p.symbols[value === 'X' ? 0 : 1]) : '';
      const winning = g.line.includes(ultimate ? Math.floor(i / 9) : i);
      const classes = ['cell', value === '#' ? 'blocked' : value, i === g.last ? 'pop' : '', winning ? 'win' : '',
        i === fading ? 'fading' : '', i === hint?.i ? 'suggest' : ''].join(' ');
      if (preview) return `<span class="${classes}">${symbol}</span>`;
      const disabled = locked || !Rules.canPlay(g, i, power);
      const label = t('cell') + ' ' + (i + 1) + ', ' + (value === '#' ? t('block') : value || t('empty'));
      return button('cell', symbol, i, classes, `aria-label="${label}" tabindex="${i === focus ? 0 : -1}" aria-disabled="${disabled}"`);
    });
    let content = cells.join('');
    if (ultimate) {
      content = g.zones.map((zone, i) => {
        const current = !g.winner && !zone && (g.target === -1 || g.target === i);
        const tile = zone ? (zone === '-' ? '—' : mark(p.symbols[zone === 'X' ? 0 : 1])) : '';
        return `<div class="zone ${current ? 'open' : ''} ${g.line.includes(i) ? 'win' : ''}">
          ${cells.slice(9 * i, 9 * i + 9).join('')}${zone ? `<div class="claimed ${zone}">${tile}</div>` : ''}</div>`;
      }).join('');
    }
    if (g.line.length) {
      const n = g.mode === 'ultimate' ? 3 : Math.sqrt(g.board.length);
      const x = i => (i % n + 0.5) * 100 / n;
      const y = i => (Math.floor(i / n) + 0.5) * 100 / n;
      const a = g.line[0], b = g.line.at(-1);
      content += `<svg class="strike ${g.mode === 'misere' ? Rules.other(g.winner) : g.winner}" aria-hidden="true" viewBox="0 0 100 100"><line pathLength="1" x1="${x(a)}" y1="${y(a)}" x2="${x(b)}" y2="${y(b)}"/></svg>`;
    }
    return `<div class="tiles ${g.mode} ${g.turn}">${content}</div>`;
  }

  function controls({ g, t, round, room, power, practice, ready }) {
    const action = (act, glyph, key, css = '') => button(act, icon(glyph, 18) + t(key), '', 'btn ' + css,
      act === 'hint' && round.opponent === 'ai' && g.turn === 'O' ? 'disabled' : '');
    let primary = '';
    if (room) {
      const me = room.players[room.side];
      const rival = room.players[Rules.other(room.side)];
      const notice = rival?.again && !me.again ? `<p>${t('againOffer')}</p>` : '';
      const rematch = room.ended ? '' : action('again', 'restart', me.again ? 'againWait' : 'rematch', 'primary');
      primary = notice + (g.winner ? rematch + action('review', 'play', 'review') :
        room.ended ? '' : action('invite', 'human', 'invite') + action('reactions', 'smile', 'reactions'));
      primary += action('leave', 'close', 'exit');
    } else if (practice) {
      primary = action('exitPractice', 'back', 'exit') + (g.winner ? '' : action('hint', 'hint', 'hint')) + (round.moves.length ? action('undoPractice', 'back', 'undoPractice') : '');
    } else if (g.winner) {
      primary = action('restart', 'restart', 'again', 'primary') + action('review', 'play', 'review') + action('match', 'plus', 'match');
    } else if (ready) {
      primary = action('hint', 'hint', 'hint') + action('restart', 'restart', 'restart') + action('match', 'plus', 'match') + (!['timed', 'blitz'].includes(g.mode) && (round.opponent === 'human' || g.turn === round.player) ? action('trainHere','play','trainHere') : '');
    }
    const powers = g.mode === 'powerups' && !g.winner ? `<div class="power-row">${Rules.powers.map(id =>
      button('power', icon(id, 17) + t(id), id, 'btn',
        `aria-pressed="${power === id}" ${!Rules.moves(g, id).length || (round.opponent === 'ai' && g.turn === 'O') ? 'disabled' : ''}`)).join('')}</div>` : '';
    return powers + `<div class="actions">${primary}</div>`;
  }
  return { header, modes, options, score, status, board, controls };
})();
