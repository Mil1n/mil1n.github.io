// Neon Snake Adventure — deterministic, local-only game state.
// State is intentionally serializable; no timers, DOM, or network in this module.
export const WIDTH = 20;
export const HEIGHT = 20;
const BIOMES = [
  {name:'Неоновый город', color:'#40e6ff', pattern:'city'},
  {name:'Кристальные пещеры', color:'#bd87ff', pattern:'caves'},
  {name:'Реактор', color:'#ffb357', pattern:'reactor'},
  {name:'Затерянный сад', color:'#63efad', pattern:'garden'},
  {name:'Цифровой космос', color:'#fa8bc8', pattern:'cosmos'},
  {name:'Ядро неона', color:'#f9ed75', pattern:'core'}
];
const BOSSES = ['Кристальный страж','Страж ядра','Теневой фантом'];
const UPGRADES = [
  {id:'shield',title:'Щит',description:'+1 заряд: спасает от импульса босса.'},
  {id:'slow',title:'Замедление',description:'Каждый выбор добавляет 12 мс к задержке шага.'},
  {id:'bonus',title:'Усилитель',description:'+5 очков за каждую следующую сферу.'},
  {id:'compact',title:'Манёвренность',description:'Все следующие этапы начинаются со змеёй длиной 2 вместо 3.'}
];
const D = [[1,0],[0,1],[-1,0],[0,-1]];
const point=(x,y)=>({x,y});
const key=p=>p.y*WIDTH+p.x;
const equal=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
const inside=p=>p.x>=0&&p.x<WIDTH&&p.y>=0&&p.y<HEIGHT;
const adjacent=p=>D.map(([dx,dy])=>point(p.x+dx,p.y+dy)).filter(inside);
const all=()=>Array.from({length:WIDTH*HEIGHT},(_,i)=>point(i%WIDTH,Math.floor(i/WIDTH)));
function hash(value) {
  let h=2166136261;
  for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
  return h>>>0 || 0xa341316c;
}
function rand(run) {
  let s=run.rng>>>0;
  s^=s<<13;s^=s>>>17;s^=s<<5;run.rng=s>>>0;
  return run.rng/4294967296;
}
function shuffled(run,values) {
  const a=values.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rand(run)*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
export function dailySeed(date=new Date()) {
  const d=date instanceof Date?date:new Date(date);
  if(!Number.isFinite(d.getTime()))throw new RangeError('Некорректная дата.');
  return hash('NEON-DAILY/'+d.toISOString().slice(0,10));
}
function blocked(run,includeBody=false){
  return new Set([...run.walls,...(run.boss?[run.boss]:[]),...(includeBody?run.body.slice(1,-1):[])].map(key));
}
function traversable(start,obstacles) {
  const seen=new Set(),queue=[];
  if(!inside(start)||obstacles.has(key(start)))return [];
  seen.add(key(start));queue.push(start);
  for(let i=0;i<queue.length;i++)for(const p of adjacent(queue[i]))if(!obstacles.has(key(p))&&!seen.has(key(p))){seen.add(key(p));queue.push(p);}
  return queue;
}
function spawnFood(run) {
  const occupied=new Set([...run.body,...run.hazards,...run.warnings].map(key));
  const options=traversable(run.body[0],blocked(run,true)).filter(p=>!occupied.has(key(p)));
  if(!options.length){run.food=null;return false;}
  run.food=options[Math.floor(rand(run)*options.length)];return true;
}
function makeWalls(run) {
  const protectedKeys=new Set();
  for(let y=8;y<=12;y++)for(let x=0;x<=8;x++)protectedKeys.add(key(point(x,y)));
  // A corner boss never overlaps the safe starting corridor.
  if(run.boss)protectedKeys.add(key(run.boss));
  const possible=all().filter(p=>p.x>0&&p.x<WIDTH-1&&p.y>0&&p.y<HEIGHT-1&&!protectedKeys.has(key(p)));
  const pattern=run.biome.pattern;
  const near=(p,x,y)=>Math.abs(p.x-x)+Math.abs(p.y-y);
  const preferred=p=>{
    const {x,y}=p;
    switch(pattern){
      // Short paired city blocks separated by broad streets.
      case 'city': return [3,4,11,12,16,17].includes(x)&&[3,4,14,15].includes(y);
      // Jagged diamond clusters with channels between them.
      case 'caves':return [[5,4],[13,5],[5,15],[15,15]].some(([cx,cy])=>near(p,cx,cy)<=2&&near(p,cx,cy)>0);
      // Two open rectangular reactor rings, with doors at the cardinal axes.
      case 'reactor':{
        const dx=Math.abs(x-12),dy=Math.abs(y-10),radius=Math.max(dx,dy);
        return (radius===3||radius===6)&&dx!==0&&dy!==0;
      }
      // Separate islands with a small open center in each cluster.
      case 'garden':return [[4,4],[14,5],[5,15],[15,15]].some(([cx,cy])=>Math.abs(x-cx)<=2&&Math.abs(y-cy)<=1&&(x!==cx||y!==cy));
      // Spaced debris field, leaves adjacent cells as movement lanes.
      case 'cosmos':return (x+y)%2===0;
      // Segmented cross through the eastern half; gaps every third cell.
      case 'core':return ((x===12&&y%4!==0)||(y===10&&x%4!==0)||(x===16&&y%4===2));
      default:return false;
    }
  };
  // Shuffle within tiers, not across them: visual motifs remain recognizable
  // while UTC seed determines the exact arrangement.
  const favored=shuffled(run,possible.filter(preferred));
  const others=shuffled(run,possible.filter(p=>!preferred(p)));
  const candidates=[...others,...favored];
  const target=Math.min(48,8+run.stage*3);
  const walls=[];
  while(candidates.length&&walls.length<target){
    const p=candidates.pop(),test=new Set([...walls,p,...(run.boss?[run.boss]:[])].map(key));
    // Keep every otherwise walkable cell connected. Bounded by grid cardinality.
    if(traversable(run.body[0],test).length===WIDTH*HEIGHT-test.size)walls.push(p);
  }
  return walls;
}
function startStage(run) {
  const index=(run.stage-1)%BIOMES.length;
  run.biome={...BIOMES[index]};
  run.goal=Math.min(14,4+Math.floor(run.stage/2));
  run.collected=0;
  run.stageTick=0;
  run.dir=0;
  run.body=[point(5,10),point(4,10),...(run.upgrades.compact?[]:[point(3,10)])];
  run.boss=run.stage%3===0?{x:15,y:4,hp:run.goal,maxHp:run.goal,name:BOSSES[(Math.floor(run.stage/3)-1)%BOSSES.length]}:null;
  run.walls=makeWalls(run);
  run.food=null;run.hazards=[];run.warnings=[];run.choices=[];run.phase='playing';run.reason='';
  if(!spawnFood(run)){run.phase='lost';run.reason='Нет доступной сферы.';}
}
export function createRun({mode='campaign',seed}={}) {
  if(!['campaign','roguelike','daily'].includes(mode))throw new RangeError('Неизвестный режим.');
  seed=seed??(mode==='daily'?dailySeed():mode==='campaign'?314159265:Math.floor(Math.random()*4294967296));
  if(typeof seed==='string'&&/^\d+$/.test(seed))seed=Number(seed);
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new RangeError('Seed: целое число от 0 до 4294967295.');
  const run={mode,seed,rng:hash(seed),width:WIDTH,height:HEIGHT,maxStage:mode==='roguelike'?30:6,stage:1,tick:0,stageTick:0,score:0,phase:'playing',upgrades:{shield:0,slow:0,bonus:0,compact:0},dir:0,reason:'',choices:[],walls:[],body:[],food:null,boss:null,hazards:[],warnings:[]};
  startStage(run);
  return run;
}
export function speed(run) {
  const base=run.mode==='daily'?125:145;
  return Math.max(75,base-Math.min(60,(run.stage-1)*7))+run.upgrades.slow*12;
}
function finishStage(run) {
  run.food=null;run.hazards=[];run.warnings=[];
  run.score+=50*run.stage;
  if(run.stage>=run.maxStage){run.phase='won';run.reason='Все этапы пройдены!';return;}
  if(run.mode==='roguelike'){
    run.phase='choice';run.choices=shuffled(run,UPGRADES.filter(u=>u.id!=='compact'||!run.upgrades.compact)).slice(0,3).map(u=>({...u}));
  }else{run.stage++;startStage(run);}
}
export function chooseUpgrade(run,id) {
  if(run.phase!=='choice'||!run.choices.some(c=>c.id===id))throw new RangeError('Это улучшение сейчас недоступно.');
  run.upgrades[id]++;
  run.stage++;
  startStage(run);
  return run;
}
function lose(run,reason){run.phase='lost';run.reason=reason;return run;}
function pulse(run) {
  // A one-step warning precedes one step of active hazard. Existing spheres and
  // snake cells are excluded when choosing warnings; the player can steer away.
  run.hazards=run.warnings;run.warnings=[];
  if(!run.boss||run.stageTick%Math.max(4,8-Math.floor(run.stage/3))!==0)return;
  const occupied=new Set([...run.body,...run.walls,...(run.food?[run.food]:[]),run.boss,...run.hazards].map(key));
  const head=run.body[0];
  const options=shuffled(run,all().filter(p=>!occupied.has(key(p))&&Math.abs(head.x-p.x)+Math.abs(head.y-p.y)<=4));
  run.warnings=options.slice(0,Math.min(8,3+Math.floor(run.stage/3)));
}
export function step(run,dir=run.dir) {
  if(run.phase!=='playing')return run;
  if(Number.isInteger(dir)&&dir>=0&&dir<4&&(dir+2)%4!==run.dir)run.dir=dir;
  run.tick++;run.stageTick++;
  const [dx,dy]=D[run.dir], head=point(run.body[0].x+dx,run.body[0].y+dy);
  if(!inside(head))return lose(run,'Столкновение с границей.');
  if(run.walls.some(p=>equal(p,head)))return lose(run,'Столкновение с препятствием.');
  if(equal(run.boss,head))return lose(run,'Столкновение со стражем.');
  const eating=equal(run.food,head);
  const body=eating?run.body:run.body.slice(0,-1);
  if(body.some(p=>equal(p,head)))return lose(run,'Столкновение с хвостом.');
  pulse(run);
  if(run.hazards.some(p=>equal(p,head))){
    if(run.upgrades.shield>0){run.upgrades.shield--;run.hazards=run.hazards.filter(p=>!equal(p,head));}
    else return lose(run,'Импульс стража.');
  }
  run.body.unshift(head);
  if(!eating){run.body.pop();return run;}
  run.collected++;
  run.score+=10+run.upgrades.bonus*5;
  if(run.boss){run.boss.hp=Math.max(0,run.boss.hp-1);if(run.boss.hp===0){run.score+=100;run.boss=null;}}
  if(run.collected>=run.goal){finishStage(run);return run;}
  if(!spawnFood(run)){return lose(run,'Нет доступного пути к сфере.');}
  return run;
}
export function snapshot(run){return JSON.parse(JSON.stringify(run));}
