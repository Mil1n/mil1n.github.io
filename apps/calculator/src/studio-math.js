import { parse, parseLocaleInput, constants, functions } from './parser.js';

const fail = message => { throw new Error(message); };
const finite = n => Number.isFinite(n) ? (Object.is(n, -0) ? 0 : n) : fail('Результат не является конечным числом.');
const fmt = n => String(Number(finite(n).toPrecision(11)));
const eps = 1e-12;
function number(raw) {
  const value = String(raw).trim().replace(',', '.').replace('−', '-');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) fail('Введите конечное число.');
  return finite(Number(value));
}

export function parseMatrix(raw) {
  if (typeof raw !== 'string' || raw.length > 10000) fail('Слишком много данных.');
  const rows = raw.trim().split(/[\n;]+/).map(line => line.trim().split(/\s+/).map(number));
  if (!rows.length || rows.length > 6 || rows[0].length > 7 || rows.some(row => row.length !== rows[0].length)) fail('Нужна прямоугольная таблица: до 6 строк, до 7 столбцов.');
  return rows;
}
const validate = (a, maxCols = 6) => {
  if (!Array.isArray(a) || a.length < 1 || a.length > 6 || !Array.isArray(a[0]) || a[0].length < 1 || a[0].length > maxCols || a.some(row => !Array.isArray(row) || row.length !== a[0].length || row.some(x => !Number.isFinite(x)))) fail('Некорректная матрица.');
};
const square = a => { validate(a); if (a.length !== a[0].length) fail('Нужна квадратная матрица.'); };
const matrixText = a => a.map(row => row.map(fmt).join('   ')).join('\n');
const scaled = (rows, col) => Math.max(...rows.map(row => Math.abs(row[col])));

// Gaussian elimination, using partial pivoting after scaling coefficient rows.
// The tolerance is relative to each row's coefficient scale.
function eliminate(a, rhs = [], { normalizeRows = false } = {}) {
  const n = a.length, m = a[0].length;
  const rows = a.map((row, i) => [...row, ...(rhs[i] || [])]);
  const steps = [];
  let det = 1, r = 0;
  const pivots = [];
  if (normalizeRows) {
    for (let i = 0; i < n; i++) {
      const scale = Math.max(...a[i].map(Math.abs));
      if (scale === 0) continue;
      rows[i] = rows[i].map(x => finite(x / scale));
      if (scale !== 1) steps.push('R' + (i + 1) + ' ← R' + (i + 1) + ' / ' + fmt(scale));
    }
  }
  for (let col = 0; col < m && r < n; col++) {
    let p = r;
    for (let i = r + 1; i < n; i++) if (Math.abs(rows[i][col]) > Math.abs(rows[p][col])) p = i;
    const threshold = normalizeRows ? eps : eps * scaled(a, col);
    if (Math.abs(rows[p][col]) <= threshold) continue;
    if (p !== r) {
      [rows[r], rows[p]] = [rows[p], rows[r]];
      det *= -1;
      steps.push('R' + (r + 1) + ' ↔ R' + (p + 1));
    }
    const pivot = rows[r][col];
    det *= pivot;
    rows[r] = rows[r].map(x => finite(x / pivot));
    steps.push('R' + (r + 1) + ' ← R' + (r + 1) + ' / ' + fmt(pivot));
    for (let i = 0; i < n; i++) {
      if (i === r) continue;
      const factor = rows[i][col];
      if (!factor) continue;
      rows[i] = rows[i].map((x, j) => finite(x - factor * rows[r][j]));
      rows[i][col] = 0;
      steps.push('R' + (i + 1) + ' ← R' + (i + 1) + ' − (' + fmt(factor) + ')R' + (r + 1));
    }
    pivots.push(col);
    r++;
  }
  return { rows, pivots, det, steps };
}

export function solveSystem(augmented) {
  validate(augmented, 7);
  const variables = augmented[0].length - 1;
  if (variables < 1) fail('Добавьте столбец свободных членов.');
  const a = augmented.map(row => row.slice(0, -1));
  const b = augmented.map(row => [row.at(-1)]);
  const { rows, pivots, steps } = eliminate(a, b, { normalizeRows: true });
  const inconsistent = rows.slice(pivots.length).some(row => Math.abs(row.at(-1)) > eps * Math.max(1, ...rows.map(x => Math.abs(x.at(-1)))));
  steps.push('Ранг матрицы коэффициентов: ' + pivots.length + '; неизвестных: ' + variables + '.');
  if (inconsistent) return { kind: 'none', rows, pivots, steps };
  if (pivots.length < variables) return { kind: 'infinite', rows, pivots, steps, free: Array.from({length:variables}, (_,j) => j).filter(j => !pivots.includes(j)) };
  const solution = Array(variables);
  pivots.forEach((col, i) => { solution[col] = finite(rows[i].at(-1)); });
  const residual = Math.max(...a.map((row,i) => Math.abs(finite(row.reduce((s,x,j) => s+x*solution[j],0)-b[i][0]))));
  steps.push('Максимальная невязка |Ax − b|: ' + fmt(residual) + '.');
  return { kind: 'unique', solution, residual, rows, pivots, steps };
}

