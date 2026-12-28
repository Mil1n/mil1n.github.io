import {createRun,step,chooseUpgrade,dailySeed,speed} from './adventure-engine.mjs';
import {createRecorder,capture,finish,saveArchive,loadArchive,bestReplay,ghostAt,mountReplay} from './neon-replay.mjs';
import {mountPuzzle} from './neon-puzzle.mjs';
const $=id=>document.getElementById(id);
const canvas=$('adventure-board'),draw=canvas.getContext('2d');
const CAMPAIGN_SEED=314159265;
const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
let mode='campaign',run=createRun({mode,seed:CAMPAIGN_SEED}),active=false,paused=false,terminalSaved=false,rec=null,ghost=null,timer=null,nextDir=null,tab='runs',replayUi=null,puzzleUi=null,archive=loadArchive();
const labels={shield:'Щит · зарядов',slow:'Замедление · уровней',bonus:'Усилитель · уровней',compact:'Манёвренность'};
let storageWarning='',dailyOverride=null,chosenGhost=null;
function b(text,fn,cls=''){let btn=document.createElement('button');btn.type='button';btn.className=cls;btn.textContent=text;btn.onclick=fn;return btn}
function t(id,value){$(id).textContent=String(value)}
function setMessage(v,error=false){t('run-message',v);$('run-message').classList.toggle('error-text',error)}
const live=()=>active&&run.phase==='playing'&&!paused&&tab==='runs';
function cancelTimer(){if(timer!==null)clearTimeout(timer);timer=null}
function schedule(){cancelTimer();if(live())timer=setTimeout(tick,Math.max(30,speed(run)))}
function fieldSettings(){for(const x of document.querySelectorAll('[data-mode]')){x.disabled=active;x.classList.toggle('chosen',x.dataset.mode===mode);x.setAttribute('aria-pressed',String(x.dataset.mode===mode))}$('seed-input').disabled=active||mode==='daily';$('random-seed').disabled=active||mode==='daily';$('start-run').disabled=active;$('pause-run').disabled=!active||run.phase!=='playing';$('end-run').disabled=!active;$('pause-run').textContent=paused?'▷ Продолжить':'Ⅱ Пауза';$('start-run').textContent=run.phase==='lost'||run.phase==='won'?'Новый забег →':'Начать забег →'}
function chooseMode(next,seedOverride){if(active)return;mode=next;dailyOverride=null;if(mode==='daily')$('seed-input').value=String(dailySeed());else $('seed-input').value=String(seedOverride??(mode==='campaign'?CAMPAIGN_SEED:randomSeed()));t('daily-label','UTC '+new Date().toISOString().slice(0,10)+' · общий код дня');preview()}
function seedValue(){const raw=$('seed-input').value.trim();if(!/^\d{1,10}$/.test(raw))throw Error('Код: целое число от 0 до 4294967295.');const n=Number(raw);if(!Number.isSafeInteger(n)||n<0||n>4294967295)throw Error('Код: целое число от 0 до 4294967295.');return n}
function setGhost(){archive=loadArchive();const best=bestReplay(archive,run)||null;ghost=chosenGhost?bestReplay([chosenGhost],run)||null:best;t('run-best',best?best.score:'—');t('ghost-status',ghost?'Призрак для этого кода: '+ghost.score+' очков.':chosenGhost?'Выбранный призрак появится только для совпадающего режима и seed.':'Для этого кода пока нет сохранённого повтора.')}
function preview(){if(active)return;try{run=createRun({mode,seed:seedValue()});terminalSaved=false;setGhost();setMessage('');render()}catch(e){setMessage(e.message,true)}}
function start(){if(active)return;try{if(mode==='daily'&&dailyOverride===null)$('seed-input').value=String(dailySeed());run=createRun({mode,seed:seedValue()});active=true;paused=false;terminalSaved=false;nextDir=null;storageWarning='';rec=createRecorder(run);setGhost();setMessage('Забег начался. Сферы открывают следующий этап.');render();canvas.focus({preventScroll:true});schedule()}catch(e){active=false;setMessage(e.message,true);render()}}
function recordFrame(){try{if(rec)capture(rec,run)}catch{storageWarning='Не удалось записать кадр повтора.'}}
function tick(){timer=null;if(!live())return;try{step(run,nextDir??run.dir);nextDir=null;recordFrame();if(['won','lost'].includes(run.phase))complete();render();schedule()}catch(e){active=false;cancelTimer();setMessage('Ошибка забега: '+e.message,true);render()}}
function complete(){if(terminalSaved)return;terminalSaved=true;active=false;paused=false;cancelTimer();
 try{if(rec){const replay=finish(rec,run);if(replay){archive=saveArchive(replay);if(archive.storageFailed)storageWarning="Не удалось записать повтор в хранилище браузера.";ghost=bestReplay(archive,run)||null;replayUi?.refresh?.(archive)}}}catch(e){storageWarning='Повтор не сохранён: '+e.message}
 t('run-best',ghost?ghost.score:'—');setMessage(storageWarning||'Результат сохранён локально. Открой повторы, чтобы посмотреть этот seed.',Boolean(storageWarning))}
