'use strict';
// MIL1N OS 2.3. All work below is local. No account data or application secrets are read.
const extraPrefs=()=>{const p=storage.read('appearance-v1',null);return p&&typeof p==='object'&&!Array.isArray(p)?p:{accent:'mint',motion:true,wall:''}};
const accentColors={mint:'#8aefba',blue:'#85c9ff',violet:'#c6a9ff',gold:'#ffd48c',rose:'#ffa7ce'};
const wallChoices=[
 ['aurora','Аврора','Aurora','Градиент · зелёный','Gradient · green'],
 ['violet','Сумерки','Twilight','Градиент · фиолетовый','Gradient · violet'],
 ['ember','Закат','Ember','Градиент · тёплый','Gradient · warm'],
 ['mono','Графит','Graphite','Градиент · серый','Gradient · gray'],
 ['cosmic','Космос','Cosmos','Планета и звёзды','Planet and stars'],
 ['alpine','Альпийский рассвет','Alpine dawn','Горы и туман','Mountains and mist'],
 ['neon','Неоновый горизонт','Neon horizon','Ретроволна','Retrowave'],
 ['ocean','Океан','Ocean','Глубина и волны','Depth and waves'],
 ['dunes','Песчаные дюны','Dunes','Пустыня на закате','Sunset desert'],
 ['moon','Лунная ночь','Moonlight','Тихий лунный пейзаж','Quiet lunar vista'],
 ['grid','Чертёж','Blueprint','Техническая геометрия','Technical geometry'],
 ['ink','Цветные чернила','Ink flow','Абстрактные волны','Abstract waves']
];
const appearanceObject=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const cleanWallImage=v=>typeof v==='string'&&v.length<1500000&&/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';
function displayPrefs(p=extraPrefs()){
 const d=appearanceObject(p.display);
 return {density:['compact','normal','large'].includes(d.density)?d.density:'normal',dock:d.dock==='compact'?'compact':'normal',effects:d.effects!==false}
}
function surfacePrefs(id=currentSpaceId,p=extraPrefs()){
 const s=appearanceObject(appearanceObject(p.surface)[id]);
 return {dim:Number.isInteger(s.dim)&&s.dim>=0&&s.dim<=60?s.dim:0,mark:s.mark!==false}
}
function storedCustomWall(id=currentSpaceId,p=extraPrefs()){return cleanWallImage(appearanceObject(p.wall)[id])}
function visibleCustomWall(id=currentSpaceId,p=extraPrefs()){return appearanceObject(p.wallMode)[id]==='preset'?'':storedCustomWall(id,p)}
function appearance(){
 const p=extraPrefs(),display=displayPrefs(p),id=activeWorkspace()?.id||currentSpaceId,surface=surfacePrefs(id,p),image=visibleCustomWall(id,p);
 document.documentElement.style.setProperty('--accent',accentColors[p.accent]||accentColors.mint);
 document.body.classList.toggle('reduce-motion',p.motion===false);
 document.body.classList.toggle('reduce-effects',!display.effects);
 document.body.classList.toggle('hide-wall-mark',!surface.mark);
 document.body.dataset.iconDensity=display.density;document.body.dataset.dockSize=display.dock;
 document.body.style.setProperty('--wall-dim',String(surface.dim/100));document.body.style.setProperty('--custom-wall',image?'url("'+image+'")':'none')
}
function storeAppearance(next){
 try{const oldDock=displayPrefs().dock;localStorage.setItem('mil1n-desktop:appearance-v1',JSON.stringify(next));appearance();if(oldDock!==displayPrefs(next).dock){applyIconPositions();updateWindowScales();for(const window of win.values())if(!window.maximized&&!window.minimized&&!compact())geometry(window,{x:window.el.offsetLeft,y:window.el.offsetTop,w:window.el.offsetWidth,h:window.el.offsetHeight})}return true}
 catch{toast(E('Не удалось сохранить оформление: локальное хранилище недоступно или переполнено.','Could not save appearance: local storage is unavailable or full.'));return false}
}
// Theme Studio — data-only looks, no executable or remote theme resources.
const themePacks=[
 {id:'night-district',name:'Night District',ru:'Night District',detail:['Киберпанк · неоновый горизонт','Cyberpunk · neon horizon'],wallpaper:'neon',accent:'violet',density:'compact',dock:'compact',effects:true,dim:15,mark:true},
 {id:'orbital',name:'Orbital',ru:'Orbital',detail:['Космос · глубокий синий','Space · deep blue'],wallpaper:'cosmic',accent:'blue',density:'normal',dock:'normal',effects:true,dim:10,mark:true},
 {id:'oceanic',name:'Oceanic',ru:'Oceanic',detail:['Глубина · спокойная мята','Depth · calm mint'],wallpaper:'ocean',accent:'mint',density:'normal',dock:'compact',effects:true,dim:5,mark:false},
 {id:'golden-hour',name:'Golden Hour',ru:'Golden Hour',detail:['Тёплый свет · крупные ярлыки','Warm light · large icons'],wallpaper:'dunes',accent:'gold',density:'large',dock:'normal',effects:true,dim:15,mark:false},
 {id:'focus-grid',name:'Focus Grid',ru:'Focus Grid',detail:['Чертёж · компактно, без размытия','Blueprint · compact, no blur'],wallpaper:'grid',accent:'mint',density:'compact',dock:'compact',effects:false,dim:20,mark:false},
 {id:'ink-flow',name:'Ink Flow',ru:'Ink Flow',detail:['Абстракция · розовый акцент','Abstract · rose accent'],wallpaper:'ink',accent:'rose',density:'normal',dock:'normal',effects:true,dim:10,mark:true}
];
const themeFields=['format','name','wallpaper','accent','density','dock','effects','dim','mark'];
function themePreset(p,name=p.name){return {format:'mil1n-theme-preset-1',name,wallpaper:p.wallpaper,accent:p.accent,density:p.density,dock:p.dock,effects:p.effects,dim:p.dim,mark:p.mark}}
function validateThemePreset(x){
 const fail=()=>{throw Error(E('Неверный формат темы: допустимы только встроенные обои, цвета и параметры оформления.','Invalid theme: only built-in wallpapers, colors and appearance options are allowed.'))};
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==themeFields.length||!themeFields.every(k=>Object.hasOwn(x,k))||x.format!=='mil1n-theme-preset-1'||typeof x.name!=='string'||x.name.trim()!==x.name||!x.name.length||x.name.length>42||/[<>\u0000-\u001f\u007f]/.test(x.name)||!wallChoices.some(w=>w[0]===x.wallpaper)||!Object.hasOwn(accentColors,x.accent)||!['compact','normal','large'].includes(x.density)||!['normal','compact'].includes(x.dock)||typeof x.effects!=='boolean'||!Number.isInteger(x.dim)||x.dim<0||x.dim>60||x.dim%5!==0||typeof x.mark!=='boolean')fail();
 return themePreset(x)
}
function themeStudio(parent,id,onApply){
 const studio=node('section','theme-studio');studio.style.cssText='margin-top:16px;border-top:1px solid var(--line);padding-top:2px;min-width:0';
 studio.append(node('h3','personal-subheading',E('Theme Studio · Магазин тем','Theme Studio · Theme store')),node('p','muted',E('Шесть бесплатных встроенных тем. Выбери стиль для предпросмотра, затем примени. Обои, логотип и затемнение меняются только в текущем пространстве; акцент, размеры и размытие общие. Сохранённое фото и координаты ярлыков останутся.','Six free built-in looks. Choose a style to preview, then apply. Wallpaper, logo and dimming affect only this workspace; accent, sizes and blur are shared. Your saved photo and icon positions stay.')));
 const cards=node('div','theme-packs');cards.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;min-width:0';
 const buttons=new Map();let selected=themePreset(themePacks[0]);
 const box=node('div','theme-preview');box.style.cssText='margin-top:12px;padding:10px;border:1px solid var(--line);border-radius:13px;background:#ffffff06';
 const hero=node('div','wall-preview');
 hero.style.cssText='height:140px;position:relative;overflow:hidden;border:1px solid #ffffff30;border-radius:10px;background-size:cover;background-position:center';
 const icons=node('div','');icons.style.cssText='position:absolute;top:10%;left:5%;display:grid;grid-template-columns:repeat(3,12px);gap:5px;padding:5px;background:#0615218c;border-radius:5px';
 const miniTiles=[];for(let i=0;i<6;i++){const tile=node('span','');tile.style.cssText='width:12px;height:12px;border:1px solid #ffffff60;border-radius:3px';icons.append(tile);miniTiles.push(tile)}
 const mark=node('strong','','M.');mark.style.cssText='position:absolute;top:18%;left:48%;font-size:52px;opacity:.5;color:white;line-height:1';
 const veil=node('div','');veil.style.cssText='position:absolute;inset:0;background:#000;pointer-events:none';
 const dock=node('div','');dock.style.cssText='position:absolute;bottom:7px;left:50%;transform:translateX(-50%);border:1px solid #ffffff55;background:#152034a8;border-radius:8px;display:flex;gap:4px;padding:5px';
 for(let i=0;i<4;i++){const t=node('span','');t.style.cssText='width:12px;height:12px;border-radius:3px;background:#e4efed';dock.append(t)}
 hero.append(veil,icons,mark,dock);box.append(hero);
 const summary=rawNode('p','muted','');summary.style.cssText='font-size:12px;line-height:1.55;overflow-wrap:anywhere';
 const status=rawNode('p','muted','');status.setAttribute('role','status');status.style.cssText='font-size:12px;overflow-wrap:anywhere;line-height:1.4';
 const actions=node('div','plus-actions');
 const apply=button(E('Применить тему','Apply theme'),E('Применить выбранную тему','Apply selected theme'),'btn-primary');
 const exp=button(E('Экспорт темы','Export theme'),E('Скачать выбранную тему JSON','Download selected theme JSON'),'btn-secondary');
 const imp=button(E('Импорт темы','Import theme'),E('Импортировать тему JSON','Import theme JSON'),'btn-secondary');
 function preview(p,key){
  selected=p;
  hero.className='wall-preview '+p.wallpaper;
  veil.style.opacity=String(p.dim/100);mark.hidden=!p.mark;
  icons.style.gridTemplateColumns='repeat(3,'+(p.density==='compact'?10:p.density==='large'?16:12)+'px)';
  for(const [i,tile] of miniTiles.entries()){const size=p.density==='compact'?10:p.density==='large'?16:12;tile.style.width=size+'px';tile.style.height=size+'px';tile.style.backgroundColor=i%3===0?accentColors[p.accent]:i%3===1?'#c6a9ff':'#8bd3f4'}
  dock.style.padding=p.dock==='compact'?'3px':'6px';dock.style.gap=p.dock==='compact'?'3px':'5px';
  const w=wallChoices.find(w=>w[0]===p.wallpaper);
  const densityNames={compact:E('компактно','compact'),normal:E('обычно','normal'),large:E('крупно','large')};
  summary.textContent=p.name+' · '+E(w[1],w[2])+' · '+E('Ярлыки: ','Icons: ')+densityNames[p.density]+' · Dock: '+(p.dock==='compact'?E('компактный','compact'):E('обычный','standard'))+' · '+p.dim+'% · '+(p.effects?E('с эффектами','with effects'):E('без размытия','no blur'));
  for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(key===id));
 }
 for(const pack of themePacks){
  const btn=button('',pack.name,'wall-choice personal-wall-choice');btn.dataset.themePack=pack.id;
  const swatch=node('div','wall-preview '+pack.wallpaper);swatch.style.position='relative';swatch.style.borderBottom='3px solid '+accentColors[pack.accent];
  btn.append(swatch,node('b','',E(pack.ru,pack.name)),node('small','',E(...pack.detail)));
  btn.onclick=()=>{preview(themePreset(pack),pack.id);status.textContent=E('Предпросмотр. Изменения ещё не применены.','Preview only. No settings have changed.')};cards.append(btn);buttons.set(pack.id,btn)
 }
 apply.onclick=()=>{
  if(currentSpaceId!==id){status.textContent=E('Открой настройки текущего пространства.','Open settings in your current workspace.');return}
  const p=extraPrefs(),t=selected;
  if(!storeAppearance({...p,accent:t.accent,wallMode:{...appearanceObject(p.wallMode),[id]:'preset'},surface:{...appearanceObject(p.surface),[id]:{dim:t.dim,mark:t.mark}},display:{density:t.density,dock:t.dock,effects:t.effects}})){status.textContent=E('Не удалось сохранить тему.','Could not save theme.');return}
  wallpaper=t.wallpaper;document.body.dataset.wallpaper=wallpaper;saveWorkspace();onApply();
  status.textContent=E('Тема применена: ','Theme applied: ')+t.name;toast(status.textContent);
 };
 exp.onclick=()=>downloadLocal(JSON.stringify(selected,null,2),'mil1n-theme.json');
 imp.onclick=()=>{
  // Transient chooser avoids extra controls in the existing wallpaper uploader.
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;document.body.append(input);
  const clean=()=>input.remove();
  input.addEventListener('cancel',clean,{once:true});
  input.addEventListener('change',async()=>{try{const f=input.files[0];if(!f)return;if(f.size>8192)throw Error(E('Файл темы больше 8 КБ.','Theme file is over 8 KB.'));const t=validateThemePreset(JSON.parse(await f.text()));preview(t,null);status.textContent=E('Импортировано в предпросмотр. Нажми «Применить тему», чтобы сохранить.','Imported for preview. Press Apply theme to save.')}catch(e){status.textContent=E('Тема не импортирована. Проверь JSON и разрешённые параметры.','Theme not imported. Check JSON and allowed options.')}finally{clean()}},{once:true});input.click()
 };
 actions.append(apply,exp,imp);box.append(summary,actions,status);studio.append(cards,box);parent.append(studio);
 preview(selected,themePacks[0].id);status.textContent=E('Предпросмотр не меняет настройки. Импорт и экспорт не содержат фото, файлов или личных данных.','Preview does not change settings. Import and export contain no photos, files or personal data.');
}
function appearancePanel(parent,state){
 // Existing custom image data is retained when a gallery preset is selected.
 // All edits here update only the appearance fields; never touch shortcut coordinates.
 const id=currentSpaceId,workspace=activeWorkspace();
 const c=block(parent,E('Персонализация','Personalization'),E('Выбери свой стиль. Обои и затемнение сохраняются отдельно для каждого пространства; цвет и размеры интерфейса общие.','Make it yours. Wallpaper and dimming are stored per workspace; accent and interface sizing are shared.'));
 c.classList.add('personalization-card');
 const preview=node('div','personal-preview');
 const previewBg=node('div','personal-preview-bg'),mini=node('div','personal-preview-mini');mini.setAttribute('aria-hidden','true');
 const miniGrid=node('div','personal-preview-icons');for(let i=0;i<9;i++)miniGrid.append(node('i',''));
 const miniDock=node('div','personal-preview-dock');for(let i=0;i<5;i++)miniDock.append(node('i',''));
 mini.append(miniGrid,node('div','personal-preview-mark','M.'),miniDock);
 const caption=node('div','personal-preview-caption'),previewName=node('strong',''),spaceName=node('small','');spaceName.textContent=E('Пространство: ','Workspace: ')+(workspace?.builtin?T(workspace.name):workspace?.name||'');
 caption.append(previewName,spaceName);preview.append(previewBg,mini,caption);c.append(preview);
 const actions=node('div','plus-actions personal-preview-actions');
 const showDesk=button(E('Посмотреть рабочий стол','View desktop'),E('Свернуть настройки для просмотра рабочего стола','Minimize settings to view desktop'),'btn-secondary');
 showDesk.addEventListener('click',()=>minimize(state));actions.append(showDesk);c.append(actions);
 themeStudio(c,id,()=>refresh());
 const galleryTitle=node('h3','personal-subheading',E('Галерея обоев','Wallpaper gallery'));c.append(galleryTitle);
 const choices=node('div','wallpapers personal-gallery'),tiles=new Map();
 for(const [key,ru,en,ruDetail,enDetail] of wallChoices){
  const btn=button('',E(ru,en),'wall-choice personal-wall-choice');btn.dataset.wall=key;
  btn.append(node('div','wall-preview '+key),node('b','',E(ru,en)),node('small','',E(ruDetail,enDetail)));
  btn.addEventListener('click',()=>{
   if(currentSpaceId!==id)return;
   const p=extraPrefs(),mode={...appearanceObject(p.wallMode),[id]:'preset'};
   if(!storeAppearance({...p,wallMode:mode}))return;
   wallpaper=key;document.body.dataset.wallpaper=key;saveWorkspace();refresh()
  });
  tiles.set(key,btn);choices.append(btn)
 }
 c.append(choices);
 const custom=node('div','personal-custom');custom.append(node('h3','personal-subheading',E('Собственное изображение','Custom image')),node('p','muted',E('PNG, JPEG или WebP до 20 МБ. Файл уменьшается и хранится только в этом браузере.','PNG, JPEG or WebP up to 20 MB. The image is resized and stored only in this browser.')));
 const upload=document.createElement('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';upload.setAttribute('aria-label',E('Выбрать собственные обои','Choose custom wallpaper'));
 upload.addEventListener('change',async()=>{
  const file=upload.files[0];if(!file)return;
  try{
   if(file.size>20*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error(E('Выбери PNG, JPEG или WebP до 20 МБ','Select a PNG, JPEG or WebP up to 20 MB'));
   if(storedCustomWall(id)&&!confirm(E('Заменить сохранённое собственное изображение только этого пространства?','Replace the saved custom image for this workspace only?')))return;
   const img=await createImageBitmap(file);
   try{
    const scale=Math.min(1,1600/Math.max(img.width,img.height)),can=document.createElement('canvas');
    can.width=Math.max(1,Math.round(img.width*scale));can.height=Math.max(1,Math.round(img.height*scale));can.getContext('2d').drawImage(img,0,0,can.width,can.height);
    const data=can.toDataURL('image/webp',.72);if(!data.startsWith('data:image/webp;')||data.length>1200000)throw Error(E('Изображение слишком большое','Image is too large'));
    const p=extraPrefs();if(storeAppearance({...p,wall:{...appearanceObject(p.wall),[id]:data},wallMode:{...appearanceObject(p.wallMode),[id]:'custom'}})){toast(E('Обои сохранены','Wallpaper saved'));if(currentSpaceId===id)refresh()}
   }finally{img.close()}
  }catch(e){toast(e.message||E('Не удалось сохранить обои','Unable to save wallpaper'))}finally{upload.value=''}
 });
 const customActions=node('div','plus-actions'),useCustom=button(E('Показать сохранённое изображение','Use saved custom image'),E('Показать сохранённое изображение','Use saved custom image'),'btn-secondary');
 useCustom.addEventListener('click',()=>{const p=extraPrefs();if(storedCustomWall(id,p)&&storeAppearance({...p,wallMode:{...appearanceObject(p.wallMode),[id]:'custom'}}))refresh()});
 const removeCustom=button(E('Удалить собственное изображение','Delete custom image'),E('Удалить собственное изображение этого пространства','Delete custom image for this workspace'),'btn-secondary');
 removeCustom.addEventListener('click',()=>{if(!storedCustomWall(id)||!confirm(E('Удалить только сохранённое собственное изображение этого пространства?','Delete only the saved custom image in this workspace?')))return;const p=extraPrefs(),wall={...appearanceObject(p.wall)},mode={...appearanceObject(p.wallMode)};delete wall[id];delete mode[id];if(storeAppearance({...p,wall,wallMode:mode}))refresh()});
 customActions.append(useCustom,removeCustom);custom.append(upload,customActions);c.append(custom);
 const surface=block(parent,E('Поверхность пространства','Workspace surface'),E('Управляй контрастом обоев и логотипом, не меняя файлы и ярлыки.','Adjust wallpaper contrast and the logo without changing files or shortcuts.'));
 const shade=node('label','personal-range'),shadeText=node('span','',E('Затемнение обоев','Wallpaper dimming')),shadeValue=node('output','personal-range-value'),range=document.createElement('input');range.type='range';range.min='0';range.max='60';range.step='5';range.setAttribute('aria-label',E('Затемнение обоев','Wallpaper dimming'));
 shade.append(shadeText,shadeValue,range);surface.append(shade);
 function setSurface(patch){const p=extraPrefs();return storeAppearance({...p,surface:{...appearanceObject(p.surface),[id]:{...surfacePrefs(id,p),...patch}}})}
 range.addEventListener('input',()=>{if(setSurface({dim:Number(range.value)}))refresh()});
 const logoLabel=node('label','plus-toggle'),logo=document.createElement('input');logo.type='checkbox';logoLabel.append(logo,document.createTextNode(E('Показывать логотип MIL1N на обоях','Show MIL1N wallpaper logo')));logo.addEventListener('change',()=>{if(setSurface({mark:logo.checked}))refresh()});surface.append(logoLabel);
 const resetSpace=button(E('Сброс оформления пространства','Reset workspace appearance'),E('Сбросить только оформление текущего пространства','Reset only this workspace appearance'),'btn-secondary');
 resetSpace.addEventListener('click',()=>{if(!confirm(E('Вернуть стандартные обои, затемнение и логотип только этого пространства? Сохранённое собственное фото и ярлыки останутся.','Reset the wallpaper, dimming and logo for this workspace only? Saved custom images and shortcuts remain.')))return;const p=extraPrefs(),surfaces={...appearanceObject(p.surface)};delete surfaces[id];if(!storeAppearance({...p,surface:surfaces,wallMode:{...appearanceObject(p.wallMode),[id]:'preset'}}))return;wallpaper=workspaceDefaults.find(x=>x.id===id)?.wallpaper||'aurora';document.body.dataset.wallpaper=wallpaper;saveWorkspace();refresh()});surface.append(resetSpace);
 const display=block(parent,E('Внешний вид интерфейса','Interface appearance'),E('Общие настройки для всех пространств. Размеры ярлыков меняются только в режиме группировки, ручные позиции остаются неизменными.','Shared by all workspaces. Icon density applies only to grouped shortcuts; manual positions are unchanged.'));
 const accents=node('div','personal-accent-grid'),accentButtons=new Map();
 const accentNames={mint:['Мятный','Mint'],blue:['Небесный','Sky'],violet:['Сиреневый','Lilac'],gold:['Золотой','Gold'],rose:['Розовый','Rose']};
 for(const [k,v] of Object.entries(accentColors)){const name=E(...accentNames[k]),b=button('',name,'personal-accent');const dot=node('i','');dot.style.backgroundColor=v;b.append(dot,node('small','',name));b.addEventListener('click',()=>{if(storeAppearance({...extraPrefs(),accent:k}))refresh()});accentButtons.set(k,b);accents.append(b)}display.append(accents);
 function optionRow(label,options,change){
  const row=node('div','personal-option-row');row.append(node('span','',label));const controls=node('div','plus-actions'),buttons=new Map();
  for(const [value,name] of options){const btn=button(name,name,'btn-secondary');btn.addEventListener('click',()=>change(value));buttons.set(value,btn);controls.append(btn)}
  row.append(controls);display.append(row);return buttons
 }
 function setDisplay(patch){const p=extraPrefs();if(storeAppearance({...p,display:{...displayPrefs(p),...patch}}))refresh()}
 const density=optionRow(E('Плотность ярлыков','Icon density'),[['compact',E('Компактно','Compact')],['normal',E('Обычно','Normal')],['large',E('Крупно','Large')]],value=>setDisplay({density:value}));
 const dock=optionRow(E('Размер Dock','Dock size'),[['normal',E('Стандартный','Standard')],['compact',E('Компактный','Compact')]],value=>setDisplay({dock:value}));
 function toggle(label,change){const l=node('label','plus-toggle'),ck=document.createElement('input');ck.type='checkbox';l.append(ck,document.createTextNode(label));ck.addEventListener('change',()=>change(ck.checked));display.append(l);return ck}
 const motion=toggle(E('Анимации интерфейса','Interface animations'),value=>{if(storeAppearance({...extraPrefs(),motion:value}))refresh()});
 const effects=toggle(E('Эффекты прозрачности и размытия','Transparency and blur effects'),value=>setDisplay({effects:value}));
 const resetDisplay=button(E('Сброс общих настроек оформления','Reset shared appearance settings'),E('Сбросить только акцент, анимации, размеры и эффекты','Reset only accent, motion, sizing and effects'),'btn-secondary');
 resetDisplay.addEventListener('click',()=>{if(!confirm(E('Сбросить только общие настройки оформления? Обои, ярлыки и данные приложений останутся.','Reset only shared appearance settings? Wallpapers, shortcuts and app data remain.')))return;if(storeAppearance({...extraPrefs(),accent:'mint',motion:true,display:{density:'normal',dock:'normal',effects:true}}))refresh()});display.append(resetDisplay);
 function refresh(){
  const p=extraPrefs(),image=visibleCustomWall(id,p),saved=storedCustomWall(id,p),surf=surfacePrefs(id,p),d=displayPrefs(p),selected=wallChoices.find(x=>x[0]===wallpaper)||wallChoices[0];
  previewBg.className='personal-preview-bg wall-preview '+selected[0];previewBg.style.backgroundImage=image?'url("'+image+'")':'';
  preview.style.setProperty('--preview-dim',String(surf.dim/100));preview.classList.toggle('personal-preview-no-mark',!surf.mark);
  previewName.textContent=image?E('Собственное изображение','Custom image'):E(selected[1],selected[2]);
  for(const [k,b] of tiles)b.setAttribute('aria-pressed',String(!image&&k===wallpaper));
  useCustom.hidden=!saved||!!image;removeCustom.hidden=!saved;
  shadeValue.textContent=surf.dim+'%';range.value=String(surf.dim);logo.checked=surf.mark;
  for(const [key,button] of accentButtons)button.setAttribute('aria-pressed',String((p.accent||'mint')===key));
  for(const [key,button] of density)button.setAttribute('aria-pressed',String(d.density===key));
  for(const [key,button] of dock)button.setAttribute('aria-pressed',String(d.dock===key));
  motion.checked=p.motion!==false;effects.checked=d.effects
 }
 refresh()
}
function localTasks(){const d=readLocal('todo.v4.local',{});return Array.isArray(d?.tasks)?d.tasks.filter(t=>t&&typeof t.title==='string'):[]}
function initPlus(){
 appearance();
 const w=node('div','widget plus-widget');w.id='plus-widgets';$('widget-stack').prepend(w);
 const render=()=>{const date=new Date(),today=dayKey(),tasks=localTasks().filter(t=>!t.completed),due=tasks.filter(t=>t.deadline&&t.deadline<=today).length;
  const top=node('div','widget-top');top.append(node('span','eyebrow','СЕГОДНЯ'),node('span','',date.toLocaleDateString(locale,{weekday:'short',day:'numeric',month:'short'})));
  const time=node('strong','widget-time',date.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'}));const meta=node('div','plus-stats');meta.append(node('span','',tasks.length+' задач'),node('span','',due+' по сроку'),node('span','',apps.length+' проектов'));
  const actions=node('div','plus-actions');for(const [label,repo] of [['Календарь','@widgets'],['Studio','@studio'],['Поиск','@search']]){const b=button(label,label,'btn-secondary');b.addEventListener('click',()=>open(map.get(repo)));actions.append(b)}w.replaceChildren(top,time,meta,actions)};
 render();setInterval(render,15000);window.addEventListener('storage',render);
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='f'){e.preventDefault();open(map.get('@search'))}});
}
function showWidgets(state){
 const p=state.panel;panelHeading(p,'Виджеты','Локальный календарь, задачи и статистика опубликованного каталога. Показатели Raspberry Pi появятся после подключения.');
 const date=new Date();let month=new Date(date.getFullYear(),date.getMonth(),1),chosen=dayKey(date);
 const card=node('section','panel-card');const bar=node('div','plus-actions');const prev=button('‹','Предыдущий месяц','btn-secondary'),next=button('›','Следующий месяц','btn-secondary'),heading=node('b','');bar.append(prev,heading,next);card.append(bar);const grid=node('div','calendar-grid');card.append(grid);const list=node('div','calendar-tasks');card.append(list);p.append(card);
 function render(){heading.textContent=month.toLocaleDateString(locale,{month:'long',year:'numeric'});const tasks=localTasks();grid.replaceChildren(...['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>node('small','',x)));const offset=(month.getDay()+6)%7,days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();for(let i=0;i<offset;i++)grid.append(node('span',''));for(let i=1;i<=days;i++){const key=dayKey(new Date(month.getFullYear(),month.getMonth(),i));const count=tasks.filter(t=>!t.completed&&t.deadline===key).length;const b=button(String(i),key+(count?' · '+count+' задач':''),'calendar-day');b.classList.toggle('selected',key===chosen);b.classList.toggle('has-task',count>0);b.addEventListener('click',()=>{chosen=key;render()});grid.append(b)}list.replaceChildren(node('h3','',chosen));const rows=tasks.filter(t=>t.deadline===chosen);for(const t of rows)list.append(rawNode('p','', (t.completed?'✓ ':'○ ')+t.title));if(!rows.length)list.append(node('p','muted','Нет задач на этот день.'))}
 prev.onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render()};next.onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render()};render();
 const stats=block(p,'GitHub / MIL1N','Проекты из опубликованного каталога, не данные личного аккаунта.');stats.append(node('b','',apps.length+' проектов · '+apps.filter(a=>a.slug).length+' веб-приложений'));const go=button('Открыть GitHub','Открыть публичный профиль','btn-secondary');go.onclick=()=>window.open('https://github.com/Mil1n','_blank','noopener,noreferrer');stats.append(go);
 const t=block(p,'Задачи','Открыть полноценный To-Do');const to=button('Открыть To-Do','Открыть To-Do','btn-primary');to.onclick=()=>open(map.get('To-Do'));t.append(to)
}
const studioDefaults={mode:'web',html:'<main>\n  <h1>Привет, MIL1N!</h1>\n  <p>Твоя песочница готова.</p>\n  <button id="demo">Нажми меня</button>\n</main>',css:'body { font: 18px system-ui; background: #101923; color: #a7f3d0; padding: 2rem; }\nbutton { padding: .8rem 1rem; border-radius: 12px; cursor: pointer; }',js:"document.querySelector('#demo').onclick = () => { document.querySelector('p').textContent = 'Работает!'; };",md:'# Мои заметки\n\n- Идеи\n- Задачи\n\nПиши Markdown здесь.',json:'{\n  "project": "MIL1N OS",\n  "version": "2.3"\n}'};
function studioData(){const v=storage.read('studio-v1',{});return Object.fromEntries(Object.entries(studioDefaults).map(([k,d])=>[k,typeof v?.[k]==='string'&&v[k].length<=300000&&(k!=='mode'||['web','md','json'].includes(v[k]))?v[k]:d]))}
function downloadLocal(text,name,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function showStudio(state){
 const p=state.panel;panelHeading(p,'MIL1N Studio','Локальная рабочая область · HTML / CSS / JS, Markdown, JSON. Код не публикуется и не выполняется автоматически.');
 let d=studioData();const bar=node('div','plus-actions');const modes=[['web','Web'],['md','Markdown'],['json','JSON']];const status=node('small','muted','Автосохранение локально');const editors=node('div','studio-editors'),output=node('div','studio-output');p.append(bar,status,editors,output);
 function save(){try{localStorage.setItem('mil1n-desktop:studio-v1',JSON.stringify(d));status.textContent=T('Сохранено в браузере')}catch{status.textContent=T('Не удалось сохранить: скачай файл')}}
 function preview(){output.replaceChildren();if(d.mode==='web'){const frame=document.createElement('iframe');frame.title=T('Изолированный предпросмотр Studio');frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';const css=d.css.replace(/<\/style/gi,'<\\/style');const js=d.js.replace(/<\/script/gi,'<\\/script');frame.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; object-src \'none\'"><style>'+css+'</style>'+d.html+'<script>'+js+'<\/script>';output.append(frame)}
 else if(d.mode==='json'){try{output.append(rawNode('pre','',JSON.stringify(JSON.parse(d.json),null,2)))}catch(e){output.append(node('p','', 'Ошибка JSON: '+e.message))}}
 else{const page=node('div','markdown-preview');for(const line of d.md.split('\n')){const h=line.match(/^(#{1,6})\s+(.+)/),li=line.match(/^[-*]\s+(.*)/);page.append(rawNode(h?'h'+h[1].length:li?'p':'p','',h?h[2]:li?'• '+li[1]:line||' '))}output.append(page)}}
 function draw(){bar.replaceChildren();for(const [key,label] of modes){const b=button(label,label,'btn-secondary'+(key===d.mode?' chosen':''));b.onclick=()=>{d.mode=key;save();draw()};bar.append(b)}const run=button(d.mode==='web'?'▶ Запустить':d.mode==='json'?'Проверить JSON':'Предпросмотр','Предпросмотр','btn-primary');run.onclick=preview;bar.append(run);
 const exp=button('Скачать','Скачать текущий исходник','btn-secondary');exp.onclick=()=>{const k=d.mode;if(k==='web')downloadLocal('<!doctype html>\n<meta charset="utf-8">\n<style>\n'+d.css+'\n</style>\n'+d.html+'\n<script>\n'+d.js+'\n<\/script>','mil1n-studio.html','text/html');else downloadLocal(d[k],'mil1n-studio.'+(k==='md'?'md':'json'),'text/plain')};bar.append(exp);
 editors.replaceChildren();output.replaceChildren(node('p','muted','Нажми «Предпросмотр», чтобы увидеть результат.'));for(const key of d.mode==='web'?['html','css','js']:[d.mode]){const wrap=node('label','studio-field');wrap.append(node('b','',key.toUpperCase()));const e=document.createElement('textarea');e.value=d[key];e.maxLength=300000;e.spellcheck=false;e.setAttribute('aria-label',T(key.toUpperCase()+' редактор'));e.addEventListener('input',()=>{d[key]=e.value;save()});wrap.append(e);editors.append(wrap)}}
 draw()
}
function showSearch(state){
 const p=state.panel;panelHeading(p,'Глобальный поиск','Поиск по приложениям, локальным задачам, заметкам Markdown и исходникам Studio. Запрос и результаты не отправляются в сеть.');
 const input=document.createElement('input');input.type='search';input.placeholder=T('Найти что угодно…');input.setAttribute('aria-label',T('Глобальный поиск'));input.className='plus-search';p.append(input);const list=node('div','search-results');p.append(list);
 function render(){const q=input.value.trim().toLocaleLowerCase('ru');list.replaceChildren();if(!q){list.append(node('p','muted','Начни вводить название приложения или текста.'));return}const match=x=>String(x||'').toLocaleLowerCase('ru').includes(q);function result(title,detail,repo){const b=button('',title,'search-result');b.append(rawNode('b','',title),node('small','',detail));b.onclick=()=>open(map.get(repo));list.append(b)}
 for(const a of [...sys,...apps].filter(a=>match(a.title)||match(a.description)||match(a.repo)||match(T(a.title))||match(T(a.description))).slice(0,20))result(T(a.title),a.category||'Приложение',a.repo);
 for(const t of localTasks().filter(t=>match(t.title)||match(t.notes)).slice(0,20))result(t.title,'To-Do · '+(t.completed?'выполнено':'активно'),'To-Do');
 const d=studioData();for(const k of ['md','html','css','js','json'])if(match(d[k]))result('Studio · '+k.toUpperCase(),'Совпадение в локальном документе','@studio');if(!list.children.length)list.append(node('p','muted','Ничего не найдено.'))}input.oninput=render;render();setTimeout(()=>input.focus(),30)
}
const backupGroups=[
 ['Рабочие пространства и профиль',['mil1n-desktop:spaces-v1','mil1n-desktop:profile','mil1n-desktop:appearance-v1','mil1n-desktop:app-scale-v1','mil1n-desktop:launches','mil1n-hub:favs','mil1n-hub:theme','mil1n-os:recent','mil1n-os:language']],
 ['Документы Studio',['mil1n-desktop:studio-v1']],
 ['Локальные задачи To-Do',['todo.v4.local','todo.theme.v1','todo.accent.v1']],
 ['Локальный прогресс Guess the Number',['guess-number-profile-v2']]
];
const allowedBackupKeys=new Set(backupGroups.flatMap(g=>g[1]));
async function validateBackup(key,v){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x),str=x=>typeof x==='string',count=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000,names=x=>Array.isArray(x)&&x.length<=100&&x.every(s=>str(s)&&safeName(s));
 if(key==='mil1n-desktop:spaces-v1'){
  if(!obj(v)||!Array.isArray(v.spaces)||v.spaces.length>10||!str(v.current)||!v.spaces.every(a=>obj(a)&&str(a.id)&&/^(personal|study|dev|gaming|custom-[a-z0-9-]+)$/.test(a.id)&&str(a.name)&&a.name.length<=24&&validWall.includes(a.wallpaper)))throw Error('Неверные пространства');
  if(new Set(v.spaces.map(a=>a.id)).size!==v.spaces.length||!v.spaces.some(a=>a.id===v.current))throw Error('Неверные ID пространств');
  const cleanGeo=(g,window=false)=>Object.fromEntries(Object.entries(obj(g)?g:{}).filter(([k,a])=>map.has(k)&&obj(a)&&[a.x,a.y,...(window?[a.w,a.h]:[])].every(n=>Number.isFinite(n)&&n>=0&&n<=20000)).map(([k,a])=>[k,window?{x:a.x,y:a.y,w:a.w,h:a.h}:{x:a.x,y:a.y}]));
  return {current:v.current,spaces:v.spaces.map(a=>({...normalizeWorkspace(a,workspaceDefaults.find(x=>x.id===a.id)),positions:cleanGeo(a.positions),geometries:cleanGeo(a.geometries,true)}))};
 }
 if(key==='mil1n-desktop:app-scale-v1'){if(!obj(v))throw Error('Неверный масштаб приложений');return cleanScalePrefs(v)}
 if(key==='mil1n-desktop:profile'){if(!obj(v)||!str(v.name)||v.name.length>32)throw Error('Неверный профиль');return{name:v.name}}
 if(key==='mil1n-desktop:appearance-v1'){if(!obj(v)||!Object.hasOwn(accentColors,v.accent)||typeof v.motion!=='boolean')throw Error('Неверное оформление');const wall=Object.fromEntries(Object.entries(obj(v.wall)?v.wall:{}).filter(([k,s])=>/^[a-z0-9-]{1,60}$/.test(k)&&str(s)&&s.length<=1200000&&/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(s)).slice(0,10));const wallMode=Object.fromEntries(Object.entries(appearanceObject(v.wallMode)).filter(([k,s])=>/^[a-z0-9-]{1,60}$/.test(k)&&['preset','custom'].includes(s)).slice(0,10));const surface=Object.fromEntries(Object.keys(appearanceObject(v.surface)).filter(k=>/^[a-z0-9-]{1,60}$/.test(k)).slice(0,10).map(k=>[k,surfacePrefs(k,v)]));return{accent:v.accent,motion:v.motion,wall,wallMode,surface,display:displayPrefs(v)}}
 if(key==='mil1n-desktop:launches'){if(!obj(v))throw Error('Неверные запуски');return Object.fromEntries(Object.entries(v).filter(([k,n])=>safeName(k)&&count(n)))}
 if(key==='mil1n-desktop:studio-v1'){if(!obj(v)||!Object.keys(studioDefaults).every(k=>str(v[k])&&v[k].length<=300000)||!['web','md','json'].includes(v.mode))throw Error('Неверный документ Studio');return Object.fromEntries(Object.keys(studioDefaults).map(k=>[k,v[k]]))}
 if(key==='mil1n-hub:favs'||key==='mil1n-os:recent'){if(!names(v))throw Error('Неверные избранные');return v}
 if(key==='mil1n-os:language'){if(!['ru','en'].includes(v))throw Error('Invalid language');return v}
 if(key==='mil1n-hub:theme'){if(!['dark','light'].includes(v))throw Error('Неверная тема');return v}
 if(key==='todo.theme.v1'){if(!['dark','light'].includes(v))throw Error('Неверная тема To-Do');return v}
 if(key==='todo.accent.v1'){if(!str(v)||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Неверный цвет To-Do');return v}
 if(key==='todo.v4.local'){const {sanitizeData}=await import('/apps/todo/tasks.js');return sanitizeData(v)}
 if(key==='guess-number-profile-v2'){
  if(!obj(v)||!obj(v.stats)||!obj(v.records)||!obj(v.daily)||!Array.isArray(v.unlocked)||v.unlocked.length>100||!v.unlocked.every(s=>str(s)&&s.length<100)||!count(v.xp)||!['neon','light','midnight','cyberpunk'].includes(v.theme)||typeof v.sound!=='boolean')throw Error('Неверный прогресс Guess');
  const stats={};for(const k of ['games','wins','currentStreak','bestStreak','totalWinningAttempts']){if(!count(v.stats[k]))throw Error('Неверная статистика Guess');stats[k]=v.stats[k]}
  const records=Object.fromEntries(Object.entries(v.records).filter(([k,n])=>/^\d{1,8}:\d{1,8}:[a-z-]+$/.test(k)&&count(n)).slice(0,1000));const daily=Object.fromEntries(Object.entries(v.daily).filter(([k,a])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&obj(a)&&['won','lost'].includes(a.result)&&Array.isArray(a.guesses)&&a.guesses.length<1000&&a.guesses.every(x=>Number.isSafeInteger(x))).slice(0,10000).map(([k,a])=>[k,{result:a.result,guesses:a.guesses}]));
  return {stats,records,daily,unlocked:v.unlocked,xp:v.xp,theme:v.theme,sound:v.sound}
 }
 throw Error('Неподдерживаемый тип данных')
}
function showBackup(state){
 const p=state.panel;panelHeading(p,'Резервные копии','Перенос между компьютерами без аккаунта. Выбранные данные сохраняются в приватном JSON-файле; он не защищён паролем и не отправляется в сеть.');
 const c=block(p,'Экспорт','Выбери, что включить. Сессии аккаунтов, ключи, пароли, сторонние IndexedDB и неподдерживаемые игры не экспортируются.');const chosen=[];
 for(const [label,keys] of backupGroups){const l=node('label','plus-toggle');const ck=document.createElement('input');ck.type='checkbox';ck.checked=true;chosen.push([ck,keys]);l.append(ck,document.createTextNode(T(label)));c.append(l)}
 const status=node('p','muted','Сохрани файл в надёжном месте.');const exp=button('↓ Скачать резервную копию','Скачать резервную копию','btn-primary');exp.onclick=async()=>{try{saveWorkspace();const values={};for(const [ck,keys] of chosen)if(ck.checked)for(const k of keys){const raw=localStorage.getItem(k);if(raw===null)continue;let v;try{v=JSON.parse(raw)}catch{v=raw}values[k]=await validateBackup(k,v)}if(!Object.keys(values).length)throw Error('Нет сохранённых данных для копирования');downloadLocal(JSON.stringify({format:'mil1n-portable-backup-1',at:new Date().toISOString(),values},null,2),'mil1n-backup-'+dayKey()+'.json');status.textContent=T('Копия подготовлена: ')+Object.keys(values).length+' наборов данных.'}catch(e){status.textContent=T(e.message)}};c.append(exp,status);
 const restore=block(p,'Восстановление','Закрой другие вкладки MIL1N и сохрани изменения. Импорт заменяет только перечисленные в файле данные. Сначала создай текущую копию, если она нужна.');const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label',T('Выбрать резервную копию'));const preview=node('p','muted','Выбери JSON-файл MIL1N.');const apply=button('Восстановить и перезагрузить','Восстановить данные','btn-primary');apply.disabled=true;let values=null;
 input.onchange=async()=>{apply.disabled=true;values=null;try{const f=input.files[0];if(!f||f.size>8*1024*1024)throw Error('Файл недоступен или больше 8 МБ');const d=JSON.parse(await f.text());if(d.format!=='mil1n-portable-backup-1'||!d.values||typeof d.values!=='object'||Array.isArray(d.values))throw Error('Неизвестный формат копии');const result={};for(const [k,v] of Object.entries(d.values)){if(!allowedBackupKeys.has(k))throw Error('Неизвестный ключ: '+k);result[k]=await validateBackup(k,v)}if(!Object.keys(result).length)throw Error('Копия пуста');values=result;preview.textContent=T('Готово к восстановлению: ')+backupGroups.filter(g=>g[1].some(k=>Object.hasOwn(result,k))).map(g=>g[0]).join(', ')+'.';apply.disabled=false}catch(e){preview.textContent=T(e.message)}};
 apply.onclick=()=>{if(!values||!confirm(T('Заменить перечисленные локальные данные и перезагрузить рабочий стол?')))return;const old=new Map();try{for(const [k,v] of Object.entries(values)){old.set(k,localStorage.getItem(k));localStorage.setItem(k,k==='todo.theme.v1'||k==='todo.accent.v1'||k==='mil1n-os:language'?v:JSON.stringify(v))}workspacesReady=false;for(const m of runtimeSpaces.values())for(const w of m.values())w.el.remove();location.reload()}catch(e){for(const [k,v] of old)try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}preview.textContent=T('Ошибка восстановления: ')+e.message}};restore.append(input,preview,apply)
}
function showOffline(state){
 const p=state.panel;panelHeading(p,'Офлайн-режим','Автономные приложения доступны после одной успешной загрузки и подготовки кэша. Сетевые функции, GitHub, погода и синхронизация без интернета недоступны.');
 const c=block(p,'Подготовка','Проверяем только статические файлы. Никакие личные данные не отправляются.');const status=node('p','', 'Проверяем кэш…');c.append(status);const names=[['Calculator','Calculator'],['Snake-Game','Neon Snake'],['Guess-The-Number-Game','Guess the Number'],['Checkers','Grandmaster'],['To-Do','To-Do'],['Ultimate-Timer','Ultimate Timer']];
 async function check(){try{const cache=await caches.open('mil1n-os-offline-v1');const m=await (await fetch('/offline-assets.json')).json();const rows=await Promise.all(names.map(async([repo,label])=>{const paths=m[map.get(repo)?.slug]||[];return label+' — '+(paths.length&&(await Promise.all(paths.map(x=>cache.match(x)))).every(Boolean)?'готов':'не подготовлен')}));status.textContent=rows.map(r=>r.replace(' — готов',' — '+T('готов')).replace(' — не подготовлен',' — '+T('не подготовлен'))).join('\n');status.style.whiteSpace='pre-line'}catch{status.textContent=T('Кэш недоступен. Подключись к интернету и попробуй снова.')}}
 const prep=button('Подготовить офлайн-кэш','Подготовить офлайн-кэш','btn-primary');prep.onclick=async()=>{prep.disabled=true;status.textContent=T('Загружаем файлы…');try{const reg=await navigator.serviceWorker.ready;const ch=new MessageChannel();const finished=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Не удалось подготовить кэш. Обнови страницу.')),45000);ch.port1.onmessage=()=>{clearTimeout(timeout);resolve()}});reg.active.postMessage('PREPARE_OFFLINE',[ch.port2]);await finished;await check()}catch(e){status.textContent=T(e.message)}finally{prep.disabled=false}};c.append(prep);check()
}