export function matrixOperation(op, a, b) {
  validate(a);
  if (op === 'transpose') return { value: a[0].map((_,j)=>a.map(row=>row[j])), steps:['Меняем местами строки и столбцы.'] };
  if (op === 'det' || op === 'inverse') {
    square(a);
    const identity = a.map((row,i)=>row.map((_,j)=>Number(i===j)));
    const decomp = eliminate(a, op === 'inverse' ? identity : []);
    if(op==='det') return {value: decomp.pivots.length < a.length ? 0 : finite(decomp.det), steps: [...decomp.steps, 'Учитываем перестановки строк и произведение ведущих элементов.'] };
    if(decomp.pivots.length < a.length) fail('Матрица вырожденная или численно близка к вырожденной: обратная не может быть надёжно вычислена.');
    return {value:decomp.rows.map(row=>row.slice(a.length)),steps:['Приписываем единичную матрицу [A | I].',...decomp.steps,'Получаем [I | A⁻¹].']};
  }
  validate(b);
  if(op==='add' || op==='subtract'){
    if(a.length!==b.length||a[0].length!==b[0].length) fail('Размеры матриц должны совпадать.');
    return {value:a.map((row,i)=>row.map((v,j)=>finite(op==='add'?v+b[i][j]:v-b[i][j]))),steps:['Выполняем операцию над соответствующими элементами.']};
  }
  if(op==='multiply'){
    if(a[0].length!==b.length) fail('Число столбцов A должно равняться числу строк B.');
    return {value:a.map(row=>b[0].map((_,j)=>finite(row.reduce((s,v,k)=>s+v*b[k][j],0)))),steps:['Каждый элемент Cᵢⱼ — скалярное произведение строки Aᵢ и столбца Bⱼ.']};
  }
  fail('Неизвестная операция.');
}

export function complexOperation(op, a, b = [0,0]) {
  const [x,y]=a.map(finite),[u,v]=b.map(finite);
  if (op === 'abs') return {value:finite(Math.hypot(x,y)),steps:['|z| = √(a² + b²).']};
  if (op === 'arg') {
    if(x===0&&y===0) fail('Аргумент нуля не определён.');
    return {value:finite(Math.atan2(y,x)),steps:['arg(z) = atan2(b, a), в радианах.']};
  }
  if(op==='conjugate') return {value:[x,-y],steps:['Сопряжение: a + bi → a − bi.']};
  if(op==='add'||op==='subtract') return {value:[finite(op==='add'?x+u:x-u),finite(op==='add'?y+v:y-v)],steps:['Складываем или вычитаем действительные и мнимые части отдельно.']};
  if(op==='multiply') return {value:[finite(x*u-y*v),finite(x*v+y*u)],steps:['(a + bi)(c + di) = (ac − bd) + (ad + bc)i.']};
  if(op==='divide'){
    const scale=Math.max(Math.abs(u),Math.abs(v));
    if(!scale) fail('Деление на комплексный ноль.');
    const c=u/scale,d=v/scale,den=c*c+d*d,ar=x/scale,ai=y/scale;
    return {value:[finite((ar*c+ai*d)/den),finite((ai*c-ar*d)/den)],steps:['Домножаем числитель и знаменатель на сопряжённое: (ac + bd + (bc − ad)i)/(c² + d²).']};
  }
  fail('Неизвестная операция.');
}

