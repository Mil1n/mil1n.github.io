const Menus = (() => {
  const { button, icon, avatar, escape, select } = UI;
  function modal(title, body, t, glyph = 'grid') {
    return `<div class="modal-top"><h2 id="modal-heading">${icon(glyph, 23)}${title}</h2>
      ${button('close', icon('close'), '', 'round-btn', `aria-label="${t('close')}"`)}</div>
      <div class="modal-body">${body}</div>`;
  }

  function settings({ p, t, room }) {
    const toggle = key => `<label class="toggle">${t(key)}
      <input type="checkbox" data-choice="${key}" ${p[key] ? 'checked' : ''}></label>`;
    return modal(t('settings'), `<label class="field">${t('name')}
      <input id="name" maxlength="20" placeholder="${t('player')}" value="${escape(p.name)}"></label>
      ${select('lang', ['ru', 'en'], p.lang, t('language'), key => key === 'ru' ? 'Русский' : 'English', 'online')}
      ${select('theme', ['cosmic', 'aurora', 'daylight'], p.theme, t('theme'), t, 'powerups')}
      ${['sound', 'vibration', 'motion'].map(toggle).join('')}
      <p>${t('keys')}</p><div class="actions">${button('reset', t('reset'), '', 'btn danger', room ? 'disabled' : '')}
      ${button('close', t('save'), '', 'btn primary')}</div>`, t, 'settings');
  }

  function style(p, t) {
    return Object.entries(Profile.unlocks).map(([key, choices]) =>
      `<h3>${t(key)}</h3><div class="choices">${Object.entries(choices).map(([id, xp]) => {
        const locked = xp > p.xp;
        const preview = key === 'skin' ? `<i class="swatch ${id}"></i>` :
          key === 'avatar' ? avatar(id) : avatar(p.avatar, id);
        return button('style', `${preview}${t(id)}
          ${locked ? `<small>${icon('lock', 12)} ${xp} XP</small>` : ''}`,
        key + '.' + id, '', `aria-pressed="${p[key] === id}" ${locked ? 'disabled' : ''}`);
      }).join('')}</div>`).join('');
  }

  function stats(p, t) {
    const { wins, draws, losses, fastestWin, streak, modes } = p.stats;
    const favorite = Object.entries(modes).sort((a, b) => b[1] - a[1])[0];
    const numbers = {
      rate: Math.round(100 * wins / (wins + draws + losses || 1)) + '%',
      streak, fastest: fastestWin ? fastestWin + t('seconds') : '—',
      favorite: favorite?.[1] ? t(favorite[0]) : '—', rating: p.rating, record: p.record,
    };
    const daily = Profile.today(p);
    return `<div class="stats">${Object.entries(numbers).map(([key, value]) =>
      `<div><small>${t(key)}</small><b>${escape(value)}</b></div>`).join('')}</div>
      <h3>${t('quests')}</h3>${Object.entries(Profile.quests).map(([key, [count, reward]]) =>
        `<div class="list-row">${icon(daily[key] >= count ? 'check' : 'daily', 17)}${t(key)}
          <small>${Math.min(count, daily[key])}/${count} · +${reward} XP</small></div>`).join('')}`;
  }

  function history(p, t) {
    if (!p.history.length) return `<p>${t('noHistory')}</p>`;
    return p.history.map((entry, i) => {
      const result = entry.winner === 'draw' ? 'draw' : entry.winner === entry.player ? 'won' : 'lost';
      const when = entry.at ? new Date(entry.at).toLocaleDateString(p.lang, { day: 'numeric', month: 'short' }) : entry.when;
      const valid = entry.initial && Array.isArray(entry.moves);
      const label = valid ? t(result) : entry.result;
      return button('review', `<span class="${result}">${escape(label)}</span>
        ${escape(t(entry.mode))}<small>${escape(when)} · ${entry.duration}${t('seconds')}</small>${icon('play', 12)}`,
        i, 'list-row', valid ? '' : 'disabled');
    }).join('');
  }

  function profile({ p, t }, tab = 'stats') {
    const next = Profile.nextRank(p.xp);
    const tabs = ['stats', 'style', 'awards', 'history'];
    const views = { stats, style, history, awards: () => Profile.badges.map(key => {
      const earned = p.achievements.includes(key);
      return `<div class="list-row ${earned ? 'earned' : ''}">
        ${icon(earned ? 'cup' : 'lock', 18)}${t(key === 'streak' ? 'win3' : key)}</div>`;
    }).join('') };
    return modal(t('profile'), `<div class="profile-head">${avatar(p.avatar, p.frame)}
      <div><h3>${escape(p.name || t('player'))} · ${t('level')} ${Profile.level(p.xp)}</h3>
      <small>${Profile.rank(p.xp)} · ${p.xp} XP</small></div></div>
      ${next ? `<div class="xp"><small>${t('progress')} ${next[1]} · ${next[0] - p.xp} XP</small>
        <progress value="${p.xp}" max="${next[0]}"></progress></div>` : ''}
      <div class="segment tabs">${tabs.map(id => button('tab', t(id), id, '', `aria-pressed="${tab === id}"`)).join('')}</div>
      ${views[tab](p, t)}`, t, 'profile');
  }

  function online({ p, t }, code = '', error = '') {
    return modal(t('online'), `<p>${t('onlineInfo')}</p>
      <label class="field">${t('name')}<input id="name" maxlength="20" value="${escape(p.name)}" placeholder="${t('player')}"></label>
      ${button('create', icon('plus') + t('create'), '', 'btn primary wide')}
      <form class="join"><input required pattern="[a-zA-Z2-9]{6}" maxlength="6" autocomplete="off" id="code"
        aria-label="${t('code')}" placeholder="${t('code')}" value="${escape(code)}">
      <button class="btn" type="submit">${t('join')}${icon('arrow', 16)}</button></form>
      <p class="danger" id="network">${error && t(error)}</p>
      <h3>${t('leaders')}</h3><div id="leaders">…</div>`, t, 'online');
  }

  function leaders(list, t) {
    if (!list.length) return `<p>${t('emptyRank')}</p>`;
    return list.map((item, index) => `<div class="list-row">${index + 1} ${avatar(item.avatar)}
      <b>${escape(item.name)}</b><small>${item.wins} W · ${item.rating} Elo</small></div>`).join('');
  }

  function review({ p, t, room }, { entry, step, running, analysis }) {
    const g = Rules.position(entry, step);
    const count = entry.moves.length;
    const title = Coach.exact(g.mode) ? t('accuracy') : t('tactical');
    const move = a => (a.power ? t(a.power) + ' ' : '') + (a.i + 1);
    const list = analysis.mistakes.map(({ step: index, played, better }) =>
      button('step', `<b>#${index + 1} · ${move(played)}</b>${t('best')} · ${move(better)}
        <small>${t(better.reason)}</small>`, index, 'list-row', `aria-pressed="${step === index}"`)).join('');
    return modal(t('review'), `<div class="review-heading"><b>${t(entry.mode)} · ${entry.player}</b>
      <span>${title} ${analysis.accuracy == null ? '—' : analysis.accuracy + '%'}</span></div>
      <div class="mini-board">${Arena.board(g, p, t, { preview: true })}</div>
      <div class="actions">
      ${button('step', icon('back', 16), step - 1, 'btn', `aria-label="${t('back')}" ${!step ? 'disabled' : ''}`)}
      ${button('auto', icon(running ? 'block' : 'play', 16) + t(running ? 'pause' : 'replay'), '', 'btn')}
      <strong>${step}/${count}</strong>
      ${button('step', icon('arrow', 16), step + 1, 'btn', `aria-label="${t('step')}" ${step >= count ? 'disabled' : ''}`)}</div>
      ${room ? '' : button('branch', t('resume'), '', 'btn primary wide', g.winner ? 'disabled' : '')}
      <h3>${t('mistakes')} · ${analysis.mistakes.length}</h3>${list}`, t, 'play');
  }
  return { modal, settings, profile, online, leaders, review };
})();
