/* Independent Checkers Grandmaster Academy campaign and UTC daily challenge. */
(function (host, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./checkers'));
  else host.GMCampaign = factory(null);
})(typeof window !== 'undefined' ? window : globalThis, function (nodeEngine) {
  'use strict';
  const puzzles = [
    {id:'academy-01',tier:1,title:'Первое взятие',fen:'w:wMa3,bMb4,bMh6',goal:'capture',count:1,
      prompt:'Возьмите одну чёрную шашку за один ход.',explain:'Если есть возможность боя, простой ход выполнять нельзя. Перепрыгните через шашку соперника.'},
    {id:'academy-02',tier:1,title:'Бой назад',fen:'w:wMd4,bMc3,bMh6',goal:'backward',count:1,
      prompt:'Выполните взятие назад белой простой шашкой.',explain:'В русских шашках простая ходит вперёд, но бьёт как вперёд, так и назад.'},
    {id:'academy-03',tier:1,title:'Ход чёрных',fen:'b:bMc5,wMd4,wMh2',goal:'capture',count:1,
      prompt:'Играя чёрными, возьмите одну белую шашку.',explain:'Правила обязательного взятия одинаковы для обеих сторон.'},
    {id:'academy-04',tier:1,title:'Выгодная цепочка',fen:'w:wMa3,bMb4,bMd6,wMf4,bMg5',goal:'capture',count:2,
      prompt:'Выберите цепочку, в которой берутся две шашки, а не одна.',explain:'При нескольких вариантах боя русские шашки не требуют максимального взятия. Но цель этой задачи — выиграть больше материала.'},
    {id:'academy-05',tier:1,title:'Дорога в дамки',fen:'w:wMc7,wMf2,bMh8',goal:'promote',
      prompt:'Превратите белую простую в дамку за текущий ход.',explain:'Простая шашка становится дамкой на последней горизонтали.'},
    {id:'academy-06',tier:2,title:'Двойной удар',fen:'w:wMb2,bMc3,bMe5,bMa7',goal:'capture',count:2,
      prompt:'Возьмите ровно две шашки в рамках одного хода.',explain:'После промежуточного прыжка продолжайте бой, если есть возможность. Вся цепочка — один ход.'},
    {id:'academy-07',tier:2,title:'Тройной удар',fen:'w:wMa1,bMb2,bMd4,bMf6',goal:'capture',count:3,
      prompt:'Возьмите три чёрные шашки одним непрерывным ходом.',explain:'Планируйте всю цепочку взятий до выбора последнего поля.'},
    {id:'academy-08',tier:2,title:'Дамка в середине боя',fen:'w:wMb6,bMc7,bMf6',goal:'chainPromotion',count:2,
      prompt:'Превратитесь в дамку и продолжите бой, взяв обе шашки за один ход.',explain:'В русских шашках при достижении дамочного поля во время боя простая продолжает этот же бой как дамка.'},
    {id:'academy-09',tier:2,title:'Дальний прыжок',fen:'w:wKa1,bMd4,bMh6',goal:'landing',count:1,row:0,
      prompt:'Дамкой возьмите одну шашку и завершите ход на восьмой горизонтали.',explain:'Дамка может приземлиться на любое свободное поле за взятой фигурой, если бой не должен продолжаться.'},
    {id:'academy-10',tier:2,title:'Чёрная дамка',fen:'b:bMg3,wMf2,wMc3',goal:'chainPromotion',count:2,
      prompt:'Чёрной простой станьте дамкой в середине боя и возьмите две фигуры.',explain:'Для чёрных дамочный ряд — первая горизонталь. Дальние взятия после превращения доступны уже в текущем ходе.'},
    {id:'academy-11',tier:3,title:'Безопасный темп',fen:'w:wMd4,bMf6,wMb2',goal:'safe',
      prompt:'Сделайте ход, после которого у чёрных нет немедленного взятия.',explain:'Перед тихим ходом проверьте все легальные ответы соперника: не открывается ли обязательный бой.'},
    {id:'academy-12',tier:3,title:'Дамочный финал',fen:'w:wKa1,bMb2,bMd4,bMf6',goal:'win',
      prompt:'Выиграйте партию за один ход, лишив чёрных легальных ходов.',explain:'Партия выигрывается, если у соперника не остаётся ни одной допустимой возможности хода.'},
    {id:'academy-13',tier:3,title:'Ловушка на два хода',fen:'w:wKa1,bMd4,bMh6',goal:'forcedTwo',
      prompt:'Найдите первый ход, который выигрывает сразу или гарантирует победу следующим ходом белых при любом ответе чёрных.',explain:'Сравните разные поля приземления дамки и проверяйте каждый ответ соперника, а не только удобный для вас.'},
    {id:'academy-14',tier:3,title:'Расчёт позиции',fen:'w:wMa3,wMc3,bMe5,bMg7',goal:'best',depth:4,
      prompt:'Найдите ход белых с максимальной оценкой движка при расчёте на 4 полухода (допускаются равные лучшие варианты).',explain:'Это ограниченная позиционная оценка, а не доказанная победа. Сравните последствия каждого легального хода.'},
    {id:'academy-15',tier:3,title:'Мастерская дамка',fen:'b:bKd4,wMc3,wMe5',goal:'best',depth:4,
      prompt:'Играя чёрными, найдите ход с максимальной оценкой на 4 полухода. Равные лучшие варианты засчитываются.',explain:'Взятые фигуры блокируют диагональ до конца текущего хода; проверить альтернативные посадки помогает расчёт ответов.'}
  ];
  const tiers = ['Основы', 'Тактика', 'Мастер'];
  const engine = provided => provided || nodeEngine;
  const colorName = turn => turn === 'w' ? 'белые' : 'чёрные';
  const notation = (e,move) => e.notation(move);
  function position(puzzle,e=nodeEngine) { return e.fenToBoard(puzzle.fen); }
  function canonical(e,board,turn,move) {
    if(!move || !Array.isArray(move.from) || !Array.isArray(move.to) || !Array.isArray(move.captures)) return null;
    try {
      const key=notation(e,move);
      return e.legalMoves(board,turn).find(legal=>notation(e,legal)===key)||null;
    } catch { return null; }
  }
  function forced(e,board,turn,move) {
    const next=e.applyMove(board,move),enemy=e.opponent(turn),replies=e.legalMoves(next,enemy);
    const lines=[];
    for(const reply of replies){
      const after=e.applyMove(next,reply);
      const win=e.legalMoves(after,turn).find(answer=>e.legalMoves(e.applyMove(after,answer),enemy).length===0);
      if(!win)return {ok:false,lines:[]};
      lines.push({reply,win});
    }
    return {ok:true,lines};
  }
  function accepted(puzzle,move,e=nodeEngine,board,turn,ranked=null) {
    const initial=board?{board,turn}:position(puzzle,e);
    const m=canonical(e,initial.board,initial.turn,move);
    if(!m)return false;
    const piece=initial.board[m.from[0]][m.from[1]],next=e.applyMove(initial.board,m);
    const enemy=e.opponent(initial.turn),landing=next[m.to[0]][m.to[1]];
    switch(puzzle.goal){
      case 'capture':return m.captures.length===puzzle.count;
      case 'backward':return !piece.king&&m.captures.length===puzzle.count&&(initial.turn==='w'?m.to[0]>m.from[0]:m.to[0]<m.from[0]);
      case 'promote':return !piece.king&&landing.king;
      case 'chainPromotion':return !piece.king&&landing.king&&m.captures.length===puzzle.count&&m.route?.slice(0,-1).some(([row])=>row===(initial.turn==='w'?0:7));
      case 'landing':return piece.king&&m.captures.length===puzzle.count&&m.to[0]===puzzle.row;
      case 'safe':return e.legalMoves(next,enemy).every(reply=>reply.captures.length===0);
      case 'win':return e.legalMoves(next,enemy).length===0;
      case 'forcedTwo':return forced(e,initial.board,initial.turn,m).ok;
      case 'best':{
        const list=ranked||e.bestMoves(initial.board,initial.turn,puzzle.depth,'',Infinity);
        const score=list.find(item=>notation(e,item)===notation(e,m))?.score;
        return Number.isFinite(score)&&score===list[0]?.score;
      }
      default:return false;
    }
  }
  function solutions(puzzle,e=nodeEngine) {
    const {board,turn}=position(puzzle,e);
    const ranked=puzzle.goal==='best'?e.bestMoves(board,turn,puzzle.depth,'',Infinity):null;
    return e.legalMoves(board,turn).filter(move=>accepted(puzzle,move,e,board,turn,ranked));
  }
  function utcDate(date=new Date()) {
    const d=date instanceof Date?date:new Date(date);
    if(!Number.isFinite(d.getTime()))throw RangeError('Дата не указана');
    return d.toISOString().slice(0,10);
  }
  function dailyPuzzle(date=new Date()) {
    const day=utcDate(date),n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
    return {date:day,puzzle:puzzles[((n%puzzles.length)+puzzles.length)%puzzles.length]};
  }
  function award(attempts,hints) {
    return attempts===1&&hints===0?3:attempts<=3&&hints<=1?2:1;
  }
  function unlocked(profile) {
    let count=0;
    for(const puzzle of puzzles){
      const stars=profile?.puzzles?.[puzzle.id]?.stars;
      if(!Number.isInteger(stars)||stars<1||stars>3)break;
      count++;
    }
    return Math.min(puzzles.length,count+1);
  }
  function createRun(puzzle,e=nodeEngine) {
    const start=position(puzzle,e),answers=solutions(puzzle,e);
    if(!answers.length)throw Error('Нет решения для '+puzzle.id);
    return {puzzle,board:start.board,turn:start.turn,answers,attempts:0,hints:0,done:false,feedback:'',highlight:[]};
  }
  function attempt(run,move,e=nodeEngine) {
    if(run.done)return {valid:false,correct:false};
    const m=canonical(e,run.board,run.turn,move);
    if(!m)return {valid:false,correct:false};
    run.attempts=Math.min(999,run.attempts+1);
    const correct=run.answers.some(answer=>notation(e,answer)===notation(e,m));
    run.highlight=[];
    if(!correct){
      run.feedback='Ход допустим, но цель задачи не выполнена. '+run.puzzle.explain;
      return {valid:true,correct:false};
    }
    let proof='';
    if(run.puzzle.goal==='forcedTwo'){
      const plan=forced(e,run.board,run.turn,m);
      proof=plan.lines.length?' Возможные ответы: '+plan.lines.map(({reply,win})=>notation(e,reply)+' → '+notation(e,win)).join('; ')+'.':' Соперник уже без ходов.';
    }else if(run.puzzle.goal==='best'){
      const ranked=e.bestMoves(run.board,run.turn,run.puzzle.depth,'',Infinity);
      proof=' Оценка лучшего варианта: '+ranked[0].score+'.';
    }
    run.board=e.applyMove(run.board,m);run.turn=e.opponent(run.turn);run.done=true;
    run.feedback='Верно! '+notation(e,m)+'. '+run.puzzle.explain+proof;
    return {valid:true,correct:true,stars:award(run.attempts,run.hints)};
  }
  function hint(run,e=nodeEngine) {
    if(run.done)return null;
    run.hints=Math.min(999,run.hints+1);
    const move=run.answers[0];
    run.highlight=run.hints===1?[move.from]:[move.from,...(move.route||[move.to])];
    run.feedback=run.hints===1?'Подсказка: начните с поля '+e.squareName(...move.from)+'.':
      'Один из подходящих вариантов: '+notation(e,move)+'. '+run.puzzle.explain;
    return move;
  }

  function mount(root,ctx) {
    const e=engine(ctx.engine),el=ctx.el||((tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;});
    const button=ctx.button||((label,fn,cls)=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;});
    let mode='campaign',run=null,daily=null;
    const shell=el('section','ac-campaign');
    shell.style.display='grid';shell.style.gap='14px';
    root.replaceChildren(shell);
    const starsText=n=>'★'.repeat(Math.max(0,Math.min(3,n||0)))+'☆'.repeat(3-Math.max(0,Math.min(3,n||0)));
    const profile=()=>ctx.profile?.()||{puzzles:{},daily:{}};
    function start(puzzle,date=null){
      run=createRun(puzzle,e);daily=date;render();
      const card=shell.querySelector('.ac-campaign-task');
      card?.querySelector('h3')?.focus({preventScroll:true});
      card?.scrollIntoView({block:'start'});
    }
    function render() {
      const p=profile(),top=el('div','ac-card');
      const title=el('h3','','Кампания · Академия Grandmaster');
      top.append(title,el('p','','15 проверенных задач: обязательный бой, цепочки, дамки, безопасные ходы и расчёт. Новый этап открывается после предыдущего. Ежедневная задача доступна сразу.'));
      top.append(el('small','','3★ — первый ход без подсказок; 2★ — до трёх попыток и одной подсказки; иначе 1★. Лучший результат можно улучшить повторным прохождением.'));
      const tabs=el('div','ac-actions');
      const campaign=button('Кампания',()=>{mode='campaign';run=null;daily=null;render();},'ac-primary');
      const today=button('Задача дня · UTC',()=>{mode='daily';const challenge=dailyPuzzle();start(challenge.puzzle,challenge.date);},'ac-primary');
      campaign.setAttribute('aria-pressed',String(mode==='campaign'));today.setAttribute('aria-pressed',String(mode==='daily'));tabs.append(campaign,today);top.append(tabs);
      shell.replaceChildren(top);
      if(mode==='campaign'){
        const count=puzzles.filter(x=>p.puzzles?.[x.id]?.stars>0).length,
          total=puzzles.reduce((sum,x)=>sum+(p.puzzles?.[x.id]?.stars||0),0);
        top.append(el('strong','','Пройдено: '+count+'/15 · Звёзды: '+total+'/45'));
        const grid=el('div','ac-grid'),available=unlocked(p);
        for(let tier=1;tier<=3;tier++){
          const group=el('div','ac-card');group.append(el('h4','',tiers[tier-1]));
          const list=el('div','ac-actions');
          for(const [index,puzzle] of puzzles.entries()){
            if(puzzle.tier!==tier)continue;
            const score=p.puzzles?.[puzzle.id]?.stars||0;
            const item=button((index+1)+'. '+puzzle.title+' · '+starsText(score),()=>start(puzzle),'ac-campaign-level');
            item.disabled=index>=available;item.setAttribute('aria-pressed',String(run?.puzzle.id===puzzle.id&&!daily));list.append(item);
          }
          group.append(list);grid.append(group);
        }
        shell.append(grid);
        if(!run){shell.append(button('Продолжить кампанию',()=>start(puzzles[available-1]),'ac-primary'));return;}
      } else {
        const challenge=dailyPuzzle();
        top.append(el('p','','Дата задания: '+daily+' UTC · следующее задание в полночь UTC.'));
        const old=p.daily?.[daily];
        top.append(el('strong','','Лучший результат дня: '+starsText(old?.stars||0)));
        if(challenge.date!==daily)top.append(button('Открыть новое задание дня',()=>start(challenge.puzzle,challenge.date),'ac-primary'));
      }
      if(!run)return;
      const task=el('div','ac-card ac-campaign-task');
      const heading=el('h3','',run.puzzle.title);heading.tabIndex=-1;
      task.append(heading,el('p','',run.puzzle.prompt),
        el('p','','Ходят '+colorName(run.done?e.opponent(run.turn):run.turn)+' · Попытки: '+run.attempts+' · Подсказки: '+run.hints));
      const wrap=el('div','ac-board-wrap');task.append(wrap);
      ctx.board(wrap,{board:run.board,turn:run.turn,highlight:run.highlight,disabled:run.done,onMove:move=>{
        const result=attempt(run,move,e);
        if(!result.valid)return;
        if(result.correct){
          const saved=ctx.record?.({kind:'puzzle',id:daily?'daily-'+run.puzzle.id:run.puzzle.id,stars:result.stars,attempts:run.attempts,hints:run.hints,...(daily?{dailyDate:daily}:{})});
          if(saved?.ok===false)run.feedback+=' Не удалось сохранить результат. Повторите задачу после проверки хранилища.';
        }
        render();
        if(run.done)shell.querySelector('.ac-campaign-task .ac-status')?.focus({preventScroll:true});
        else shell.querySelector('.ac-campaign-task .movable')?.focus({preventScroll:true});
      }});
      const status=el('p','ac-status',run.feedback||'Выберите фигуру и завершите полный ход.');
      status.setAttribute('role','status');status.tabIndex=-1;task.append(status);
      const actions=el('div','ac-actions');
      if(!run.done)actions.append(button('Подсказка',()=>{hint(run,e);render();shell.querySelector('.ac-campaign-task .highlight')?.focus({preventScroll:true});}));
      actions.append(button('Начать заново',()=>start(run.puzzle,daily)));
      if(run.done){
        task.append(el('strong','','Задание выполнено: '+starsText(award(run.attempts,run.hints))));
        if(mode==='campaign'){
          const i=puzzles.indexOf(run.puzzle);
          if(i+1<puzzles.length&&i+1<unlocked(profile()))actions.append(button('Следующая задача',()=>start(puzzles[i+1]),'ac-primary'));
          else if(i+1===puzzles.length)task.append(el('strong','','Кампания завершена!'));
        }
      }
      task.append(actions);shell.append(task);
    }
    render();
  }

  return {puzzles,position,accepted,solutions,dailyPuzzle,award,unlocked,createRun,attempt,hint,mount};
});