export function realFunction(expression) {
  if(typeof expression!=='string'||expression.length>300) fail('Функция должна быть не длиннее 300 символов.');
  const tree=parse(parseLocaleInput(expression).expr);
  const allowed=new Set(['sin','cos','tan','asin','acos','atan','sqrt','cbrt','ln','log','exp','abs']);
  function compile(node){
    if(node.type==='number') return ()=>node.value;
    if(node.type==='name'){
      if(node.name==='x')return x=>x;
      if(Object.hasOwn(constants,node.name))return ()=>constants[node.name];
      fail('Разрешены только x и константы pi, e.');
    }
    if(node.type==='group')return compile(node.arg);
    if(node.type==='unary'){const f=compile(node.arg);return node.op==='-'?x=>finite(-f(x)):f;}
    if(node.type==='binary'){
      const l=compile(node.left),r=compile(node.right);
      const ops={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b,'^':(a,b)=>a**b};
      return x=>finite(ops[node.op](l(x),r(x)));
    }
    if(node.type==='call'&&allowed.has(node.name)){
      const f=compile(node.args[0]);
      return x=>{const a=f(x);if(node.name==='tan'&&Math.abs(Math.cos(a))<1e-12)fail('Тангенс не определён в этой точке.');return finite(functions[node.name](a));};
    }
    fail('Используйте обычные арифметические операции и действительные функции; без единиц, присваиваний и факториала.');
  }
  const fn=compile(tree);
  return x=>finite(fn(finite(x)));
}

// Restricted algebraic extraction (degree ≤ 12); only polynomial operations.
function polynomial(expression){
  if(typeof expression!=='string'||expression.length>300)fail('Функция должна быть не длиннее 300 символов.');
  const tree=parse(parseLocaleInput(expression).expr);
  const trim=a=>{while(a.length>1&&a.at(-1)===0)a.pop();return a.map(finite);};
  const add=(a,b,sign)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0)+sign*(b[i]||0)));
  const multiply=(a,b)=>{
    if(a.length+b.length-2>12)fail('Поддерживаются полиномы до степени 12.');
    const c=Array(a.length+b.length-1).fill(0);
    a.forEach((v,i)=>b.forEach((w,j)=>{c[i+j]=finite(c[i+j]+v*w);}));
    return trim(c);
  };
  function visit(node){
    if(node.type==='number')return[node.value];
    if(node.type==='name'&&node.name==='x')return[0,1];
    if(node.type==='name'&&Object.hasOwn(constants,node.name))return[constants[node.name]];
    if(node.type==='group')return visit(node.arg);
    if(node.type==='unary')return visit(node.arg).map(v=>node.op==='-'?-v:v);
    if(node.type==='binary'){
      const a=visit(node.left),b=visit(node.right);
      if(node.op==='+')return add(a,b,1);
      if(node.op==='-')return add(a,b,-1);
      if(node.op==='*')return multiply(a,b);
      if(node.op==='/'&&b.length===1&&b[0]!==0)return trim(a.map(v=>v/b[0]));
      if(node.op==='^'&&b.length===1&&Number.isInteger(b[0])&&b[0]>=0&&b[0]<=12){
        let result=[1];for(let i=0;i<b[0];i++)result=multiply(result,a);return result;
      }
    }
    fail('Для полиномиального метода нужны только степени x с целым неотрицательным показателем, числа и арифметика (степень ≤ 12).');
  }
  return trim(visit(tree));
}
function polynomialText(a){
  const terms=[];
  for(let n=a.length-1;n>=0;n--){
    const c=a[n];if(!c)continue;
    const sign=c<0?'−':'+';const m=Math.abs(c);
    const word=(n&&m===1?'':fmt(m))+(n?'x'+(n>1?'^'+n:''):'');
    terms.push((terms.length?' '+sign+' ':c<0?'−':'')+word);
  }
  return terms.join('')||'0';
}
export function polynomialAnalysis(op,expression){
  const a=polynomial(expression),steps=['Приводим подобные: f(x) = '+polynomialText(a)+'.'];
  let coeffs;
  if(op==='poly-derivative'){
    coeffs=a.slice(1).map((v,i)=>finite(v*(i+1)));if(!coeffs.length)coeffs=[0];
    steps.push('Правило степени: (c·x^n)′ = n·c·x^(n−1); константа даёт ноль.');
    a.forEach((v,n)=>{if(v)steps.push(polynomialText(Array(n).fill(0).concat(v))+' → '+(n?polynomialText(Array(n-1).fill(0).concat(v*n)):'0'));});
  }else if(op==='poly-integral'){
    coeffs=[0,...a.map((v,i)=>finite(v/(i+1)))];
    steps.push('Интегрируем каждое слагаемое: ∫c·x^n dx = c·x^(n+1)/(n+1).');
    a.forEach((v,n)=>{if(v)steps.push(polynomialText(Array(n).fill(0).concat(v))+' → '+polynomialText(Array(n+1).fill(0).concat(v/(n+1))));});
  }else fail('Неизвестная операция.');
  steps.push('Числовые коэффициенты представлены с округлением.');
  const formula=polynomialText(coeffs)+(op==='poly-integral'?' + C':'');
  return {formula,coeffs,steps};
}

