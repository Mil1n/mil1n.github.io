/* Local visual preview only. Never returns an authorization token. */
const shapes=[
  {name:'круг',svg:'<circle cx="32" cy="32" r="20" fill="currentColor"/>'},
  {name:'квадрат',svg:'<rect x="14" y="14" width="36" height="36" rx="1" fill="currentColor"/>'},
  {name:'треугольник',svg:'<path d="M32 9 55 51H9Z" fill="currentColor"/>'},
  {name:'ромб',svg:'<path d="M32 8 53 32 32 56 11 32Z" fill="currentColor"/>'},
  {name:'звезду',svg:'<path d="m32 5 7 17 19 1-15 12 5 18-16-10-16 10 5-18L6 23l19-1Z" fill="currentColor"/>'},
  {name:'шестиугольник',svg:'<path d="m32 8 21 12v24L32 56 11 44V20Z" fill="currentColor"/>'}
];

const q=document.getElementById('preview-question'),choices=document.getElementById('preview-choices'),status=document.getElementById('preview-status'),toggle=document.getElementById('preview-switch');
let mode='shapes';
function shuffled(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function render(focus=false){
  choices.replaceChildren();status.textContent='';status.removeAttribute('data-preview-state');
  toggle.textContent=mode==='shapes'?'Текстовое задание':'Задание с фигурами';
  let items,answer;
  if(mode==='shapes'){items=shuffled(shapes);answer=items[Math.floor(Math.random()*items.length)];q.textContent='Найдите '+answer.name;}
  else{const a=1+Math.floor(Math.random()*9),b=1+Math.floor(Math.random()*9);answer=a+b;items=shuffled([answer-1,answer,answer+2]);q.textContent='Сколько будет '+a+' + '+b+'?';}
  items.forEach((value,i)=>{
    const button=document.createElement('button');button.type='button';button.className='preview-tile';button.setAttribute('aria-label',mode==='shapes'?'Фигура '+(i+1):String(value));
    if(mode==='shapes'){
      // These are static author-written icons, not data from third parties.
      button.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 64">'+value.svg+'</svg>';
    }else{button.textContent=String(value);button.classList.add('preview-math');}
    button.addEventListener('click',()=>{
      [...choices.querySelectorAll('button')].forEach(b=>b.disabled=true);
      status.textContent=value===answer?'Верно! Это лишь демонстрация.':'Ответ неверный. Нажмите «Новое задание».';
      status.dataset.previewState=value===answer?'ok':'error';
    });choices.append(button);
  });
  if(focus)q.focus();
}
document.getElementById('preview-renew').addEventListener('click',()=>render(true));
toggle.addEventListener('click',()=>{mode=mode==='shapes'?'math':'shapes';render(true);});
render();
