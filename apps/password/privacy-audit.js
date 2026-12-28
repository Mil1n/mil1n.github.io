/* Privacy Studio account hygiene self-assessment. No accounts, secrets or network. */
export const AUDIT_SCHEMA='milinpass-account-audit';
export const AUDIT_VERSION=1;
export const MAX_AUDIT_BYTES=8192;
export const AUDIT_STATUSES=['yes','no','unknown','na'];
const categories=[
  {id:'passwords',name:['Пароли','Passwords','Паролі']},
  {id:'access',name:['Вход и восстановление','Sign-in & recovery','Вхід і відновлення']},
  {id:'review',name:['Активность и устройства','Activity & devices','Активність і пристрої']},
  {id:'habits',name:['Безопасные привычки','Safe habits','Безпечні звички']}
];
export const AUDIT_ITEMS=[
  {id:'unique',category:'passwords',priority:3,
    question:['У каждого важного аккаунта уникальный пароль?','Does every important account have a unique password?','Кожен важливий акаунт має унікальний пароль?'],
    action:['Замените повторяющиеся пароли на отдельные, случайно сгенерированные. Начните с почты и важных аккаунтов.','Replace reused passwords with distinct randomly generated ones. Start with email and important accounts.','Замініть повторювані паролі на окремі, випадково згенеровані. Почніть із пошти та важливих акаунтів.']},
  {id:'strong',category:'passwords',priority:3,
    question:['Пароли длинные, случайные и без предсказуемых шаблонов?','Are passwords long, random and free of predictable patterns?','Паролі довгі, випадкові та без передбачуваних шаблонів?'],
    action:['Используйте генератор длинных случайных паролей; не создавайте вариации одного старого пароля.','Use a long random password generator; avoid variations of an old password.','Використовуйте генератор довгих випадкових паролів; не створюйте варіації старого пароля.']},
  {id:'manager',category:'passwords',priority:2,
    question:['Пароли хранятся в защищённом менеджере, а не в открытых заметках?','Are passwords kept in a protected password manager, rather than plain notes?','Паролі зберігаються в захищеному менеджері, а не у відкритих нотатках?'],
    action:['Перейдите на надёжный защищённый менеджер паролей с уникальной мастер-фразой; не храните пароль в открытых файлах.','Use a reputable protected password manager with a unique master passphrase; avoid plaintext files.','Перейдіть на надійний захищений менеджер паролів з унікальною майстер-фразою; не зберігайте пароль у відкритих файлах.']},
  {id:'compromised',category:'passwords',priority:3,
    question:['Известные скомпрометированные пароли уже заменены?','Have known compromised passwords been replaced?','Відомі скомпрометовані паролі вже замінено?'],
    action:['Если пароль был раскрыт, смените его через официальный сайт, завершите неизвестные сеансы и проверьте восстановление. Не вводите пароль в случайные сервисы проверки.','If a password was exposed, change it on the official site, revoke unfamiliar sessions and review recovery. Do not enter it into random checking services.','Якщо пароль було розкрито, змініть його на офіційному сайті, завершіть невідомі сеанси та перевірте відновлення. Не вводьте пароль у випадкові сервіси перевірки.']},
  {id:'mfa',category:'access',priority:3,
    question:['Включена многофакторная аутентификация (MFA), если она доступна?','Is multi-factor authentication (MFA) enabled where available?','Увімкнено багатофакторну автентифікацію (MFA), якщо вона доступна?'],
    action:['Включите MFA в настройках безопасности официального сервиса. Предпочтите устойчивый к фишингу способ, если доступен.','Enable MFA in the official service’s security settings. Prefer a phishing-resistant option if available.','Увімкніть MFA в налаштуваннях безпеки офіційного сервісу. Надайте перевагу стійкому до фішингу способу, якщо доступний.']},
  {id:'passkey',category:'access',priority:2,
    question:['Для поддерживаемых аккаунтов настроен ключ доступа (passkey) или аппаратный ключ?','Are passkeys or hardware security keys configured for supported accounts?','Для акаунтів із підтримкою налаштовано ключ доступу (passkey) або апаратний ключ?'],
    action:['Проверьте поддержку passkey или аппаратного ключа в настройках входа. Убедитесь, что у вас остаётся безопасный способ восстановления.','Check sign-in settings for passkeys or hardware keys and retain a safe recovery option.','Перевірте підтримку passkey або апаратного ключа в налаштуваннях входу. Переконайтеся, що залишається безпечний спосіб відновлення.']},
  {id:'recoverycodes',category:'access',priority:3,
    question:['Резервные коды восстановления защищены и доступны вам при потере устройства?','Are recovery codes protected and available to you if a device is lost?','Резервні коди відновлення захищені та доступні вам у разі втрати пристрою?'],
    action:['Сохраните резервные коды отдельно от основного устройства в защищённом месте. Никому их не сообщайте и не вводите сюда.','Store recovery codes separately from the primary device in a protected place. Never share them or enter them here.','Зберігайте резервні коди окремо від основного пристрою в захищеному місці. Нікому їх не повідомляйте та не вводьте сюди.']},
  {id:'recovery',category:'access',priority:3,
    question:['Способы восстановления доступа актуальны и защищены?','Are account recovery methods up to date and protected?','Способи відновлення доступу актуальні та захищені?'],
    action:['Проверьте официальные настройки восстановления, удалите недоступные или незнакомые варианты и защитите резервную почту.','Review official recovery settings, remove inaccessible or unfamiliar options and protect the recovery email.','Перевірте офіційні налаштування відновлення, видаліть недоступні або незнайомі варіанти та захистіть резервну пошту.']},
  {id:'sessions',category:'review',priority:3,
    question:['Список активных сеансов и подключённых устройств недавно проверен?','Have active sessions and connected devices been reviewed recently?','Список активних сеансів і підключених пристроїв нещодавно перевірено?'],
    action:['В официальных настройках завершите незнакомые или ненужные сеансы. При подозрении на компрометацию проверьте пароль и MFA.','Use official settings to revoke unfamiliar or unnecessary sessions. If compromise is suspected, review the password and MFA.','В офіційних налаштуваннях завершіть незнайомі або непотрібні сеанси. Якщо підозрюєте компрометацію, перевірте пароль і MFA.']},
  {id:'alerts',category:'review',priority:2,
    question:['Уведомления о новых входах и важных изменениях включены, если доступны?','Are new sign-in and security-change alerts enabled where available?','Сповіщення про нові входи та важливі зміни увімкнено, якщо доступні?'],
    action:['Включите уведомления в самом сервисе. Если предупреждение выглядит подозрительным, откройте сервис самостоятельно, не переходя по ссылке из письма.','Enable alerts within the service. If a warning looks suspicious, open the service directly instead of following an email link.','Увімкніть сповіщення в самому сервісі. Якщо попередження виглядає підозріло, відкрийте сервіс самостійно, не переходячи за посиланням із листа.']},
  {id:'apps',category:'review',priority:2,
    question:['Доступ сторонних приложений и старых интеграций проверен?','Have third-party app access and old integrations been reviewed?','Доступ сторонніх застосунків і старих інтеграцій перевірено?'],
    action:['В настройках подключённых приложений отзовите доступ у незнакомых и больше не используемых сервисов.','In connected-app settings, revoke access for unfamiliar and unused services.','У налаштуваннях підключених застосунків відкличте доступ у незнайомих і більше не використовуваних сервісів.']},
  {id:'updates',category:'habits',priority:2,
    question:['Браузер, операционная система и приложения регулярно обновляются?','Are the browser, operating system and apps updated regularly?','Браузер, операційна система та застосунки регулярно оновлюються?'],
    action:['Устанавливайте обновления из официальных источников и включите автоматические обновления, когда это подходит.','Install updates from official sources and enable automatic updates when appropriate.','Установлюйте оновлення з офіційних джерел та увімкніть автоматичні оновлення, коли це доречно.']},
  {id:'lock',category:'habits',priority:2,
    question:['Устройства защищены блокировкой экрана и не остаются разблокированными без присмотра?','Are devices protected by screen locks and locked when unattended?','Пристрої захищені блокуванням екрана і не залишаються розблокованими без нагляду?'],
    action:['Установите защищённую блокировку экрана, короткое время автоматической блокировки и не оставляйте открытые сеансы без присмотра.','Use a secure screen lock, a short auto-lock timeout and avoid leaving sessions unattended.','Установіть захищене блокування екрана, короткий час автоматичного блокування та не залишайте відкриті сеанси без нагляду.']},
  {id:'phishing',category:'habits',priority:3,
    question:['Неожиданные запросы пароля, кода или подтверждения входа проверяются независимо?','Are unexpected requests for passwords, codes or sign-in approval independently verified?','Неочікувані запити пароля, коду або підтвердження входу перевіряються незалежно?'],
    action:['Открывайте официальный сервис самостоятельно, проверяйте адрес и не отправляйте одноразовые коды или коды восстановления другим людям.','Open the official service directly, verify its address and never send one-time or recovery codes to others.','Відкривайте офіційний сервіс самостійно, перевіряйте адресу та не надсилайте одноразові коди або коди відновлення іншим людям.']}
];
const ids=AUDIT_ITEMS.map(item=>item.id);
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function emptyAudit(){return Object.fromEntries(ids.map(id=>[id,'unknown']));}
export function validateAuditAnswers(raw){
  if(!plain(raw)||Object.keys(raw).length!==ids.length||ids.some(id=>!own(raw,id)||!AUDIT_STATUSES.includes(raw[id])))throw new Error('invalid');
  return Object.fromEntries(ids.map(id=>[id,raw[id]]));
}
export function summarizeAudit(answers){
  answers=validateAuditAnswers(answers);
  const counts={yes:0,no:0,unknown:0,na:0};
  for(const status of Object.values(answers))counts[status]++;
  const total=ids.length,reviewed=total-counts.unknown,applicable=total-counts.na;
  return {...counts,total,reviewed,applicable,coverage:Math.round(reviewed/total*100)};
}
export function auditRecommendations(answers){
  answers=validateAuditAnswers(answers);
  return AUDIT_ITEMS.filter(item=>['no','unknown'].includes(answers[item.id]))
    .map(item=>({...item,status:answers[item.id]}))
    .sort((a,b)=>b.priority-a.priority||Number(b.status==='no')-Number(a.status==='no'));
}
export function serializeAudit(answers){
  return JSON.stringify({schema:AUDIT_SCHEMA,version:AUDIT_VERSION,answers:validateAuditAnswers(answers)},null,2)+'\n';
}
export function parseAudit(text){
  if(typeof text!=='string'||text.length>MAX_AUDIT_BYTES||new TextEncoder().encode(text).length>MAX_AUDIT_BYTES)throw new Error('tooLarge');
  let raw;try{raw=JSON.parse(text);}catch{throw new Error('invalid');}
  if(!plain(raw)||Object.keys(raw).length!==3||raw.schema!==AUDIT_SCHEMA||raw.version!==AUDIT_VERSION||!own(raw,'answers'))throw new Error('invalid');
  return validateAuditAnswers(raw.answers);
}
const L={
  heading:['Аудит безопасности аккаунтов','Account security audit','Аудит безпеки акаунтів'],
  intro:['Отметьте меры, которые вы действительно проверили в важных аккаунтах. Это самостоятельная оценка, а не сканирование или гарантия защиты.','Mark the measures you have actually checked in important accounts. This is a self-assessment, not a scan or safety guarantee.','Позначте заходи, які ви дійсно перевірили у важливих акаунтах. Це самооцінка, а не сканування чи гарантія захисту.'],
  privacy:['Не вводите имена аккаунтов, адреса, пароли или коды. Ответы находятся только в памяти этой страницы и исчезнут после перезагрузки или смены языка.','Do not enter account names, addresses, passwords or codes. Answers stay only in this page’s memory and disappear on reload or language change.','Не вводьте імена акаунтів, адреси, паролі або коди. Відповіді зберігаються лише в пам’яті цієї сторінки та зникнуть після перезавантаження або зміни мови.'],
  yes:['Да','Yes','Так'],no:['Нет','No','Ні'],unknown:['Не знаю / не проверено','Unknown / not reviewed','Не знаю / не перевірено'],na:['Не применимо','Not applicable','Не застосовується'],
  reviewed:['Проверено','Reviewed','Перевірено'],confirmed:['Подтверждённые меры','Confirmed measures','Підтверджені заходи'],
  coverage:['Охват ответов','Review coverage','Охоплення відповідей'],
  coverageNote:['Охват показывает ответы «да», «нет» и «не применимо». Он не оценивает безопасность; неприменимые меры не считаются подтверждёнными.','Coverage counts yes, no and not applicable responses. It is not a security score; not-applicable measures are not confirmed safeguards.','Охоплення враховує відповіді «так», «ні» та «не застосовується». Це не оцінка безпеки; незастосовні заходи не є підтвердженими.'],
  actions:['Что улучшить','What to improve','Що покращити'],high:['Высокий приоритет','High priority','Високий пріоритет'],medium:['Следующий шаг','Next step','Наступний крок'],
  check:['Проверьте: ','Review: ','Перевірте: '],fix:['Улучшите: ','Improve: ','Покращте: '],
  done:['По вашим ответам нет непроверенных или отрицательных пунктов. Это не гарантия защищённости.','Your answers show no unknown or negative items. This does not guarantee security.','За вашими відповідями немає неперевірених або негативних пунктів. Це не гарантія захищеності.'],
  export:['Скачать JSON ответов','Download answer JSON','Завантажити JSON відповідей'],
  import:['Импорт JSON ответов','Import answer JSON','Імпорт JSON відповідей'],
  fileNote:['Файл содержит только идентификаторы общих пунктов и статусы. Экспорт и импорт выполняются вручную; берегите файл, если не хотите раскрывать свои привычки безопасности.','The file contains only generic checklist IDs and statuses. Import/export is manual; keep the file private if you do not want to reveal your security habits.','Файл містить лише ідентифікатори загальних пунктів і статуси. Експорт та імпорт виконуються вручну; зберігайте файл приватно, якщо не хочете розкривати свої звички безпеки.'],
  preview:['Предпросмотр импорта','Import preview','Попередній перегляд імпорту'],replace:['Заменить текущие ответы','Replace current answers','Замінити поточні відповіді'],
  cancel:['Отмена','Cancel','Скасувати'],reset:['Сбросить ответы','Reset answers','Скинути відповіді'],
  resetAsk:['Сбросить все ответы этого аудита?','Reset all answers in this audit?','Скинути всі відповіді цього аудиту?'],
  imported:['Ответы заменены.','Answers replaced.','Відповіді замінено.'],
  invalid:['Не удалось прочитать файл аудита. Ответы не изменены.','Could not read the audit file. Answers were not changed.','Не вдалося прочитати файл аудиту. Відповіді не змінено.'],
  tooLarge:['Файл слишком большой.','The file is too large.','Файл завеликий.'],
  resetDone:['Ответы сброшены.','Answers reset.','Відповіді скинуто.'],
};
export function mountAudit(root,{lang='ru'}={}){
  const doc=root.ownerDocument,win=doc.defaultView,index=lang==='en'?1:lang==='uk'?2:0;
  const t=k=>L[k][index], local=entry=>entry[index];
  const el=(tag,text,cls)=>{const a=doc.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const button=(title,fn,cls='audit-button')=>{const b=el('button',title,cls);b.type='button';b.addEventListener('click',fn);return b;};
  const card=()=>el('section',undefined,'audit-card');
  const controls=()=>el('div',undefined,'audit-actions');
  let answers=emptyAudit(),pending=null,epoch=0,disposed=false;
  const panel=el('section',undefined,'privacy-audit');
  const summary=card(),checklist=el('div',undefined,'audit-grid'),recs=card(),transfer=card();
  const status=el('p',undefined,'audit-status');status.setAttribute('role','status');
  const preview=el('div',undefined,'audit-import-preview');
  const selects=new Map();
  function renderSummary(){
    const s=summarizeAudit(answers);
    summary.replaceChildren(el('h3',t('coverage')),el('p',t('reviewed')+': '+s.reviewed+'/'+s.total+' · '+s.coverage+'%'));
    const progress=el('progress');progress.max=s.total;progress.value=s.reviewed;progress.setAttribute('aria-label',t('coverage'));summary.append(progress);
    const counts=el('div',undefined,'audit-metrics');
    for(const key of AUDIT_STATUSES){const cell=el('div');cell.append(el('small',t(key)),el('strong',String(s[key])));counts.append(cell);}
    summary.append(counts,el('p',t('confirmed')+': '+(s.applicable?s.yes+'/'+s.applicable:'—')),el('p',t('coverageNote'),'audit-hint'));
  }
  function renderRecs(){
    recs.replaceChildren(el('h3',t('actions')));
    const items=auditRecommendations(answers);
    if(!items.length){recs.append(el('p',t('done'),'audit-hint'));return;}
    const list=el('ul',undefined,'audit-recommendations');
    for(const item of items){
      const li=el('li',undefined,'audit-recommendation');
      li.append(el('span',t(item.priority===3?'high':'medium'),item.priority===3?'audit-high':'audit-medium'));
      li.append(el('strong',t(item.status==='no'?'fix':'check')+local(item.question)),el('p',local(item.action),'audit-hint'));
      list.append(li);
    }
    recs.append(list);
  }
  function refresh(){for(const [id,select] of selects)select.value=answers[id];renderSummary();renderRecs();}
  for(const category of categories){
    const c=card();c.append(el('h3',local(category.name)));
    for(const item of AUDIT_ITEMS.filter(item=>item.category===category.id)){
      const row=el('label',undefined,'audit-row'),question=el('span',local(item.question)),select=el('select');
      select.setAttribute('aria-label',local(item.question));
      for(const value of ['unknown','yes','no','na']){const option=el('option',t(value));option.value=value;select.append(option);}
      select.value=answers[item.id];selects.set(item.id,select);
      select.addEventListener('change',()=>{answers={...answers,[item.id]:select.value};pending=null;preview.replaceChildren();epoch++;status.textContent='';renderSummary();renderRecs();});
      row.append(question,select);c.append(row);
    }checklist.append(c);
  }
  function clear(){epoch++;pending=null;preview.replaceChildren();file.value='';status.textContent='';}
  const download=button(t('export'),()=>{
    const blob=new win.Blob([serializeAudit(answers)],{type:'application/json;charset=utf-8'});
    const url=win.URL.createObjectURL(blob),a=el('a');a.href=url;a.download='milinpass-audit.json';a.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);
  });
  const file=el('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label',t('import'));
  const fileLabel=el('label',t('import'));fileLabel.append(file);
  file.addEventListener('change',async()=>{
    const selected=file.files?.[0],ticket=++epoch;file.value='';pending=null;preview.replaceChildren();status.textContent='';
    if(!selected)return;
    try{
      if(selected.size>MAX_AUDIT_BYTES)throw new Error('tooLarge');
      const imported=parseAudit(await selected.text());
      if(disposed||ticket!==epoch)return;
      pending=imported;const s=summarizeAudit(imported);
      const box=card();box.append(el('h4',t('preview')),el('p',t('reviewed')+': '+s.reviewed+'/'+s.total+' · '+t('yes')+': '+s.yes+' · '+t('no')+': '+s.no+' · '+t('na')+': '+s.na));
      const row=controls();
      row.append(button(t('replace'),()=>{
        if(!pending)return;
        answers=pending;clear();refresh();status.textContent=t('imported');
      },'audit-button audit-primary'),button(t('cancel'),clear));
      box.append(row);preview.append(box);
    }catch(error){if(!disposed&&ticket===epoch)status.textContent=t(error?.message==='tooLarge'?'tooLarge':'invalid');}
  });
  const reset=button(t('reset'),()=>{
    if(!win.confirm(t('resetAsk')))return;
    answers=emptyAudit();clear();refresh();status.textContent=t('resetDone');
  });
  const row=controls();row.append(download,reset);
  transfer.append(row,fileLabel,el('p',t('fileNote'),'audit-hint'),preview,status);
  panel.append(el('h2',t('heading')),el('p',t('intro'),'audit-hint'),el('p',t('privacy'),'audit-hint'),summary,checklist,recs,transfer);
  root.replaceChildren(panel);refresh();
  return {clear,destroy(){disposed=true;clear();answers=emptyAudit();root.replaceChildren();}};
}