export function derivative(expr,x) {
  const f=realFunction(expr);
  finite(x);
  const h=Math.max(1,Math.abs(x))*1e-4;
  if(x+h===x||x-h===x) fail('Слишком большая точка для численного метода.');
  const fx=f(x);
  const coarse=finite((f(x+h)-f(x-h))/(2*h));
  const half=h/2, plus=f(x+half),minus=f(x-half);
  const fine=finite((plus-minus)/(2*half));
  const left=finite((fx-minus)/half),right=finite((plus-fx)/half);
  if(Math.abs(left-right)>1e-2*Math.max(1,Math.abs(left),Math.abs(right))) fail('Левая и правая оценки существенно различаются: производная может не существовать или метод неточен.');
  const value=finite((4*fine-coarse)/3),error=finite(Math.abs(value-fine));
  if(error>1e-3*Math.max(1,Math.abs(value))) fail('Оценки не сходятся. Численный метод здесь ненадёжен.');
  return {value,error,steps:['Центральная разность: (f(x+h) − f(x−h))/(2h).','h = '+fmt(h)+'; оценка = '+fmt(coarse)+'.','h/2 = '+fmt(half)+'; оценка = '+fmt(fine)+'.','Уточняем по Ричардсону; проверяем левую и правую разности.','Разница оценок ≈ '+fmt(error)+'. Это не строгая граница ошибки.']};
}

export function integral(expr,a,b){
  const f=realFunction(expr);
  finite(a);finite(b);
  if(a===b){f(a);return{value:0,error:0,steps:['Пределы совпадают: интеграл равен нулю.']};}
  const width=finite(b-a);
  function simpson(n){
    const h=width/n;
    if(a+h===a||b-h===b)fail('Слишком малый шаг.');
    let sum=finite(f(a)+f(b));
    for(let i=1;i<n;i++)sum=finite(sum+(i%2?4:2)*f(a+i*h));
    return finite(sum*h/3);
  }
  let n=128,prev=simpson(n),curr,error;
  const steps=['Составная формула Симпсона: h/3 · [f(a) + 4f(a+h) + 2f(a+2h) + … + f(b)].','n = '+n+'; S ≈ '+fmt(prev)+'.'];
  while(n<4096){
    n*=2;curr=simpson(n);error=finite(Math.abs(curr-prev)/15);
    steps.push('n = '+n+'; S ≈ '+fmt(curr)+'.');
    if(n>=512&&error<=1e-9*Math.max(1,Math.abs(curr)))return{value:curr,error,steps:[...steps,'Разница оценок / 15 ≈ '+fmt(error)+'. Это не строгая граница ошибки; метод рассчитан на гладкие функции.']};
    prev=curr;
  }
  fail('До 4096 интервалов оценки не сошлись. Проверьте функцию и возможные разрывы.');
}