function pause(){if(!active||run.phase!=='playing')return;paused=!paused;nextDir=null;render();schedule()}
function surrender(){if(!active)return;if(!confirm('Завершить текущий забег? Результат и записанный повтор останутся.'))return;run.phase='lost';run.reason='Забег завершён игроком.';recordFrame();complete();render()}
function steer(d){if(!live()||!Number.isInteger(d)||d<0||d>3)return;if((d+2)%4!==run.dir)nextDir=d}
function overlay(kicker,title,info,buttons){$('run-overlay').hidden=false;t('overlay-kicker',kicker);t('overlay-title',title);t('overlay-info',info);$('overlay-actions').replaceChildren(...buttons)}
function render(){fieldSettings();t('run-score',run.score);t('run-stage',String(run.stage).padStart(2,'0')+'/'+run.maxStage);t('run-goal',run.collected+'/'+run.goal);t('biome-name',run.biome.name);$('biome-name').style.color=run.biome.color;t('phase-pill',run.phase==='won'?'ПОБЕДА':run.phase==='lost'?'ФИНИШ':run.phase==='choice'?'ВЫБОР':!active?'ГОТОВ':paused?'ПАУЗА':'В ИГРЕ');
 $('boss-panel').hidden=!run.boss;if(run.boss){t('boss-name',run.boss.name);t('boss-health',run.boss.hp+'/'+run.boss.maxHp);$('boss-bar').max=run.boss.maxHp;$('boss-bar').value=run.boss.hp;t('boss-hint','Каждая сфера снимает 1 HP. Мигающий контур — предупреждение, красные клетки — опасность на следующем шаге.')}
 $('upgrades-list').replaceChildren();for(const [id,n] of Object.entries(run.upgrades||{}))if(n){const row=document.createElement('div');row.className='upgrade-item';row.textContent=labels[id]+' · '+n;$('upgrades-list').append(row)}
 if(!$('upgrades-list').children.length){let p=document.createElement('p');p.className='hint';p.textContent=mode==='roguelike'?'После каждого этапа выбирай одну из трёх способностей.':'Способности выбираются в режиме Roguelike.';$('upgrades-list').append(p)}
 if(run.phase==='choice'){overlay('ВЫБЕРИ УЛУЧШЕНИЕ','Построй свой билд','Следующий биом откроется после выбора.',run.choices.map(c=>{const btn=b('',()=>{try{chooseUpgrade(run,c.id);nextDir=null;recordFrame();render();canvas.focus({preventScroll:true});schedule()}catch(e){setMessage(e.message,true)}},'upgrade-choice');const strong=document.createElement('b'),small=document.createElement('small');strong.textContent=c.title;small.textContent=c.description;btn.append(strong,small);return btn}))}
 else if(run.phase==='won'||run.phase==='lost')overlay(run.phase==='won'?'АРЕНА ПРОЙДЕНА':'ЗАБЕГ ЗАВЕРШЁН',run.phase==='won'?'NEON LEGEND':'Попробуй ещё!',run.reason+' · '+run.score+' очков · этап '+run.stage,[b('Повторить код',start,'primary'),b('Открыть повторы',()=>switchTab('replays'))]);
 else if(!active)overlay('НАЧНИ ЗАБЕГ',mode==='daily'?'Испытание дня':mode==='roguelike'?'Новый билд':'Выбери свой путь','Собирай сферы, избегай стен и двигайся по неоновым мирам.',[b('Начать забег →',start,'primary')]);
 else if(paused)overlay('ПАУЗА','Передохни','Забег остановлен. Продолжи, когда будешь готов.',[b('Продолжить',pause,'primary')]);else $('run-overlay').hidden=true;
 paint();
}
function paint(){
 const W=canvas.width,H=canvas.height,C=W/run.width,D=H/run.height;
 draw.clearRect(0,0,W,H);draw.fillStyle='#080b17';draw.fillRect(0,0,W,H);draw.globalAlpha=.05;draw.fillStyle=run.biome.color;draw.fillRect(0,0,W,H);draw.globalAlpha=1;
 draw.strokeStyle='#b8c5ff13';draw.lineWidth=1;draw.beginPath();for(let x=0;x<=run.width;x++){draw.moveTo(x*C,0);draw.lineTo(x*C,H)}for(let y=0;y<=run.height;y++){draw.moveTo(0,y*D);draw.lineTo(W,y*D)}draw.stroke();
 function tile(p,color,inset=3,stroke=false){if(!p)return;draw.beginPath();draw.roundRect(p.x*C+inset,p.y*D+inset,C-inset*2,D-inset*2,5);if(stroke){draw.strokeStyle=color;draw.lineWidth=2;draw.stroke()}else{draw.fillStyle=color;draw.fill()}}
 for(const p of run.walls){tile(p,'#3b466b',2);tile(p,run.biome.color,8,true)}
 for(const p of run.warnings||[])tile(p,'#ffb95f',3,true);
 for(const p of run.hazards||[]){tile(p,'#ff536c99',1);tile(p,'#ff536c',5,true)}
 if(ghost&&$('ghost-toggle').checked){draw.globalAlpha=.55;for(const p of ghostAt(ghost,run)||[])tile(p,'#70b9ff',5,true);draw.globalAlpha=1}
 if(run.food){const x=(run.food.x+.5)*C,y=(run.food.y+.5)*D;draw.shadowBlur=15;draw.shadowColor='#ff8fab';draw.fillStyle='#ff8fab';draw.beginPath();draw.arc(x,y,C*.31,0,Math.PI*2);draw.fill();draw.shadowBlur=0;draw.fillStyle='#fff4f8';draw.beginPath();draw.arc(x-3,y-3,3,0,Math.PI*2);draw.fill()}
 if(run.boss){draw.shadowBlur=15;draw.shadowColor='#ffb95f';tile(run.boss,'#ffb95f',1);draw.shadowBlur=0;let x=(run.boss.x+.5)*C,y=(run.boss.y+.5)*D;draw.fillStyle='#311f0d';draw.font='bold 17px monospace';draw.textAlign='center';draw.textBaseline='middle';draw.fillText('◆',x,y)}
 run.body.slice().reverse().forEach((p,i)=>{const head=i===run.body.length-1;tile(p,head?'#9bffe3':'#53ffcf',head?2:4);if(head){const x=(p.x+.5)*C,y=(p.y+.5)*D;draw.fillStyle='#07362d';const horizontal=run.dir%2===0;draw.beginPath();draw.arc(x+(horizontal?(run.dir===0?5:-5):-5),y+(horizontal?-5:(run.dir===1?5:-5)),2.3,0,Math.PI*2);draw.arc(x+(horizontal?(run.dir===0?5:-5):5),y+(horizontal?5:(run.dir===1?5:-5)),2.3,0,Math.PI*2);draw.fill()}});
}
function selectGhost(selected){chosenGhost=selected||null;$('ghost-toggle').checked=Boolean(selected);setGhost();paint()}
function prepareReplay(selected){if(!selected)return;if(active&&!confirm('Завершить текущий забег и подготовить повтор этого кода?'))return;if(active){run.phase='lost';run.reason='Забег завершён игроком.';recordFrame();complete()}chosenGhost=selected;$('ghost-toggle').checked=true;mode=selected.mode;dailyOverride=mode==='daily'&&Number(selected.seed)!==dailySeed()?Number(selected.seed):null;$('seed-input').value=String(selected.seed);t('daily-label',dailyOverride!==null?'Архив ежедневного испытания · seed '+dailyOverride:'UTC '+new Date().toISOString().slice(0,10)+' · общий код дня');preview();switchTab('runs');setMessage('Код повтора подготовлен. Нажми «Начать забег».')}
function switchTab(key){if(!['runs','puzzle','replays'].includes(key))return;if(tab==='runs'&&key!=='runs'&&active&&run.phase==='playing'&&!paused){paused=true;cancelTimer();render()}if(tab==='replays'&&key!=='replays')replayUi?.refresh?.();tab=key;for(const n of document.querySelectorAll('[data-neon-tab]')){const on=n.dataset.neonTab===key;n.classList.toggle('active',on);n.setAttribute('aria-selected',String(on));$(n.dataset.neonTab).hidden=!on}
 if(key==='puzzle'&&!puzzleUi)puzzleUi=mountPuzzle($('puzzle-mount'),{});
 if(key==='replays'){if(!replayUi)replayUi=mountReplay($('replay-mount'),{onRetry:prepareReplay,onSelect:selectGhost});else replayUi.refresh?.()}
 if(key==='runs')render()
}
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>chooseMode(btn.dataset.mode);
for(const btn of document.querySelectorAll('[data-neon-tab]'))btn.onclick=()=>switchTab(btn.dataset.neonTab);
for(const btn of document.querySelectorAll('[data-turn]'))btn.onclick=()=>steer(Number(btn.dataset.turn));
$('seed-input').onchange=preview;$('random-seed').onclick=()=>{$('seed-input').value=String(randomSeed());preview()};$('ghost-toggle').onchange=paint;
$('start-run').onclick=start;$('pause-run').onclick=pause;$('end-run').onclick=surrender;
document.addEventListener('keydown',e=>{if(tab!=='runs'||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest?.('input,textarea,select'))return;const i=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','KeyD','KeyS','KeyA','KeyW'].indexOf(e.code);if(i>=0){e.preventDefault();steer(i%4)}else if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();pause()}});
let touch=null;canvas.addEventListener('pointerdown',e=>{touch={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointerup',e=>{if(!touch||touch.id!==e.pointerId)return;const x=e.clientX-touch.x,y=e.clientY-touch.y;touch=null;if(Math.max(Math.abs(x),Math.abs(y))<14)return;steer(Math.abs(x)>Math.abs(y)?(x>0?0:2):(y>0?1:3))});
canvas.addEventListener('pointercancel',()=>touch=null);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&live()){paused=true;cancelTimer();render()}});
for(const id of ['classic-link','classic-back'])$(id).addEventListener('click',e=>{if(active&&!confirm('Вернуться к классическим режимам? Незавершённый забег будет остановлен.'))e.preventDefault()});
chooseMode('campaign');if(location.hash==='#puzzle')switchTab('puzzle');else if(location.hash==='#replays')switchTab('replays');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
