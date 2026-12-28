/* Local Grand Arena round-robin. The Rules engine validates every move.
   Tournament state is separate from the main game/profile and scores are
   reconstructed from move histories rather than trusting persisted totals. */
(() => {
  const rules = typeof module === 'object' ? require('./rules') : Rules;
  const MODES = ['classic', 'misere', 'big', 'gomoku'];
  const KEY = 'tournament-v1';
  const VALID_MARKS = ['X', 'O', 'draw'];
  const fail = code => { throw new Error(code); };
  const time = n => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000;
  const cleanNames = names => {
    if (!Array.isArray(names) || names.length < 2 || names.length > 8) fail('players');
    const clean = names.map(name => {
      if (typeof name !== 'string') fail('names');
      const value = name.trim().normalize('NFC');
      if (!value || Array.from(value).length > 30 || /[\p{Cc}\p{Cf}]/u.test(value)) fail('names');
      return value;
    });
    if (new Set(clean.map(name => name.normalize('NFKC').toLowerCase())).size !== clean.length) fail('duplicate');
    return clean;
  };

  // Circle method: for an odd player count the sentinel has a bye.
  // Choose sides by the cyclic orientation on an odd-sized ring; this keeps
  // single-leg starting-side differences within one, and double-leg exact.
  function schedule(count, legs = 1) {
    if (!Number.isInteger(count) || count < 2 || count > 8 || ![1, 2].includes(legs)) fail('players');
    const size = count % 2 ? count + 1 : count;
    const ring = Array.from({ length: size }, (_, i) => i < count ? i : -1);
    const orient = count % 2 ? count : count + 1;
    const first = [];
    for (let r = 0; r < size - 1; r++) {
      for (let slot = 0; slot < size / 2; slot++) {
        const a = ring[slot], b = ring[size - 1 - slot];
        if (a < 0 || b < 0) continue;
        const xFirst = (b - a + orient) % orient <= Math.floor(orient / 2);
        first.push({ round: r + 1, leg: 1, x: xFirst ? a : b, o: xFirst ? b : a });
      }
      ring.splice(1, 0, ring.pop());
    }
    const result = legs === 2 ? first.concat(first.map(m => ({ round: m.round + size - 1, leg: 2, x: m.o, o: m.x }))) : first;
    return result;
  }

  function createTournament(names, mode = 'classic', legs = 1, at = Date.now()) {
    const players = cleanNames(names);
    if (!MODES.includes(mode) || ![1, 2].includes(legs) || !time(at)) fail('settings');
    return { version: 1, players, mode, legs, createdAt: at, matches: [{ moves: [], beganAt: at, endedAt: null, replaySaved: false }] };
  }
  function reconstruct(mode, indices) {
    const initial = rules.start(mode);
    if (!Array.isArray(indices) || indices.length > initial.board.length) fail('invalidMatch');
    let game = initial;
    const moves = [];
    for (const i of indices) {
      if (!Number.isInteger(i)) fail('invalidMatch');
      const action = { i, player: game.turn, power: '', elapsed: 0 };
      const next = rules.play(game, action);
      if (!next) fail('invalidMatch');
      moves.push(action);
      game = next;
    }
    return { initial, moves, game };
  }
  function validate(raw) {
    if (!raw || typeof raw !== 'object' || raw.version !== 1 || !MODES.includes(raw.mode) || ![1,2].includes(raw.legs) || !time(raw.createdAt)) fail('invalid');
    const t = createTournament(raw.players, raw.mode, raw.legs, raw.createdAt);
    const fixtures = schedule(t.players.length, t.legs);
    if (!Array.isArray(raw.matches) || !raw.matches.length || raw.matches.length > fixtures.length) fail('invalid');
    t.matches = raw.matches.map((match, index) => {
      if (!match || typeof match !== 'object' || !time(match.beganAt) || match.beganAt < t.createdAt || (match.endedAt !== null && (!time(match.endedAt) || match.endedAt < match.beganAt)) || typeof match.replaySaved !== 'boolean') fail('invalidMatch');
      const { game } = reconstruct(t.mode, match.moves);
      const ended = VALID_MARKS.includes(game.winner);
      if (ended !== (match.endedAt !== null) || (index < raw.matches.length - 1 && !ended) || (match.replaySaved && !ended)) fail('invalidMatch');
      if (index && match.beganAt < raw.matches[index - 1].endedAt) fail('invalidMatch');
      return { moves: match.moves.slice(), beganAt: match.beganAt, endedAt: match.endedAt, replaySaved: match.replaySaved };
    });
    return t;
  }
  const currentFixture = t => schedule(t.players.length, t.legs)[t.matches.length - 1];
  function play(t, i, at = Date.now()) {
    t = validate(t);
    const index = t.matches.length - 1, match = t.matches[index];
    const { game } = reconstruct(t.mode, match.moves);
    if (!time(at) || !Number.isInteger(i)) fail('invalidMove');
    const next = rules.play(game, { i });
    if (!next) fail('invalidMove');
    match.moves.push(i);
    if (next.winner) match.endedAt = Math.max(at, match.beganAt);
    return t;
  }
  function nextMatch(t, at = Date.now()) {
    t = validate(t);
    const index = t.matches.length - 1, match = t.matches[index];
    if (!time(at) || match.endedAt === null || t.matches.length >= schedule(t.players.length,t.legs).length) fail('noNext');
    t.matches.push({ moves: [], beganAt: Math.max(at, match.endedAt), endedAt: null, replaySaved: false });
    return t;
  }
  function standings(t) {
    t = validate(t);
    const fixtures = schedule(t.players.length,t.legs);
    const rows = t.players.map((name,id)=>({ id,name,played:0,wins:0,draws:0,losses:0,points:0 }));
    let completed = 0;
    for (const [i, match] of t.matches.entries()) {
      if (match.endedAt === null) break;
      completed++;
      const { game } = reconstruct(t.mode,match.moves);
      const f=fixtures[i],x=rows[f.x],o=rows[f.o];
      x.played++;o.played++;
      if(game.winner==='draw'){x.draws++;o.draws++;x.points++;o.points++;}
      else {const win=game.winner==='X'?x:o,loss=game.winner==='X'?o:x;win.wins++;win.points+=3;loss.losses++;}
    }
    rows.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.id-b.id);
    for(let i=0;i<rows.length;i++){
      rows[i].rank=i&&rows[i].points===rows[i-1].points&&rows[i].wins===rows[i-1].wins?rows[i-1].rank:i+1;
    }
    return { rows, completed, total:fixtures.length, finished:completed===fixtures.length,
      winners:completed===fixtures.length?rows.filter(r=>r.rank===1).map(r=>r.id):[] };
  }
  function replayEntry(t) {
    t = validate(t);
    const m=t.matches.at(-1),f=currentFixture(t);
    if(m.endedAt===null) fail('unfinished');
    const {initial,moves,game}=reconstruct(t.mode,m.moves);
    return { initial,moves,player:'X',mode:t.mode,opponent:'human',winner:game.winner,reason:game.reason,
      source:'tournament', tournamentId:String(t.createdAt)+'-'+t.matches.length,
      players:{X:t.players[f.x], O:t.players[f.o]},
      at:m.endedAt,duration:Math.max(1,Math.min(86400,Math.round((m.endedAt-m.beganAt)/1000))) };
  }
  const engine={MODES,KEY,cleanNames,schedule,createTournament,reconstruct,validate,currentFixture,play,nextMatch,standings,replayEntry};
  if(typeof module==='object'){module.exports=engine;return;}

  (window.GrandFeatures ||= {}).tournament = { mount(ctx) {
    const {root}=ctx, tr=typeof ctx.tr==='function'?ctx.tr:(ru,en)=>ctx.lang==='en'?en:ru;
    let state=null, warning='', savedNotice='';
    const stored=ctx.load(KEY,null);
    if(stored!==null&&stored!==undefined){
      try{state=validate(stored);}catch{warning=tr('Сохранённый турнир повреждён; начните новый. Другие данные не затронуты.','Saved tournament is invalid; start a new one. Other data is untouched.');}
    }
    const element=(tag,text='',cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;};
    const button=(text,handler,cls='ga-btn')=>{const el=element('button',text,cls);el.type='button';el.addEventListener('click',handler);return el;};
    const field=(caption,control)=>{const label=element('label','','ga-field');label.append(element('span',caption),control);return label;};
    const names={
      classic:tr('Классика 3×3','Classic 3×3'),misere:tr('Анти-крестики 3×3','Misère 3×3'),
      big:tr('Большое поле 5×5','Big board 5×5'),gomoku:tr('Гомоку 7×7','Gomoku 7×7')
    };
    const modeRules={
      classic:tr('Три знака в ряд — победа.','Three in a row wins.'),
      misere:tr('Три своих знака в ряд — поражение.','Completing your own three-in-a-row loses.'),
      big:tr('Четыре знака в ряд — победа.','Four in a row wins.'),
      gomoku:tr('Пять или больше знаков в ряд — победа.','Five or more in a row wins.')
    };
    const errors={
      players:tr('Введите от 2 до 8 игроков.','Enter 2–8 players.'),
      names:tr('Имена непустые, до 30 символов, без управляющих символов.','Names must be nonempty, up to 30 characters, without control characters.'),
      duplicate:tr('У каждого игрока должно быть уникальное имя.','Each player must have a unique name.'),
      settings:tr('Проверьте режим и число кругов.','Check mode and legs.'),
      invalidMove:tr('Ход недоступен.','Move unavailable.')
    };
    function persist(next){
      state=next;
      try{
        if(ctx.save(KEY,next)===false)throw Error('storage');
        warning='';
      }catch{warning=tr('Не удалось сохранить турнир. Не закрывайте страницу, если хотите продолжить.','Unable to save tournament. Keep this page open to continue.');}
    }
    function base(){
      root.replaceChildren();
      root.append(element('h2',tr('Локальные турниры','Local tournaments')),
        element('p',tr('2–8 человек на одном устройстве. Все играют с каждым. Победа 3 очка, ничья 1, поражение 0. При равных очках учитываются победы; затем места делятся. Без изменений XP и рейтинга.','2–8 people on one device. Everyone plays everyone. Win 3 points, draw 1, loss 0. Wins break equal-point ties; otherwise rank is shared. No XP or rating changes.'),'ga-muted'));
      if(warning){const msg=element('p',warning,'ga-note');msg.setAttribute('role','status');root.append(msg);}
    }
    function setup(){
      base();
      const form=element('form','','ga-card ga-form');
      const area=element('textarea');area.rows=4;area.required=true;area.maxLength=248;area.value=tr('Игрок 1\nИгрок 2\nИгрок 3','Player 1\nPlayer 2\nPlayer 3');
      const mode=element('select'),legs=element('select');
      for(const value of MODES){const op=element('option',names[value]);op.value=value;mode.append(op);}
      for(const value of [1,2]){const op=element('option',value===1?tr('1 круг','1 leg'):tr('2 круга (смена X/O)','2 legs (swap X/O)'));op.value=String(value);legs.append(op);}
      const note=element('p',modeRules.classic,'ga-muted'),err=element('p','','ga-note');err.setAttribute('role','alert');
      mode.onchange=()=>{note.textContent=modeRules[mode.value];};
      const submit=element('button',tr('Создать турнир','Create tournament'),'ga-btn');submit.type='submit';
      form.append(field(tr('Имена игроков, по одному на строке','Player names, one per line'),area),field(tr('Режим','Mode'),mode),field(tr('Круги','Legs'),legs),note,submit,err);
      form.onsubmit=e=>{
        e.preventDefault();
        try { const names=area.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);persist(createTournament(names,mode.value,Number(legs.value)));savedNotice='';render(); }
        catch(error){err.textContent=errors[error.message]||tr('Проверьте параметры.','Check settings.');}
      };
      root.append(form);
    }
    function render(focusIndex=-1){
      if(!state){setup();return;}
      base();
      const figures=standings(state),fixtures=schedule(state.players.length,state.legs),index=state.matches.length-1,match=state.matches[index],fixture=fixtures[index];
      const {game}=reconstruct(state.mode,match.moves);
      const header=element('div','','ga-card');
      header.append(element('h3',names[state.mode]),
        element('p',tr('Матч','Match')+' '+(index+1)+' / '+fixtures.length+' · '+tr('Тур','Round')+' '+fixture.round+' · '+tr('Завершено','Completed')+' '+figures.completed),
        element('p','X: '+state.players[fixture.x]+'  ·  O: '+state.players[fixture.o]));
      const status=element('p','','ga-note');status.setAttribute('role','status');
      if(game.winner)status.textContent=game.winner==='draw'?tr('Ничья','Draw'):tr('Победитель: ','Winner: ')+state.players[game.winner==='X'?fixture.x:fixture.o];
      else status.textContent=tr('Ход: ','Turn: ')+state.players[game.turn==='X'?fixture.x:fixture.o]+' ('+game.turn+')';
      header.append(status,element('p',modeRules[state.mode],'ga-muted'));
      const board=element('div','','ga-board ga-tournament-board');
      const size=Math.sqrt(game.board.length);
      board.style.gridTemplateColumns='repeat('+size+', minmax(0, 1fr))';
      board.setAttribute('role','group');board.setAttribute('aria-label',tr('Игровое поле','Game board'));
      const cells=[];
      game.board.forEach((value,i)=>{
        const cell=button(value||'',()=>{
          if(!rules.canPlay(game,i))return;
          try{persist(play(state,i));savedNotice='';render(i);}catch(error){status.textContent=errors[error.message]||tr('Не удалось сделать ход.','Unable to play move.');}
        },'ga-cell '+(value||'empty')+(game.line.includes(i)?' win':''));
        cell.setAttribute('aria-label',tr('Строка ','Row ')+(Math.floor(i/size)+1)+tr(', столбец ',', column ')+(i%size+1)+': '+(value||tr('пусто','empty')));
        cell.setAttribute('aria-disabled',String(!rules.canPlay(game,i)));cells.push(cell);board.append(cell);
        cell.addEventListener('keydown',e=>{
          const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-size,ArrowDown:size};
          if(!Object.hasOwn(offsets,e.key))return;e.preventDefault();
          const target=i+offsets[e.key];if(target>=0&&target<cells.length)cells[target].focus();
        });
      });
      header.append(board);
      if(game.winner){
        const actions=element('div','','ga-actions');
        if(!match.replaySaved&&typeof ctx.saveReplay==='function'){
          actions.append(button(tr('Сохранить повтор','Save replay'),()=>{
            try{
              const reply=ctx.saveReplay(replayEntry(state));
              if(reply===false)throw Error('storage');
              const copy=validate(state);copy.matches.at(-1).replaySaved=true;persist(copy);
              savedNotice=tr('Повтор сохранён.','Replay saved.');render();
            }catch{savedNotice=tr('Не удалось сохранить повтор.','Unable to save replay.');render();}
          }));
        }
        if(match.replaySaved||savedNotice)actions.append(element('p',savedNotice||tr('Повтор сохранён.','Replay saved.'),'ga-muted'));
        if(!figures.finished)actions.append(button(tr('Следующий матч','Next match'),()=>{persist(nextMatch(state));savedNotice='';render();}));
        header.append(actions);
      }
      if(figures.finished){
        const winners=figures.winners.map(i=>state.players[i]).join(', ');
        header.append(element('h3',figures.winners.length>1?tr('Общее первое место: ','Shared first place: ')+winners:tr('Чемпион: ','Champion: ')+winners,'ga-champion'));
      }
      root.append(header);
      const tableWrap=element('section','','ga-card');
      tableWrap.append(element('h3',tr('Турнирная таблица','Standings')));
      const table=element('table','','ga-table'),thead=element('thead'),row=element('tr');
      for(const label of ['#',tr('Игрок','Player'),tr('И','P'),tr('В','W'),tr('Н','D'),tr('П','L'),tr('Очки','Pts')]){
        const th=element('th',label);th.scope='col';row.append(th);
      }
      thead.append(row);table.append(thead);const body=element('tbody');
      for(const r of figures.rows){
        const row=element('tr');[r.rank,r.name,r.played,r.wins,r.draws,r.losses,r.points].forEach((value,j)=>{
          const cell=element(j===1?'th':'td',String(value));if(j===1)cell.scope='row';row.append(cell);
        });body.append(row);
      }
      table.append(body);
      const scroll=element('div','','ga-table-scroll');scroll.style.overflowX='auto';scroll.append(table);tableWrap.append(scroll);
      const calendar=element('details','','ga-card');calendar.append(element('summary',tr('Календарь матчей','Match schedule')));
      const list=element('ol','','ga-list');
      fixtures.forEach((f,i)=>{
        const m=state.matches[i],winner=m?.endedAt!=null?reconstruct(state.mode,m.moves).game.winner:'';
        const outcome=winner==='draw'?tr('Ничья','Draw'):winner?tr('Победил ','Winner ')+state.players[winner==='X'?f.x:f.o]:i===index?tr('Идёт матч','Current match'):tr('Ожидает','Pending');
        const node=element('li',tr('Тур ','Round ')+f.round+' · '+state.players[f.x]+' (X) — '+state.players[f.o]+' (O) · '+outcome);
        list.append(node);
      });calendar.append(list);
      root.append(tableWrap,calendar,button(tr('Новый турнир','New tournament'),()=>{
        if(!confirm(tr('Заменить текущий локальный турнир? Сохранённые повторы останутся.','Replace the current local tournament? Saved replays will remain.')))return;
        persist(null);savedNotice='';render();
      }));
      if(focusIndex>=0)cells[focusIndex]?.focus();
    }
    if(typeof ctx.onCleanup==='function')ctx.onCleanup(()=>{}); // no timers/subscriptions
    render();
  }};
})();