export function mountMath(container,ctx={}){
  // Static trusted markup only; user input and results are assigned as text.
  container.innerHTML=`
    <section class="studio-card"><h3>Матрицы и системы уравнений</h3>
      <p>До 6 неизвестных и строк. Коэффициенты через пробел, строки с новой строки или через ;. Десятичные числа через точку или запятую. Для системы последняя колонка — свободные члены.</p>
      <form class="studio-form" data-math="matrix">
        <label>Операция <select name="op"><option value="system">Система Ax = b</option><option value="add">A + B</option><option value="subtract">A − B</option><option value="multiply">A × B</option><option value="transpose">Aᵀ</option><option value="det">Определитель A</option><option value="inverse">A⁻¹</option></select></label>
        <label>Матрица A <textarea name="a" rows="4" required>2 1 5\n1 -1 1</textarea></label>
        <label data-second>Матрица B <textarea name="b" rows="3">1 2\n3 4</textarea></label>
        <button type="submit">Вычислить матрицу</button>
      </form><div class="studio-result" role="status" aria-live="polite"></div><details hidden><summary>Шаги решения</summary><ol></ol></details>
    </section>
    <section class="studio-card"><h3>Комплексные числа</h3><p>z = a + bi. Аргумент в радианах.</p>
      <form class="studio-form" data-math="complex">
        <label>Операция <select name="op"><option value="add">z₁ + z₂</option><option value="subtract">z₁ − z₂</option><option value="multiply">z₁ × z₂</option><option value="divide">z₁ / z₂</option><option value="abs">Модуль |z₁|</option><option value="arg">Аргумент</option><option value="conjugate">Сопряжённое</option></select></label>
        <label>Re(z₁) <input name="a" value="3" inputmode="decimal" required></label>
        <label>Im(z₁) <input name="b" value="4" inputmode="decimal" required></label>
        <label data-second>Re(z₂) <input name="c" value="1" inputmode="decimal"></label>
        <label data-second>Im(z₂) <input name="d" value="-2" inputmode="decimal"></label>
        <button type="submit">Вычислить комплексное число</button>
      </form><div class="studio-result" role="status" aria-live="polite"></div><details hidden><summary>Шаги решения</summary><ol></ol></details>
    </section>
    <section class="studio-card"><h3>Математический анализ</h3><p>Для полиномов доступна формула по правилу степени (числовые коэффициенты округлены). Для других гладких функций — численные приближения, углы в радианах. Несобственные интегралы не поддерживаются.</p>
      <form class="studio-form" data-math="analysis">
        <label>Действие <select name="op"><option value="derivative">Производная в точке</option><option value="integral">Определённый интеграл</option><option value="poly-derivative">Производная полинома (формула)</option><option value="poly-integral">Первообразная полинома (формула)</option></select></label>
        <label>f(x) <input name="expr" value="x^2" maxlength="300" required></label>
        <label data-point><span data-first>Точка x</span> <input name="a" value="2" inputmode="decimal" required></label>
        <label data-second>Верхний предел b <input name="b" value="3" inputmode="decimal"></label>
        <button type="submit">Вычислить</button>
      </form><div class="studio-result" role="status" aria-live="polite"></div><details hidden><summary>Шаги решения</summary><ol></ol></details>
    </section>`;
  for(const form of container.querySelectorAll('form[data-math]')){
    const mode=form.dataset.math,op=form.elements.op,section=form.parentElement;
    const result=section.querySelector('.studio-result'),details=section.querySelector('details'),list=details.querySelector('ol');
    function update(){
      const show=mode==='matrix'?['add','subtract','multiply'].includes(op.value):mode==='complex'?['add','subtract','multiply','divide'].includes(op.value):op.value==='integral';
      for(const field of form.querySelectorAll('[data-second]')){
        field.hidden=!show;field.querySelector('textarea,input').disabled=!show;
      }
      if(mode==='analysis'){
        form.querySelector('[data-first]').textContent=show?'Нижний предел a':'Точка x';
        const symbolic=op.value.startsWith('poly-');const point=form.querySelector('[data-point]');
        point.hidden=symbolic;form.elements.a.disabled=symbolic;
      }
      result.textContent='';details.hidden=true;
    }
    op.addEventListener('change',update);form.addEventListener('input',()=>{result.textContent='';details.hidden=true;});update();
    form.addEventListener('submit',event=>{
      event.preventDefault();result.textContent='';details.hidden=true;list.replaceChildren();
      try{
        const data=Object.fromEntries(new FormData(form));let info,output;
        if(mode==='matrix'){
          const a=parseMatrix(data.a);
          if(data.op==='system'){
            info=solveSystem(a);
            output=info.kind==='unique'?info.solution.map((x,i)=>'x'+(i+1)+' ≈ '+fmt(x)).join('; '):info.kind==='none'?'Система несовместна (численная оценка).':'Бесконечно много решений (численная оценка); свободные переменные: '+info.free.map(i=>'x'+(i+1)).join(', ');
            output+='\nПриведённая матрица:\n'+matrixText(info.rows);
          }else{
            info=matrixOperation(data.op,a,data.b===undefined?undefined:parseMatrix(data.b));
            output=typeof info.value==='number'?'≈ '+fmt(info.value):matrixText(info.value);
          }
        } else if(mode==='complex'){
          info=complexOperation(data.op,[number(data.a),number(data.b)],data.c===undefined?undefined:[number(data.c),number(data.d)]);
          output=Array.isArray(info.value)?fmt(info.value[0])+(info.value[1]<0?' − ':' + ')+fmt(Math.abs(info.value[1]))+'i':'≈ '+fmt(info.value);
        } else if(data.op.startsWith('poly-')){
          info=polynomialAnalysis(data.op,data.expr);
          output=(data.op==='poly-integral'?'F(x) = ':'f′(x) = ')+info.formula;
        } else {
          info=data.op==='integral'?integral(data.expr,number(data.a),number(data.b)):derivative(data.expr,number(data.a));
          output='≈ '+fmt(info.value)+'; разница оценок ≈ '+fmt(info.error);
        }
        const pre=document.createElement('div');pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';pre.textContent=output;result.append(pre);
        for(const step of info.steps){const li=document.createElement('li');li.textContent=step;list.append(li);}
        details.hidden=false;
        if(typeof ctx.record==='function')ctx.record({label:section.querySelector('h3').textContent,input:Object.values(data).join(' · '),result:output,steps:info.steps});
      }catch(error){result.textContent=error.message||'Не удалось вычислить.';}
    });
  }
}
