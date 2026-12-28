import { compileGraph, state } from './math.js';

const COLORS = ['#37b9f1', '#f7a94b', '#a88cf3', '#48cfa0'];
const NS = 'http://www.w3.org/2000/svg';
const fmt = x => Number.isFinite(x) ? String(+x.toPrecision(7)).replace('.', ',') : '—';
const finite = Number.isFinite;
const safe = (fn, x) => { try { const y = fn(x); return finite(y) ? y : NaN; } catch { return NaN; } };

function validateInterval(left, right) {
  if (!finite(left) || !finite(right) || !(right > left) || Math.max(Math.abs(left), Math.abs(right)) > 1e6 || right-left < 1e-6) {
    throw new RangeError('Интервал: от −1 000 000 до 1 000 000, ширина не меньше 0,000001.');
  }
}

// Midpoint sampling detects many gaps even when the sampled endpoints are finite.
export function sampleCurve(fn, left, right, yMin, yMax, count = 600) {
  validateInterval(left, right); validateInterval(yMin, yMax);
  const span = yMax-yMin;
  const segments = [];
  let segment = [];
  function end() { if (segment.length > 1) segments.push(segment); segment = []; }
  function append(x,y) {
    const prev = segment.at(-1);
    if (!prev || prev[0] !== x) segment.push([x,y]);
  }
  function connect(x0,y0,x1,y1,depth) {
    const xm=(x0+x1)/2, ym=safe(fn,xm);
    const ok=[y0,y1,ym].every(finite);
    const extreme=ok && Math.max(Math.abs(y0-yMin),Math.abs(y1-yMin),Math.abs(ym-yMin))>span*6;
    const bend=ok ? Math.abs(ym/2-y0/4-y1/4)*2 : Infinity;
    const jump=ok ? Math.abs(y1-y0) : Infinity;
    if (ok && !extreme && bend < span*.035 && jump < span*.7) {
      append(x0,y0); append(x1,y1); return;
    }
    if (depth && (finite(y0)||finite(y1)||finite(ym)) && (!extreme || [y0,y1,ym].some(y=>y>=yMin && y<=yMax))) {
      connect(x0,y0,xm,ym,depth-1); connect(xm,ym,x1,y1,depth-1);
    } else end();
  }
  let x0=left,y0=safe(fn,left);
  for(let i=1;i<=count;i++) {
    const x1=left+(right-left)*i/count, y1=safe(fn,x1);
    connect(x0,y0,x1,y1,5); x0=x1; y0=y1;
  }
  end();
  return segments;
}

function polish(fn,a,b,sign) {
  for(let i=0;i<38;i++) {
    const l=a+(b-a)/3,r=b-(b-a)/3;
    const yl=safe(fn,l),yr=safe(fn,r);
    if(!finite(yl)||!finite(yr)) return NaN;
    if(sign*yl < sign*yr) b=r; else a=l;
  }
  return (a+b)/2;
}

