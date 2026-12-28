/* Ephemeral screen-name generator: no real identity, email, service lookup,
   persistence, or history. Randomness comes exclusively from WebCrypto. */
export const ALIAS_LIMITS = Object.freeze({ minLength: 8, maxLength: 24, minCount: 1, maxCount: 10 });
export const ALIAS_FORMATS = Object.freeze(['readable','compact','handle']);
const letters='abcdefghijklmnopqrstuvwxyz';
const digits='0123456789';
const alnum=letters+digits;
// All fragments are short generic English words, not names of people,
// organizations or email/domain suggestions. Fixed width makes length exact.
const adjectives=Object.freeze([
  'aqua','arid','blue','bold','bare','calm','cool','deep',
  'dusk','fair','fast','fine','firm','fond','glad','gold',
  'gray','keen','kind','lazy','lean','lush','mild','mint',
  'neon','navy','opal','pale','pure','rare','soft','warm',
]);
const nouns=Object.freeze([
  'arch','aura','beam','bird','bolt','cove','crag','dawn',
  'deer','dune','fern','flax','foam','gale','glow','hawk',
  'haze','hill','iris','jade','lake','leaf','lily','lynx',
  'mist','moon','pine','reef','rune','star','wave','wolf',
]);

// Rejection sampling for arbitrary alphabet lengths, with a bounded failure
// path if a mocked/broken entropy provider never supplies an acceptable draw.
export function aliasRandomIndex(max,cryptoRef=globalThis.crypto){
  const range=2**32;
  if(!Number.isSafeInteger(max)||max<1||max>range)throw new RangeError('range');
  if(typeof cryptoRef?.getRandomValues!=='function')throw new Error('crypto');
  if(max===1)return 0;
  const limit=range-range%max;
  const values=new Uint32Array(1);
  try{
    for(let n=0;n<128;n++){
      cryptoRef.getRandomValues(values);
      if(values[0]<limit)return values[0]%max;
    }
  }catch{throw new Error('crypto');}
  throw new Error('crypto');
}
function pick(alphabet,cryptoRef){return alphabet[aliasRandomIndex(alphabet.length,cryptoRef)];}
function oneAlias(format,length,cryptoRef){
  if(format==='readable'){
    // Both words are four letters. The optional numeric tail never changes
    // the requested length. Every word combination has equal probability.
    return pick(adjectives,cryptoRef)+pick(nouns,cryptoRef)+
      Array.from({length:length-8},()=>pick(digits,cryptoRef)).join('');
  }
  const middle=format==='handle'?alnum+'_':alnum;
  return pick(letters,cryptoRef)+Array.from({length:length-2},()=>pick(middle,cryptoRef)).join('')+pick(alnum,cryptoRef);
}
export function generateAliases({format='readable',length=12,count=5}={},cryptoRef=globalThis.crypto){
  if(!ALIAS_FORMATS.includes(format)||!Number.isInteger(length)||length<ALIAS_LIMITS.minLength||length>ALIAS_LIMITS.maxLength||
     !Number.isInteger(count)||count<ALIAS_LIMITS.minCount||count>ALIAS_LIMITS.maxCount)throw new RangeError('range');
  if(typeof cryptoRef?.getRandomValues!=='function')throw new Error('crypto');
  const batch=new Set();
  // Sampling without replacement by rejecting duplicates gives unbiased
  // unique suggestions within this batch, without claiming external availability.
  for(let attempts=0;attempts<256&&batch.size<count;attempts++)batch.add(oneAlias(format,length,cryptoRef));
  if(batch.size!==count)throw new Error('collision');
  return [...batch];
}

const strings={
  ru:{
    title:'Псевдонимы и имена пользователя',
    help:'Случайные варианты никнеймов на латинице. Они создаются только в этом окне, не относятся к реальным людям и не являются адресами электронной почты.',
    disclaimer:'Не проверяет доступность имени в сервисах и не гарантирует анонимность. Это не пароли и не данные реальных аккаунтов.',
    format:'Формат',readable:'Читаемый: два слова (и цифры для длины > 8)',compact:'Компактный: буквы и цифры',handle:'Имя пользователя: буквы, цифры и _',
    length:'Длина (8–24 символа)',count:'Количество вариантов (1–10)',generate:'Создать варианты',clear:'Очистить',
    copy:'Копировать',copyAll:'Копировать список',copied:'Скопировано в буфер обмена.',copyWarning:'Копирование выполняется только по кнопке. После очистки окна содержимое буфера обмена может остаться в системе.',
    copyError:'Буфер обмена недоступен. Вы можете выделить текст вручную.',
    invalid:'Проверьте длину и количество вариантов.',
    unavailable:'Безопасный источник случайности недоступен. Генерация остановлена.',
    collision:'Не удалось получить уникальный набор. Попробуйте снова.',
    generated:'Создано вариантов: ',empty:'Нажмите «Создать варианты».',copiedAlias:'Копировать вариант '
  },
  en:{
    title:'Aliases and usernames',
    help:'Random Latin-character screen-name suggestions, created only in this window. They are not real identities or email addresses.',
    disclaimer:'Does not check availability on services or guarantee anonymity. These are not passwords or real account credentials.',
    format:'Format',readable:'Readable: two words (digits for length > 8)',compact:'Compact: letters and digits',handle:'Username: letters, digits and _',
    length:'Length (8–24 characters)',count:'Number of suggestions (1–10)',generate:'Generate suggestions',clear:'Clear',
    copy:'Copy',copyAll:'Copy list',copied:'Copied to clipboard.',copyWarning:'Copying happens only when you press a button. Clearing this window may leave clipboard contents on your device.',
    copyError:'Clipboard unavailable. You can select the text manually.',
    invalid:'Check the length and number of suggestions.',
    unavailable:'Secure randomness is unavailable. Generation stopped.',
    collision:'Unable to create a unique batch. Try again.',
    generated:'Suggestions created: ',empty:'Press “Generate suggestions”.',copiedAlias:'Copy suggestion '
  },
  uk:{
    title:'Псевдоніми та імена користувача',
    help:'Випадкові варіанти нікнеймів латиницею, створені тільки в цьому вікні. Це не реальні особи та не адреси електронної пошти.',
    disclaimer:'Не перевіряє доступність імені в сервісах і не гарантує анонімність. Це не паролі й не дані реальних облікових записів.',
    format:'Формат',readable:'Зручний: два слова (цифри за довжини > 8)',compact:'Компактний: літери й цифри',handle:'Ім’я користувача: літери, цифри та _',
    length:'Довжина (8–24 символи)',count:'Кількість варіантів (1–10)',generate:'Створити варіанти',clear:'Очистити',
    copy:'Копіювати',copyAll:'Копіювати список',copied:'Скопійовано до буфера обміну.',copyWarning:'Копіювання відбувається лише після натискання кнопки. Після очищення вікна вміст буфера обміну може залишитися в системі.',
    copyError:'Буфер обміну недоступний. Можна виділити текст вручну.',
    invalid:'Перевірте довжину та кількість варіантів.',
    unavailable:'Безпечне джерело випадковості недоступне. Створення зупинено.',
    collision:'Не вдалося створити унікальний набір. Спробуйте ще раз.',
    generated:'Створено варіантів: ',empty:'Натисніть «Створити варіанти».',copiedAlias:'Копіювати варіант '
  }
};

