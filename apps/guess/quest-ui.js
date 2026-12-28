'use strict';

const Quest = window.QuestCore;
let questTab='campaign', questPanel=$('questPanel'), questSessions={campaign:null,safe:null,tournament:null,challenge:null};
let pendingBackup=null, challengeCode='', challengeNotice='', campaignNotice='', backupNotice='';
let selectedSafeLength=4;
function q(tag, text, cls) {return element(tag,text,cls);}
function qbutton(label, fn, cls='secondary') {
  const b=q('button',label,cls);b.type='button';b.onclick=fn;return b;
}
function qheading(title,description) {
  const wrap=q('div',undefined,'quest-section-head');
  wrap.append(q('h3',title),q('p',description,'muted'));return wrap;
}
function qstatus(text='',cls='quest-status') {
  const n=q('p',text,cls);n.setAttribute('role','status');return n;
}
function refreshQuestEntry() {
  const n=Object.keys(profile.quest.campaign).length;
  $('questEntryProgress').textContent=n+' / '+Quest.stages.length+' этапов';
  $('questEntryBar').max=Quest.stages.length;$('questEntryBar').value=n;
}
function questSave() {save();refreshQuestEntry();}
function showQuest(tab='campaign') {
  if(round.mode==='timed'&&round.deadline&&!round.result) {
    message('Сначала заверши текущий раунд на время.');return;
  }
  questTab=tab;renderQuest();showDialog('questDialog');
}
$('openQuest').onclick=()=>showQuest('campaign');
$('openBackup').onclick=()=>showQuest('backup');
document.querySelectorAll('[data-quest-tab]').forEach(b=>b.onclick=()=>{questTab=b.dataset.questTab;renderQuest();});
function renderQuest() {
  document.querySelectorAll('[data-quest-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.questTab===questTab)));
  questPanel.replaceChildren();
  ({campaign:renderCampaign,safe:renderSafe,tournament:renderTournament,challenge:renderChallenge,backup:renderBackup})[questTab]();
  refreshQuestEntry();
}
function scoreChips(items) {
  const metrics=q('div',undefined,'quest-metrics');
  for(const [label,value] of items) {
    const box=q('div',undefined,'quest-metric');box.append(q('small',label),q('strong',value));metrics.append(box);
  }
  return metrics;
}
function describeRound(r) {
  if(r.kind==='safe')return 'Код из '+r.length+' цифр. • На месте — правильная цифра в правильной позиции. • Не на месте — правильная цифра в другой позиции. Повторения и ведущие нули допустимы.';
  return r.thermal?'Число от 1 до '+r.max+'. Только температурные подсказки, направление скрыто.':'Число от 1 до '+r.max+'. Следи за направлением и оставшимся диапазоном.';
}
function drawQuestRound(parent,r,onGuess,onFinish,{title='',extra='',focus=false,playerNames=null}={}) {
  const section=q('section',undefined,'quest-play');
  if(title)section.append(q('h3',title));
  section.append(q('p',describeRound(r),'muted'));
  if(extra)section.append(q('p',extra,'quest-turn'));
  section.append(scoreChips([['Попытки',r.history.length+' / '+r.limit],r.kind==='safe'?['Длина кода',r.length+' цифр']:r.thermal?['Подсказки','Тепло']:['Диапазон',r.low+' – '+r.high]]));
  if(!r.result) {
    const f=q('form',undefined,'quest-form');f.id='questGuessForm';f.noValidate=true;
    const label=q('label',r.kind==='safe'?'Твой код':'Твоё число');
    const input=q('input');input.id='questGuessInput';input.type='text';input.inputMode='numeric';input.autocomplete='off';input.maxLength=r.kind==='safe'?r.length:String(r.max).length;input.placeholder=r.kind==='safe'?'0'.repeat(r.length):'1 – '+r.max;
    label.append(input);f.append(label);
    const submit=q('button','Проверить','primary');submit.type='submit';f.append(submit);
    const status=qstatus();status.id='questGuessFeedback';section.append(f,status);
    f.onsubmit=e=>{
      e.preventDefault();
      const error=onGuess(input.value);
      if(error){status.textContent=error;input.select();return;}
      if(r.result)onFinish?.();
      renderQuest();if(!r.result)$('questGuessInput')?.focus({preventScroll:true});
    };
  } else {
    const done=q('div',undefined,'quest-finish');done.append(q('strong',r.result==='won'?'✦ Победа!':'Попытки закончились'),q('p',(r.kind==='safe'?'Код: ':'Ответ: ')+r.secret+' · '+r.history.length+' ход.'));
    section.append(done);
  }
  if(r.history.length) {
    const h=q('ol',undefined,'quest-history');h.setAttribute('aria-label','История попыток');
    for(let i=r.history.length-1;i>=0;i--){
      const m=r.history[i],row=q('li');
      let clue;
      if(r.kind==='safe')clue=m.exact+' на месте · '+m.misplaced+' не на месте';
      else clue=m.direction===0?'Угадано!':m.direction===null?m.heat:(m.direction>0?'Больше':'Меньше')+' · '+m.heat;
      row.append(q('small',playerNames&&Number.isInteger(m.player)?'#'+(i+1)+' · '+playerNames[m.player]:'#'+(i+1)),q('strong',String(m.value)),q('span',clue));
      h.append(row);
    }
    section.append(h);
  }
  parent.append(section);
  if(focus&&!r.result)$('questGuessInput')?.focus({preventScroll:true});
}
function renderCampaign() {
  const progress=profile.quest;
  const cleared=Object.keys(progress.campaign).length;
  const starCount=Object.values(progress.campaign).reduce((s,v)=>s+v.stars,0);
  questPanel.append(qheading('Кампания: Дорога к ядру','Десять этапов с возрастающей сложностью. Побеждай, открывай новые уровни и собирай звёзды.'));
  questPanel.append(scoreChips([['Пройдено',cleared+' / '+Quest.stages.length],['Звёзды','★ '+starCount+' / '+Quest.stages.length*3]]));
  if(campaignNotice)questPanel.append(qstatus(campaignNotice));
  const map=q('div',undefined,'quest-map');
  Quest.stages.forEach((s,i)=>{
    const best=progress.campaign[i],open=Quest.stageOpen(progress,i),playing=questSessions.campaign?.stage===i;
    const b=qbutton('',()=>{
      if(questSessions.campaign&&!questSessions.campaign.result&&questSessions.campaign.stage!==i&&!confirm('Начать другой этап? Незавершённый раунд будет сброшен.'))return;
      if(!playing||questSessions.campaign.result)questSessions.campaign=Quest.campaignRound(profile.quest,i);
      campaignNotice='';renderQuest();$('questGuessInput')?.focus();
    },'quest-stage');
    b.disabled=!open;b.setAttribute('aria-label',(i+1)+'. '+s.title+(best?' · '+best.stars+' звезды':open?' · открыт':' · закрыт'));
    b.append(q('span',String(i+1).padStart(2,'0'),'quest-stage-num'),q('strong',s.title),q('small',best?'★'.repeat(best.stars)+'☆'.repeat(3-best.stars)+' · '+best.moves+' ход.':open?(s.boss?'Босс · сейф':s.thermal?'Тепловой поиск':'Число до '+s.max):'Закрыто'));
    if(s.boss)b.classList.add('boss');
    if(playing)b.classList.add('active');
    map.append(b);
  });
  questPanel.append(map);
  const r=questSessions.campaign;
  if(r){
    const s=Quest.stages[r.stage];
    drawQuestRound(questPanel,r,v=>Quest.submit(r,v),()=>{if(r.result==='won'){Quest.recordCampaign(profile.quest,r);questSave();campaignNotice='Этап пройден! '+(r.stage===Quest.stages.length-1?'Ядро открыто.':'Следующий этап теперь доступен.');}},{title:(r.stage+1)+'. '+s.title,extra:'3 звезды за '+s.par+' ход. или меньше.'});
    const controls=q('div',undefined,'quest-controls');
    if(r.result==='won'&&r.stage+1<Quest.stages.length)controls.append(qbutton('Следующий этап',()=>{questSessions.campaign=Quest.campaignRound(profile.quest,r.stage+1);campaignNotice='';renderQuest();$('questGuessInput')?.focus();},'primary'));
    controls.append(qbutton('Начать этап заново',()=>{if(!r.result&&!confirm('Сбросить текущие попытки?'))return;questSessions.campaign=Quest.campaignRound(profile.quest,r.stage);campaignNotice='';renderQuest();$('questGuessInput')?.focus();}));
    questPanel.append(controls);
  } else questPanel.append(q('p','Выбери первый открытый этап на карте.','quest-empty'));
}
function renderSafe() {
  questPanel.append(qheading('Взлом сейфа','Логическая головоломка с цветными подсказками о цифрах. Подбирай комбинацию, а не случайные числа.'));
  const toolbar=q('div',undefined,'quest-controls');
  const label=q('label','Длина кода');const select=q('select');select.id='safeLength';
  for(const len of [3,4,5]){const opt=q('option',len+' цифры');opt.value=len;select.append(opt);}
  select.value=selectedSafeLength;select.onchange=()=>{selectedSafeLength=Number(select.value);};
  label.append(select);toolbar.append(label,qbutton('Новый сейф',()=>{
    if(questSessions.safe&&!questSessions.safe.result&&!confirm('Сбросить незавершённый сейф?'))return;
    questSessions.safe=Quest.safeRound(selectedSafeLength,selectedSafeLength===3?12:selectedSafeLength===4?14:18);renderQuest();$('questGuessInput')?.focus();
  },'primary'));questPanel.append(toolbar);
  const bests=profile.quest.safeBest;
  questPanel.append(scoreChips([3,4,5].map(n=>['Рекорд '+n+' цифр',bests[n]?bests[n]+' ход.':'—'])));
  const r=questSessions.safe;
  if(r)drawQuestRound(questPanel,r,v=>Quest.submit(r,v),()=>{Quest.recordSafe(profile.quest,r);questSave();},{title:'Сейф · '+r.length+' цифр'});
  else questPanel.append(q('p','Выбери сложность и начни новый сейф.','quest-empty'));
}
function renderTournament() {
  questPanel.append(qheading('Турнир на одном устройстве','2–4 игрока по очереди проверяют числа. Подсказки общие. Победа в раунде — 1 очко, первый ход меняется каждый раунд. При равном счёте победителей несколько.'));
  const t=questSessions.tournament;
  if(!t||t.done){
    const f=q('form',undefined,'quest-setup');f.id='tournamentSetup';
    const playersLabel=q('label','Игроки');const playerSelect=q('select');playerSelect.id='tournamentPlayers';[2,3,4].forEach(n=>{const o=q('option',n+' игрока');o.value=n;playerSelect.append(o);});playersLabel.append(playerSelect);
    const roundsLabel=q('label','Раунды');const roundsSelect=q('select');roundsSelect.id='tournamentRounds';[3,4,5,6,7,8].forEach(n=>{const o=q('option',String(n));o.value=n;roundsSelect.append(o);});roundsLabel.append(roundsSelect);
    const names=q('div',undefined,'quest-name-grid');const draw=()=>{const old=Array.from(names.querySelectorAll('input'),x=>x.value);names.replaceChildren();for(let i=0;i<+playerSelect.value;i++){const l=q('label','Имя игрока '+(i+1)),input=q('input');input.maxLength=24;input.id='tournamentName'+i;input.placeholder='Игрок '+(i+1);input.value=old[i]||'';l.append(input);names.append(l);}};
    playerSelect.onchange=draw;draw();
    const start=q('button','Начать турнир','primary wide');start.type='submit';
    f.append(playersLabel,roundsLabel,names,start);
    f.onsubmit=e=>{e.preventDefault();questSessions.tournament=Quest.tournament(Array.from(names.querySelectorAll('input'),x=>x.value),+roundsSelect.value);renderQuest();$('questGuessInput')?.focus();};
    questPanel.append(f);
  }
  if(!t)return;
  questPanel.append(scoreChips(t.players.map((name,i)=>[name,String(t.scores[i])+' очк.'])));
  if(t.done){
    const winners=Quest.leaders(t);
    questPanel.append(q('p',winners.length>1?'Ничья: '+winners.map(w=>w.name).join(', '):'Победитель: '+winners[0].name,'quest-finish'));
  }else{
    drawQuestRound(questPanel,t.game,v=>Quest.tournamentGuess(t,v),null,{title:'Раунд '+(t.index+1)+' / '+t.rounds,extra:t.game.result?(t.results.at(-1)?.winner==null?'Без победителя':'Победил: '+t.players[t.results.at(-1).winner]):'Твой ход: '+t.players[t.turn],playerNames:t.players});
    const buttons=q('div',undefined,'quest-controls');
    if(t.game.result)buttons.append(qbutton('Следующий раунд',()=>{Quest.nextTournament(t);renderQuest();$('questGuessInput')?.focus();},'primary'));
    buttons.append(qbutton('Завершить турнир',()=>{if(confirm('Завершить турнир и удалить его текущий счёт?')){questSessions.tournament=null;renderQuest();}}));
    questPanel.append(buttons);
  }
  if(t.results.length){
    const h=q('ol',undefined,'quest-history');
    t.results.forEach((r,i)=>{const li=q('li');li.append(q('small','Раунд '+(i+1)),q('strong',r.winner==null?'Без победителя':t.players[r.winner]),q('span',r.moves+' ход.'));h.append(li);});questPanel.append(h);
  }
}
function renderChallenge() {
  questPanel.append(qheading('Вызов другу','Отправь другу ссылку или код. Вы получите одинаковое число от 1 до 1000, 10 попыток. Сравните результаты самостоятельно; общего сервера и защиты от нечестной игры нет.'));
  const f=q('form',undefined,'quest-form');f.id='challengeForm';f.noValidate=true;
  const label=q('label','Код задания');const input=q('input');input.id='challengeCode';input.maxLength=12;input.autocomplete='off';input.placeholder='Например ABC123';input.value=challengeCode;label.append(input);
  const start=q('button','Играть','primary');start.type='submit';f.append(label,start);
  const status=qstatus(challengeNotice);status.id='challengeNotice';questPanel.append(f,status);
  f.onsubmit=e=>{
    e.preventDefault();
    let code;
    try{code=Quest.normalizeCode(input.value);if(!Quest.validCode(code))throw new Error('Введи 6–12 латинских букв или цифр.');}
    catch(err){status.textContent=err.message;return;}
    if(questSessions.challenge&&!questSessions.challenge.result&&questSessions.challenge.code!==code&&!confirm('Начать другой вызов? Текущий раунд будет сброшен.'))return;
    challengeCode=code;
    if(questSessions.challenge?.code!==code||questSessions.challenge.result)questSessions.challenge=Quest.challengeRound(code);
    challengeNotice='';renderQuest();$('questGuessInput')?.focus();
  };
  const buttons=q('div',undefined,'quest-controls');buttons.append(qbutton('Сгенерировать код',()=>{challengeCode=Quest.makeCode();$('challengeCode').value=challengeCode;$('challengeNotice').textContent='Код создан. Нажми «Играть» или скопируй ссылку.';}));
  buttons.append(qbutton('Ссылка другу',async()=>{
    const code=Quest.normalizeCode(input.value);
    try{
      const link=Quest.challengeLink(location.href,code);
      if(navigator.clipboard&&navigator.clipboard.writeText){try{await navigator.clipboard.writeText(link);status.textContent='Ссылка скопирована.';return;}catch{}}
      const out=q('input');out.readOnly=true;out.id='challengeLink';out.value=link;out.setAttribute('aria-label','Ссылка на вызов');status.replaceChildren('Скопируй ссылку:',out);out.select();
    }catch(err){status.textContent=err.message;}
  }));
  questPanel.append(buttons);
  const r=questSessions.challenge;
  if(r)drawQuestRound(questPanel,r,v=>Quest.submit(r,v),()=>{Quest.recordChallenge(profile.quest,r);questSave();},{title:'Код: '+r.code,extra:'Твой рекорд: '+(profile.quest.challenges[r.code]||'—')});
}
function renderBackup() {
  questPanel.append(qheading('Прогресс и резервные копии','Профиль, XP, достижения, рекорды, задания дня и завершённые этапы экспедиции хранятся в этом браузере. Переносится файл JSON, не текущие незавершённые партии.'));
  questPanel.append(scoreChips([['Победы',profile.stats.wins],['XP',profile.xp],['Этапы',Object.keys(profile.quest.campaign).length]]));
  const exportButton=qbutton('Скачать резервную копию JSON',()=>{
    const content=JSON.stringify(Quest.backup(profile,profile.quest),null,2);
    const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));const a=q('a');a.href=url;a.download='number-quest-profile.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    backupNotice='Резервная копия подготовлена.';$('backupNotice').textContent=backupNotice;
  },'primary wide');
  const label=q('label','Выбрать резервную копию для восстановления');const file=q('input');file.id='backupInput';file.type='file';file.accept='.json,application/json';label.append(file);
  const status=qstatus(backupNotice);status.id='backupNotice';
  const restore=qbutton('Заменить текущий профиль',()=>{
    if(!pendingBackup)return;
    if(!confirm('Заменить весь текущий профиль и прогресс из файла? Незавершённые раунды будут сброшены.'))return;
    const replacement={...pendingBackup.profile,quest:pendingBackup.progress};
    if(!Profile.save(replacement)){status.textContent='Не удалось сохранить профиль. Текущий профиль не изменён.';return;}
    profile=Profile.load();pendingBackup=null;questSessions={campaign:null,safe:null,tournament:null,challenge:null};challengeCode='';backupNotice='Профиль восстановлен.';campaignNotice='';
    play(classic);showQuest('backup');
  },'primary wide');restore.id='backupRestore';restore.disabled=!pendingBackup;
  file.onchange=async()=>{
    pendingBackup=null;restore.disabled=true;
    const chosen=file.files[0];if(!chosen)return;
    try{
      if(chosen.size>2_000_000)throw new Error('Файл слишком большой.');
      const parsed=Quest.parseBackup(await chosen.text(),Profile.achievements,Profile.themes);
      if(file.files[0]!==chosen||!file.isConnected)return;
      pendingBackup=parsed;
      status.textContent='Готово к восстановлению: XP '+parsed.profile.xp+', побед '+parsed.profile.stats.wins+', этапов '+Object.keys(parsed.progress.campaign).length+'. Текущий профиль пока не изменён.';
      restore.disabled=false;
    }catch(err){if(file.files[0]===chosen&&file.isConnected)status.textContent=err.message;}
  };
  if(pendingBackup)status.textContent='Файл проверен. Подтверди замену текущего профиля.';
  questPanel.append(exportButton,label,status,restore,q('p','Держи резервную копию у себя. Для синхронизации между устройствами пока нужен ручной перенос JSON.','muted'));
}
function renderQuestAnalysis(finishedRound){
  const box=$('roundAnalysis');box.replaceChildren();const a=Quest.analysis(finishedRound);box.hidden=!a||!a.rows.length;if(box.hidden)return;
  box.append(q('h3','Разбор партии'));
  if(a.worstCase!==null) {
    box.append(q('p','Оптимальная стратегия гарантирует ответ максимум за '+a.worstCase+' ход. В середине диапазона: '+a.optimal+' из '+a.eligible+'.','muted'));
  }else box.append(q('p','Расстояние до ответа после завершения. Сравнение бинарного поиска в этом режиме не применяется.','muted'));
  const max=a.rows.reduce((m,r)=>Math.max(m,r.distance),1);
  const list=q('ol',undefined,'quest-analysis-list');
  a.rows.slice(-60).forEach((r,i)=>{
    const row=q('li'),bar=q('span',undefined,'quest-analysis-bar');bar.style.setProperty('--distance',String(100*r.distance/max)+'%');
    const caption=q('small',r.distance+' до цели'+(r.remaining!=null?' · '+r.remaining+' вариантов':''));
    row.append(q('strong',String(r.value)),bar,caption);list.append(row);
  });
  box.append(list);
}
refreshQuestEntry();
window.addEventListener('storage',e=>{if(e.key===Profile.storageKey&&$('questDialog').open)renderQuest();});
try{
  const code=new URL(location.href).searchParams.get('quest');
  if(code&&Quest.validCode(Quest.normalizeCode(code))){challengeCode=Quest.normalizeCode(code);showQuest('challenge');}
}catch{/* File launches still support the game itself. */}