// Numeric evidence only: reject sign changes without a near-zero residual,
// test both sides of extrema for local convergence, and deduplicate nearby hits.
export function analyzeCurves(curves, left, right, count=1000) {
  validateInterval(left,right);
  const dx=(right-left)/count;
  const intersections=[], extrema=[], coincident=[];
  const samples=curves.map(fn=>Array.from({length:count+1},(_,i)=>safe(fn,left+i*dx)));
  const xAt=i=>left+i*dx;
  const add=(arr,p,match)=> {
    if(arr.length>=100 || arr.some(q=>match(q)&&Math.abs(q.x-p.x)<dx*.25)) return;
    arr.push(p);
  };
  function continuousAt(fn,x,y,baseStep) {
    const l=safe(fn,x-baseStep),r=safe(fn,x+baseStep);
    const ll=safe(fn,x-baseStep/16),rr=safe(fn,x+baseStep/16);
    if (![l,r,ll,rr].every(finite)) return false;
    const coarse=Math.max(Math.abs(y-l),Math.abs(y-r));
    const fine=Math.max(Math.abs(y-ll),Math.abs(y-rr));
    return fine < coarse*.6 + 1e-9*Math.max(1,Math.abs(y));
  }
  for(let k=0;k<curves.length;k++){
    const fn=curves[k], ys=samples[k];
    for(let i=1;i<count;i++){
      const [a,b,c]=ys.slice(i-1,i+2);
      if(![a,b,c].every(finite)) continue;
      const sign=a>=b&&b<=c&&(a>b||b<c)?1:a<=b&&b>=c&&(a<b||b>c)?-1:0;
      if(!sign) continue;
      const x=polish(fn,xAt(i-1),xAt(i+1),sign),y=safe(fn,x);
      if(!finite(y)||!continuousAt(fn,x,y,dx/8)) continue;
      const epsilon=Math.max(dx/8,Math.abs(x)*2e-15);
      const l=safe(fn,x-epsilon),r=safe(fn,x+epsilon);
      const tol=1e-12*Math.max(1,Math.abs(y));
      if(!finite(l)||!finite(r)||sign*(l-y)<=tol||sign*(r-y)<=tol) continue;
      add(extrema,{curve:k,type:sign===1?'min':'max',x,y},p=>p.curve===k);
    }
    for(let j=k+1;j<curves.length;j++){
      const other=curves[j], diff=x=>safe(fn,x)-safe(other,x);
      const diffs=ys.map((y,i)=>y-samples[j][i]);
      if(diffs.every(d=>d===0)){coincident.push([k,j]);continue;}
      function candidate(x) {
        const y=safe(fn,x), z=safe(other,x);
        if(!finite(y)||!finite(z)||Math.abs(y-z)>1e-8*Math.max(1,Math.abs(y),Math.abs(z)))return;
        if(!continuousAt(fn,x,y,dx/64)||!continuousAt(other,x,z,dx/64))return;
        // A whole interval of overlapping curves is not an isolated intersection.
        const near=dx/8;
        if(diff(x-near)===0&&diff(x+near)===0)return;
        add(intersections,{curves:[k,j],x,y:(y/2+z/2)},p=>p.curves[0]===k&&p.curves[1]===j);
      }
      for(let i=0;i<=count;i++){
        const d=diffs[i]; if(!finite(d))continue;
        if(d===0)candidate(xAt(i));
        if(i<count && finite(diffs[i+1]) && Math.sign(d)*Math.sign(diffs[i+1])<0){
          let a=xAt(i),b=xAt(i+1),da=d;
          for(let t=0;t<45;t++){
            const mid=(a+b)/2,dm=diff(mid);
            if(!finite(dm)){a=b=NaN;break;}
            if(dm===0){a=b=mid;break;}
            if(Math.sign(dm)===Math.sign(da)){a=mid;da=dm;}else b=mid;
          }
          if(finite(a))candidate((a+b)/2);
        }
        // Tangencies (no sign change): minimize the absolute difference.
        if(i>0&&i<count&&finite(diffs[i-1])&&finite(diffs[i+1])&&Math.abs(d)<Math.abs(diffs[i-1])&&Math.abs(d)<Math.abs(diffs[i+1])) {
          const x=polish(t=>Math.abs(diff(t)),xAt(i-1),xAt(i+1),1);
          if(finite(x))candidate(x);
        }
      }
    }
  }
  return {intersections:intersections.sort((a,b)=>a.x-b.x),extrema:extrema.sort((a,b)=>a.x-b.x),coincident};
}

const node=(tag,attrs={},label)=>{const a=document.createElement(tag);for(const [k,v] of Object.entries(attrs)) a.setAttribute(k,v);if(label!=null)a.textContent=label;return a;};
const svg=(tag,attrs={},label)=>{const a=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);if(label!=null)a.textContent=label;return a;};
function niceTicks(lo,hi,n=7) {
  const size=(hi-lo)/n, power=10**Math.floor(Math.log10(size));
  const step=[1,2,5,10].find(v=>v*power>=size)*power;
  const result=[];for(let i=Math.ceil(lo/step);i*step<=hi&&result.length<20;i++)result.push(i*step);
  return result;
}