export function mountAliases(root,{lang='ru'}={}){
  const t=strings[lang]??strings.ru;
  const el=(tag,caption='',cls='')=>{const node=document.createElement(tag);node.textContent=caption;node.className=cls;return node;};
  const action=(caption,handler,cls='')=>{const node=el('button',caption,cls);node.type='button';node.addEventListener('click',handler);return node;};
  const field=(caption,control)=>{const label=el('label','','alias-field');label.append(el('span',caption),control);return label;};
  const panel=el('section','','privacy-aliases');
  const heading=el('h3',t.title),help=el('p',t.help,'alias-hint'),notice=el('p',t.disclaimer,'alias-notice');
  const form=el('form','','alias-form');
  const format=el('select');format.name='aliasFormat';
  for(const key of ALIAS_FORMATS){const option=el('option',t[key]);option.value=key;format.append(option);}
  function numeric(name,value,min,max){
    const input=el('input');input.type='number';input.inputMode='numeric';input.name=name;input.value=String(value);
    input.min=String(min);input.max=String(max);input.step='1';input.required=true;return input;
  }
  const length=numeric('aliasLength',12,ALIAS_LIMITS.minLength,ALIAS_LIMITS.maxLength);
  const count=numeric('aliasCount',5,ALIAS_LIMITS.minCount,ALIAS_LIMITS.maxCount);
  const generate=el('button',t.generate,'alias-primary');generate.type='submit';
  const reset=action(t.clear,()=>clear());
  const controls=el('div','','alias-actions');controls.append(generate,reset);
  form.append(field(t.format,format),field(t.length,length),field(t.count,count),controls);
  const results=el('ul','','alias-list');results.setAttribute('aria-label',t.title);
  const status=el('p',t.empty,'alias-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const copyAll=action(t.copyAll,()=>copy(resultsValues.join('\n')));copyAll.disabled=true;
  const copyWarning=el('p',t.copyWarning,'alias-hint');
  panel.append(heading,help,notice,form,status,results,copyAll,copyWarning);root.replaceChildren(panel);
  let resultsValues=[],revision=0,destroyed=false;
  function clear(){
    revision++;resultsValues=[];results.replaceChildren();copyAll.disabled=true;reset.disabled=true;status.textContent=t.empty;
  }
  async function copy(value){
    if(destroyed||!resultsValues.length||typeof value!=='string'||!value)return;
    const generation=revision;
    try{
      if(typeof navigator.clipboard?.writeText!=='function')throw Error('clipboard');
      await navigator.clipboard.writeText(value);
      if(generation===revision&&!destroyed)status.textContent=t.copied;
    }catch{if(generation===revision&&!destroyed)status.textContent=t.copyError;}
  }
  function render(){
    results.replaceChildren();
    for(const [index,value] of resultsValues.entries()){
      const row=el('li','','alias-item'),code=el('code',value);
      const button=action(t.copy,()=>copy(value));button.setAttribute('aria-label',t.copiedAlias+(index+1));
      row.append(code,button);results.append(row);
    }
    reset.disabled=copyAll.disabled=!resultsValues.length;
    status.textContent=t.generated+resultsValues.length;
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();clear();
    try{
      resultsValues=generateAliases({format:format.value,length:Number(length.value),count:Number(count.value)});
      render();
    }catch(error){status.textContent=error.message==='range'?t.invalid:error.message==='collision'?t.collision:t.unavailable;}
  });
  form.addEventListener('input',clear);
  const visibility=()=>{if(document.visibilityState==='hidden')clear();};
  const pagehide=()=>clear();
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pagehide);
  clear();
  return {clear,destroy(){
    destroyed=true;clear();
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);
    root.replaceChildren();
  }};
}
