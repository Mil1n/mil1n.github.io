/** Unmodified browser widget: same-origin server endpoints required. */
const COPY={
  ru:{title:'Проверка безопасности',subtitle:'MIL1N CAPTCHA',start:'Начать проверку',loading:'Загружаем задание…',verifying:'Проверяем…',ok:'Проверка пройдена',okHint:'Теперь можно отправить форму.',error:'Не получилось. Получите новое задание.',wrong:'Ответ неверный. Попробуйте новое задание.',expired:'Время проверки истекло. Получите новое задание.',rate:'Слишком много попыток. Подождите немного.',renew:'Новое задание',text:'Текстовое задание',visual:'Задание с фигурами',tile:'Фигура',privacy:'Без отслеживания · проверка на сайте'},
  en:{title:'Security check',subtitle:'MIL1N CAPTCHA',start:'Start verification',loading:'Loading challenge…',verifying:'Verifying…',ok:'Verification complete',okHint:'You can now submit the form.',error:'Something went wrong. Request a new challenge.',wrong:'Incorrect answer. Try a new challenge.',expired:'Verification expired. Request a new challenge.',rate:'Too many attempts. Please wait a moment.',renew:'New challenge',text:'Text challenge',visual:'Shape challenge',tile:'Tile',privacy:'No tracking · verified by this site'}
};
const idPattern=/^[A-Za-z0-9_-]{32}$/;
function validateChallenge(data,mode){
  if(!data||typeof data.challengeId!=='string'||!idPattern.test(data.challengeId)||data.mode!==mode||typeof data.prompt!=='string'||data.prompt.length>160||
    !Array.isArray(data.choices)||data.choices.length!==(mode==='shapes'?6:3))throw Error('invalid_response');
  const ids=new Set();
  for(const item of data.choices){
    if(!item||typeof item.id!=='string'||!idPattern.test(item.id)||ids.has(item.id))throw Error('invalid_response');
    ids.add(item.id);
    if(mode==='shapes'&&(typeof item.image!=='string'||item.image.length>20000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(item.image)))throw Error('invalid_response');
    if(mode==='math'&&(typeof item.label!=='string'||!/^\d{1,3}$/.test(item.label)))throw Error('invalid_response');
  }
  return data;
}
export function mountCaptcha(target,{endpoint='/captcha',action='contact',lang='ru',theme='auto',mode='shapes',fieldName='captchaToken',onVerified=()=>{}}={}){
  const root=typeof target==='string'?document.querySelector(target):target;
  if(!(root instanceof HTMLElement))throw TypeError('Captcha container not found');
  const base=new URL(endpoint,location.href);
  if(base.origin!==location.origin||!['http:','https:'].includes(base.protocol)||base.search||base.hash||base.username||base.password)throw Error('CAPTCHA requires a same-origin server');
  if(!/^[a-zA-Z0-9_-]{1,64}$/.test(action)||!['ru','en'].includes(lang)||!['auto','light','dark'].includes(theme)||!['shapes','math'].includes(mode)||!/^[a-zA-Z0-9_-]{1,64}$/.test(fieldName))throw TypeError('Invalid CAPTCHA options');
  const t=COPY[lang],path=base.pathname.replace(/\/$/,'');
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const button=(label,cls)=>{const n=el('button',cls,label);n.type='button';return n;};
  root.classList.add('mil1n-captcha');root.dataset.theme=theme;root.lang=lang;
  const header=el('div','mc-header'),brandIcon=el('span','mc-icon','◆');brandIcon.setAttribute('aria-hidden','true');
  const titleWrap=el('div','mc-titles');titleWrap.append(el('strong','mc-title',t.title),el('span','mc-brand',t.subtitle));header.append(brandIcon,titleWrap);
  const hidden=el('input');hidden.type='hidden';hidden.name=fieldName;hidden.value='';
  const start=button(t.start,'mc-primary mc-start');
  const question=el('p','mc-question');question.hidden=true;question.tabIndex=-1;
  const choices=el('div','mc-choices');choices.hidden=true;choices.setAttribute('role','group');choices.setAttribute('aria-label',t.title);
  const status=el('p','mc-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const actions=el('div','mc-actions'),renew=button(t.renew,'mc-secondary'),switchMode=button(mode==='shapes'?t.text:t.visual,'mc-secondary');
  renew.hidden=true;actions.append(renew,switchMode);
  const footer=el('p','mc-footer',t.privacy);
  root.replaceChildren(header,hidden,start,question,choices,status,actions,footer);
  let current=null,token='',tokenUntil=0,controller=null,sequence=0,expiryTimer=null,destroyed=false,busy=false;
  function notify(message,state=''){status.textContent=message;root.dataset.state=state;}
  function clearToken(){
    token='';tokenUntil=0;hidden.value='';if(expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null;}
  }
  function setBusy(value){busy=value;start.disabled=value;renew.disabled=value;switchMode.disabled=value;for(const b of choices.querySelectorAll('button'))b.disabled=value;}
  function hideQuestion(){current=null;question.hidden=true;choices.hidden=true;choices.replaceChildren();}
  async function send(route,body,signal){
    const res=await fetch(path+'/'+route,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
    const result=await res.json().catch(()=>({code:'invalid_response'}));
    if(!res.ok){const err=Error(typeof result.code==='string'?result.code:'request_failed');err.code=result.code;throw err;}
    return result;
  }
  const humanError=err=>err?.code==='wrong_answer'?t.wrong:err?.code==='invalid_challenge'?t.expired:err?.code==='rate_limited'?t.rate:t.error;
  function newController(){controller?.abort();controller=new AbortController();return {seq:++sequence,signal:controller.signal};}
  function showError(err){hideQuestion();renew.hidden=false;start.hidden=true;notify(humanError(err),'error');}
  async function load(focus=false){
    if(destroyed)return;clearToken();hideQuestion();setBusy(true);start.hidden=true;renew.hidden=false;switchMode.textContent=mode==='shapes'?t.text:t.visual;notify(t.loading,'busy');
    const {seq,signal}=newController();
    try{
      const data=validateChallenge(await send('challenge',{action,mode,lang},signal),mode);
      if(destroyed||seq!==sequence)return;
      current=data;question.textContent=data.prompt;question.hidden=false;choices.hidden=false;choices.dataset.mode=mode;notify('');
      data.choices.forEach((item,index)=>{
        const b=button(item.label??'','mc-choice');b.setAttribute('aria-label',item.label??t.tile+' '+(index+1));
        if(item.image){const img=el('img');img.src=item.image;img.alt='';img.width=104;img.height=86;b.append(img);}
        b.addEventListener('click',()=>submit(item.id));choices.append(b);
      });
      if(focus)question.focus();
    }catch(err){if(!signal.aborted&&!destroyed&&seq===sequence)showError(err);}
    finally{if(seq===sequence&&!destroyed)setBusy(false);}
  }
  async function submit(choiceId){
    if(busy||destroyed||!current)return;const challengeId=current.challengeId;
    setBusy(true);notify(t.verifying,'busy');const {seq,signal}=newController();
    try{
      const data=await send('verify',{action,challengeId,choiceId},signal);
      if(destroyed||seq!==sequence)return;
      if(typeof data.token!=='string'||!idPattern.test(data.token)||!Number.isFinite(data.expiresInMs)||data.expiresInMs<=0||data.expiresInMs>3600000)throw Error('invalid_response');
      token=data.token;tokenUntil=Date.now()+data.expiresInMs;hidden.value=token;hideQuestion();
      notify(t.ok+' · '+t.okHint,'ok');
      expiryTimer=setTimeout(()=>{clearToken();notify(t.expired,'error');},data.expiresInMs);
      // Consumers read the hidden field or getToken(); this is UI state only.
      try{onVerified(token);root.dispatchEvent(new CustomEvent('mil1n-captcha:verified',{detail:{token}}));}catch{/* integration callback cannot invalidate a server ticket */}
    }catch(err){if(!signal.aborted&&!destroyed&&seq===sequence)showError(err);}
    finally{if(seq===sequence&&!destroyed)setBusy(false);}
  }
  start.addEventListener('click',()=>load(true));renew.addEventListener('click',()=>load(true));
  switchMode.addEventListener('click',()=>{mode=mode==='shapes'?'math':'shapes';load(true);});
  return Object.freeze({
    getToken(){if(token&&Date.now()>=tokenUntil)clearToken();return token;},
    reset(){return load(false);},
    destroy(){destroyed=true;sequence++;controller?.abort();clearToken();root.replaceChildren();root.classList.remove('mil1n-captcha');delete root.dataset.theme;delete root.dataset.state;}
  });
}