export function mountGraph(container,ctx={}) {
  const wrap=node('section',{class:'ms-graph'});
  const css=node('style');
  css.textContent='.ms-graph{display:grid;gap:14px;min-width:0}.ms-graph h3,.ms-graph h4,.ms-graph p{margin:0}.ms-graph .mg-card{background:var(--panel,#151b28);border:1px solid var(--line,#394357);border-radius:14px;padding:14px;display:grid;gap:11px;min-width:0}.ms-graph .mg-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.ms-graph label{display:grid;gap:5px;font-size:.88rem;min-width:0;flex:1}.ms-graph input,.ms-graph select,.ms-graph button{min-height:40px;max-width:100%;border:1px solid var(--line,#394357);background:var(--panel,#151b28);color:inherit;border-radius:8px;padding:7px;box-sizing:border-box;font:inherit}.ms-graph input[type=number]{width:100%;min-width:65px}.ms-graph input[type=range]{width:100%;padding:0;accent-color:var(--accent,#37b9f1)}.ms-graph .mg-formula{display:flex;align-items:center;gap:9px}.ms-graph .mg-formula input{flex:1;min-width:0}.ms-graph .mg-dot{width:12px;height:12px;border-radius:50%;flex:none}.ms-graph .mg-plot{width:100%;height:auto;min-height:180px;border:1px solid var(--line,#394357);border-radius:10px;background:var(--bg,#111722);display:block}.ms-graph small{color:var(--secondary,#a2adc4);line-height:1.55}.ms-graph .mg-scroll{overflow:auto;max-height:320px}.ms-graph table{border-collapse:collapse;width:100%;font-size:.84rem;white-space:nowrap}.ms-graph td,.ms-graph th{padding:7px;border-bottom:1px solid var(--line,#394357);text-align:left}.ms-graph .mg-error{color:#ef9189}.ms-graph button{cursor:pointer}.ms-graph .mg-primary{background:var(--accent,#37b9f1);color:var(--panel,#111722);font-weight:bold}.ms-graph button:focus-visible,.ms-graph input:focus-visible{outline:2px solid var(--accent,#37b9f1);outline-offset:2px}@media(max-width:480px){.ms-graph .mg-card{padding:10px}.ms-graph .mg-formula{gap:6px}.ms-graph label{flex:1 1 40%}}';
  wrap.append(css,node('h3',{},'Лаборатория графиков'),node('small',{},'Сравнивайте до четырёх функций от x, изменяйте параметр a и исследуйте точки на выбранном интервале.'));
  const control=node('div',{class:'mg-card'}), formulas=node('div',{class:'mg-formulas'}), fields=[];
  const examples=node('div',{class:'mg-row'});
  const error=node('p',{class:'mg-error',role:'status'});
  const addButton=(parent,label,fn,primary=false)=>{const b=node('button',{type:'button',...(primary?{class:'mg-primary'}:{})},label);b.onclick=fn;parent.append(b);return b;};
  for(let k=0;k<4;k++){
    const row=node('label',{class:'mg-formula'}),dot=node('span',{class:'mg-dot','aria-hidden':'true'});dot.style.background=COLORS[k];
    const input=node('input',{type:'text',maxlength:'4096',placeholder:'Необязательная функция','aria-label':'Функция '+(k+1),spellcheck:'false'});
    input.value=['x^2-a','a*x','',''][k];fields.push(input);row.append(dot,node('span',{},'f'+(k+1)),input);formulas.append(row);
  }
  control.append(formulas,examples);
  for(const [label,values] of [['Парабола + прямая',['x^2-a','a*x']],['Тригонометрия',['sin(a*x)','cos(x)']],['Разрывы',['1/x','tan(x)']],['Касание',['(x-a)^2','0']]]) addButton(examples,label,()=>{fields.forEach((f,i)=>f.value=values[i]||'');render(true);});
  const ranges=node('div',{class:'mg-row'});
  const num=(parent,label,value,min,max,step='any')=>{const l=node('label',{},label),i=node('input',{type:'number',step,min,max,value});l.append(i);parent.append(l);return i;};
  const from=num(ranges,'x от',-10,-1e6,1e6),to=num(ranges,'x до',10,-1e6,1e6),low=num(ranges,'y от',-10,-1e6,1e6),high=num(ranges,'y до',10,-1e6,1e6);
  control.append(ranges);
  const param=node('div',{class:'mg-row'}),pLabel=node('label',{},'Параметр a (−10…10)'),slider=node('input',{type:'range',min:-10,max:10,step:'.1',value:1,'aria-label':'Параметр a'}),aValue=node('output',{},'1');
  pLabel.append(slider);param.append(pLabel,aValue);control.append(param);
  const buttons=node('div',{class:'mg-row'});
  addButton(buttons,'Построить',()=>render(),true);addButton(buttons,'Подобрать Y',()=>render(true));addButton(buttons,'Сбросить вид',()=>{from.value=low.value=-10;to.value=high.value=10;render();});control.append(buttons,error);
  const plotCard=node('div',{class:'mg-card'}),plot=svg('svg',{viewBox:'0 0 640 360',class:'mg-plot',role:'img','aria-label':'Графики функций'});
  plotCard.append(plot,node('small',{},'Цвета совпадают с формулами. Точки показывают найденные численные пересечения и экстремумы. График может пропустить узкие разрывы или точки.'));
  const resultCard=node('div',{class:'mg-card'}),results=node('div',{class:'mg-scroll','aria-live':'polite'});
  resultCard.append(node('h4',{},'Исследование интервала'),node('small',{},'Приблизительные изолированные пересечения и локальные экстремумы внутри выбранного диапазона X (не доказательство; возможны пропуски). До 100 результатов каждого типа.'),results);
  const tableCard=node('div',{class:'mg-card'}),tableHead=node('div',{class:'mg-row'}),tableSize=num(tableHead,'Строки (2–101)',11,2,101,1),tableBox=node('div',{class:'mg-scroll'});
  tableCard.append(node('h4',{},'Таблица значений'),tableHead,tableBox);
  tableHead.style.maxWidth='240px';
  wrap.append(control,plotCard,resultCard,tableCard);container.replaceChildren(wrap);
  function table(parent,headers,rows) {
    const t=node('table'),thead=node('thead'),tr=node('tr');
    headers.forEach(h=>tr.append(node('th',{scope:'col'},h)));thead.append(tr);t.append(thead);
    const body=node('tbody');rows.forEach(row=>{const r=node('tr');row.forEach(v=>r.append(node('td',{},v)));body.append(r);});t.append(body);parent.replaceChildren(t);
  }
  let timer=0,dead=false;
  function render(fit=false){
    try{
      error.textContent='';
      const left=from.valueAsNumber,right=to.valueAsNumber;
      validateInterval(left,right);
      const a=slider.valueAsNumber;aValue.textContent='a = '+fmt(a);
      const opts=typeof ctx.options==='function'?ctx.options():ctx.options||ctx;
      const curves=fields.flatMap((f,i)=>{
        if(!f.value.trim())return [];
        try{return [{i,fn:compileGraph(f.value,{angle:opts.angle||state.angle,variables:{...opts.variables,a}})}];}
        catch(e){throw Error('f'+(i+1)+': '+e.message);}
      });
      if(!curves.length)throw Error('Введите хотя бы одну функцию.');
      if(fit){
        const ys=curves.flatMap(c=>Array.from({length:201},(_,i)=>safe(c.fn,left+(right-left)*i/200))).filter(finite).sort((a,b)=>a-b);
        if(ys.length){
          const skip=Math.floor(ys.length*.02),min=Math.max(-950000,ys[skip]),max=Math.min(950000,ys.at(-1-skip));
          if(max>=min){const pad=Math.max((max-min)*.12,.001,Math.abs(min)*.01);low.value=Number(Math.max(-1e6,min-pad).toPrecision(9));high.value=Number(Math.min(1e6,max+pad).toPrecision(9));}
        }
      }
      const yMin=low.valueAsNumber,yMax=high.valueAsNumber;
      validateInterval(yMin,yMax);
      const count=tableSize.valueAsNumber;if(!Number.isInteger(count)||count<2||count>101)throw Error('Таблица: укажите 2–101 строк.');
      const X=x=>50+(x-left)/(right-left)*570,Y=y=>15+(yMax-y)/(yMax-yMin)*312;
      plot.replaceChildren();
      const clipId='mg-clip-'+Math.random().toString(36).slice(2),defs=svg('defs'),clip=svg('clipPath',{id:clipId});clip.append(svg('rect',{x:50,y:15,width:570,height:312}));defs.append(clip);plot.append(defs);
      const grid=svg('g',{stroke:'var(--line,#394357)',fill:'var(--secondary,#a2adc4)','font-size':12});
      niceTicks(left,right).forEach(v=>{grid.append(svg('line',{x1:X(v),y1:15,x2:X(v),y2:327,stroke:v===0?'currentColor':'var(--line,#394357)'}),svg('text',{x:X(v),y:346,'text-anchor':'middle',stroke:'none'},fmt(v)));});
      niceTicks(yMin,yMax).forEach(v=>{grid.append(svg('line',{x1:50,y1:Y(v),x2:620,y2:Y(v),stroke:v===0?'currentColor':'var(--line,#394357)'}),svg('text',{x:44,y:Y(v)+4,'text-anchor':'end',stroke:'none'},fmt(v)));});plot.append(grid);
      const chart=svg('g',{'clip-path':'url(#'+clipId+')'});
      for(const {fn,i} of curves){
        const d=sampleCurve(fn,left,right,yMin,yMax).map(segment=>segment.map(([x,y],j)=>(j?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join(' ')).join(' ');
        chart.append(svg('path',{d,fill:'none',stroke:COLORS[i],'stroke-width':2.6,'stroke-linecap':'round','stroke-linejoin':'round','vector-effect':'non-scaling-stroke'}));
      }
      const analysis=analyzeCurves(curves.map(c=>c.fn),left,right);
      for(const item of [...analysis.intersections,...analysis.extrema]){
        if(item.y>=yMin&&item.y<=yMax)chart.append(svg('circle',{cx:X(item.x),cy:Y(item.y),r:item.curves?4:3,fill:item.curves?'#fff':COLORS[curves[item.curve].i],stroke:'#202535','stroke-width':1.4}));
      }
      plot.append(chart);
      const name=k=>'f'+(curves[k].i+1);
      const rows=[...analysis.intersections.map(p=>[name(p.curves[0])+' ∩ '+name(p.curves[1]),fmt(p.x),fmt(p.y)]),...analysis.extrema.map(p=>[name(p.curve)+' · '+(p.type==='min'?'минимум':'максимум'),fmt(p.x),fmt(p.y)]),...analysis.coincident.map(([i,j])=>[name(i)+' и '+name(j)+' совпадают на выборке','—','—'])];
      if(rows.length)table(results,['Точка','x ≈','y ≈'],rows);else results.replaceChildren(node('p',{},'На интервале точки не найдены численным методом.'));
      table(tableBox,['x',...curves.map((_,k)=>name(k))],Array.from({length:count},(_,i)=>{const x=left+(right-left)*i/(count-1);return [fmt(x),...curves.map(c=>fmt(safe(c.fn,x)))];}));
    }catch(e){error.textContent=e.message;plot.replaceChildren();results.replaceChildren();tableBox.replaceChildren();}
  }
  slider.oninput=()=>{aValue.textContent='a = '+fmt(slider.valueAsNumber);clearTimeout(timer);timer=setTimeout(()=>{if(!dead)render();},80);};
  tableSize.onchange=()=>render();for(const f of [...fields,from,to,low,high])f.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();render();}});
  render(true);
  return ()=>{dead=true;clearTimeout(timer);wrap.remove();};
}
