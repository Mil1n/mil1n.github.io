/* Independent Russian 8×8 analysis workspace and a strict PDN subset. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./checkers.js'):null);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.GMAnalysis=api;
})(typeof window==='object'?window:globalThis,function(defaultEngine){
  'use strict';
  const MAX_NODES=500,MAX_TEXT=100_000,MAX_VARIATION_DEPTH=24;
  const invalid=message=>{throw new Error(message);};
  const eng=e=>e||defaultEngine||invalid('Движок не доступен');
  const norm=s=>s.toLowerCase();
  function strictFen(fen,engine){
    const e=eng(engine);if(typeof fen!=='string'||fen.length>300||!/^[wb]:(?:[wb][KM][a-h][1-8](?:,[wb][KM][a-h][1-8])*)?$/.test(fen))invalid('Неверный FEN');
    const tokens=fen.slice(2).split(',').filter(Boolean),squares=new Set(),counts={w:0,b:0};
    for(const token of tokens){const square=token.slice(2),[r,c]=e.parseSquare(square)||[];if(!e.isPlayable(r,c)||squares.has(square)||++counts[token[0]]>12)invalid('Неверные поля или количество шашек в FEN');if(token[1]==='M'&&r===(token[0]==='w'?0:7))invalid('Простая шашка на линии превращения');squares.add(square);}
    return e.fenToBoard(fen);
  }
  function numberedSquare(n,engine){const e=eng(engine);if(!Number.isInteger(n)||n<1||n>32)invalid('Номер поля должен быть от 1 до 32');const i=n-1,r=Math.floor(i/4),c=2*(i%4)+(r%2===0?1:0);return e.squareName(r,c);}
  function square(token,e){if(/^[a-h][1-8]$/i.test(token)){const s=norm(token),rc=e.parseSquare(s);if(!rc||!e.isPlayable(...rc))invalid('Непроверяемое поле');return s;}if(/^\d{1,2}$/.test(token))return numberedSquare(Number(token),e);invalid('Некорректное поле');}
  function parsePdnFen(value,engine){
    const e=eng(engine);if(/^[wb]:/.test(value))return strictFen(value,e);
    if(typeof value!=='string'||value.length>300)invalid('Некорректный FEN');
    const m=/^([WB]):W([^:]*):B([^:]*)$/.exec(value);if(!m)invalid('Поддерживается FEN вида W:W...:B... или формат GM');
    const tokens=[];for(const [color,part] of [['w',m[2]],['b',m[3]]]){if(!part)continue;for(const token of part.split(',')){const k=token.startsWith('K'),s=square(k?token.slice(1):token,e);tokens.push(color+(k?'K':'M')+s);}}
    return strictFen(m[1].toLowerCase()+':'+tokens.join(','),e);
  }
  function createTree(position,engine){const e=eng(engine),p=position||{board:e.initialBoard(),turn:e.WHITE};const checked=strictFen(e.boardToFen(p.board,p.turn),e);return {engine:e,root:0,current:0,nodes:[{id:0,parent:null,children:[],board:checked.board,turn:checked.turn,move:null,ply:0}]};}
  const currentNode=tree=>tree.nodes[tree.current];
  function resolveMove(board,turn,token,engine){
    const e=eng(engine);if(typeof token!=='string'||token.length>90)invalid('Некорректный ход');
    const isCapture=/[xX:]/.test(token);if(isCapture&&token.includes('-'))invalid('Смешанные разделители ходов');
    const separator=isCapture?'x':'-',parts=token.split(isCapture?/[xX:]/:/-/);if(parts.length<2||(!isCapture&&parts.length!==2)||parts.length>13)invalid('Некорректный маршрут хода');
    const algebraic=parts.every(p=>/^[a-h][1-8]$/i.test(p)),numeric=parts.every(p=>/^\d{1,2}$/.test(p));if(!algebraic&&!numeric)invalid('Не смешивайте алгебраические и числовые поля');
    const notation=parts.map(p=>square(p,e)).join(separator);
    const legal=e.legalMoves(board,turn),matches=legal.filter(move=>e.notation(move)===notation);
    if(matches.length!==1)invalid(matches.length?'Неоднозначный маршрут':'Нелегальный ход или неполный маршрут взятия: '+token);
    return matches[0];
  }
  function addMove(tree,move,parentId=tree.current){
    const e=tree.engine,parent=tree.nodes[parentId];if(!parent)invalid('Нет такой позиции');
    const text=typeof move==='string'?move:e.notation(move),canonical=resolveMove(parent.board,parent.turn,text,e),existing=parent.children.map(id=>tree.nodes[id]).find(n=>e.notation(n.move)===e.notation(canonical));
    if(existing){tree.current=existing.id;return existing;}
    if(tree.nodes.length>=MAX_NODES)invalid('Лимит дерева: '+MAX_NODES+' позиций');
    const node={id:tree.nodes.length,parent:parent.id,children:[],board:e.applyMove(parent.board,canonical),turn:e.opponent(parent.turn),move:canonical,ply:parent.ply+1};tree.nodes.push(node);parent.children.push(node.id);tree.current=node.id;return node;
  }
  function jump(tree,id){if(!Number.isInteger(id)||!tree.nodes[id])return false;tree.current=id;return true;}
  function moveNumber(tree,node){return Math.floor((node.ply+(tree.nodes[0].turn==='b'?1:0))/2)+1;}
  function pdnFen(board,turn,e){const sides={w:[],b:[]};for(let row=0;row<8;row++)for(let col=0;col<8;col++){const p=board[row][col];if(p)sides[p.color].push((p.king?'K':'')+e.squareName(row,col));}return `${turn.toUpperCase()}:W${sides.w.join(',')}:B${sides.b.join(',')}`;}
  function exportPdn(tree){
    const e=tree.engine,root=tree.nodes[0],parts=[];
    function token(parent,child){return `${moveNumber(tree,parent)}${parent.turn==='w'?'.':'...'} ${e.notation(child.move)}`;}
    function line(parent,selected,alternatives,depth){if(depth>MAX_VARIATION_DEPTH)invalid('Слишком глубокие вложенные варианты');const child=tree.nodes[selected];parts.push(token(parent,child));if(alternatives)for(const alt of parent.children.filter(id=>id!==selected)){parts.push('(');line(parent,alt,false,depth+1);parts.push(')');}if(child.children.length)line(child,child.children[0],true,depth);}
    if(root.children.length)line(root,root.children[0],true,0);
    return `[Event "GM Academy analysis"]\n[SetUp "1"]\n[FEN "${pdnFen(root.board,root.turn,e)}"]\n[Result "*"]\n\n${parts.join(' ')}${parts.length?' ':''}*\n`;
  }
  function tokenize(text){
    const tokens=[];let i=0;
    while(i<text.length){if(/\s/.test(text[i])){i++;continue;}if(text[i]==='{'){const end=text.indexOf('}',i+1);if(end<0||text.slice(i+1,end).includes('{'))invalid('Некорректный комментарий');i=end+1;continue;}
      const left=text.slice(i),m=/^(?:\d+\.(?:\.\.)?|1\/2-1\/2|1-0|0-1|\*|[()]|(?:[a-h][1-8]|\d{1,2})(?:[-xX:](?:[a-h][1-8]|\d{1,2}))+)/i.exec(left);if(!m)invalid('Неподдерживаемый фрагмент PDN: '+left.slice(0,20));tokens.push(m[0]);i+=m[0].length;if(tokens.length>MAX_NODES*5)invalid('PDN слишком большой');
    }return tokens;
  }
  function importPdn(text,engine){
    const e=eng(engine);if(typeof text!=='string'||text.length>MAX_TEXT)invalid('PDN слишком большой');let body=text.trim(),fen=null,resultHeader=null,setup=null;
    // Metadata is display-only, only FEN changes the starting position.
    const headers=new Set();while(body.startsWith('[')){const tag=/^\[([A-Za-z][A-Za-z0-9_]*)\s+"([^"\r\n]{0,400})"\]\s*/.exec(body);if(!tag)invalid('Некорректный заголовок PDN');if(headers.has(tag[1]))invalid('Повтор заголовка PDN');headers.add(tag[1]);if(tag[1]==='FEN')fen=tag[2];if(tag[1]==='Result')resultHeader=tag[2];if(tag[1]==='GameType'&&tag[2]!=='25')invalid('Поддерживаются только русские шашки 8×8');if(tag[1]==='SetUp'){if(tag[2]!=='1'&&tag[2]!=='0')invalid('Некорректный SetUp');setup=tag[2];}body=body.slice(tag[0].length);}
    if((setup==='1'&&fen===null)||(setup==='0'&&fen!==null)||(!body&&fen===null))invalid('Нет начальной позиции или записи ходов');
    const tree=createTree(fen!==null?parsePdnFen(fen,e):null,e),tokens=tokenize(body);let i=0,result=null;
    function line(start,depth){if(depth>MAX_VARIATION_DEPTH)invalid('Слишком глубокие варианты');let at=start,lastParent=null,numberPending=false,madeMove=false;
      while(i<tokens.length){const value=tokens[i++];if(value===')'){if(depth===0||numberPending||!madeMove)invalid('Лишняя или пустая вариация');return at;}
        if(value==='('){if(lastParent===null||numberPending)invalid('Вариант должен следовать после хода');line(lastParent,depth+1);continue;}
        if(/^(?:1-0|0-1|1\/2-1\/2|\*)$/.test(value)){if(depth||numberPending||i!==tokens.length)invalid('Результат должен завершать запись');result=value;return at;}
        if(/^\d+\./.test(value)){const parent=tree.nodes[at],expected=moveNumber(tree,parent)+(parent.turn==='w'?'.':'...');if(numberPending||value!==expected)invalid('Неверный номер или сторона хода: '+value);numberPending=true;continue;}
        lastParent=at;at=addMove(tree,value,at).id;numberPending=false;madeMove=true;
      }
      if(depth||numberPending)invalid('Незавершённый ход или вариация');return at;
    }
    const final=line(0,0);if(resultHeader!==null&&(!['1-0','0-1','1/2-1/2','*'].includes(resultHeader)||(result&&result!==resultHeader)))invalid('Результат не совпадает с заголовком');tree.current=final;return tree;
  }
  function importRouteHash(hash,engine){
    const e=eng(engine);if(typeof hash!=='string'||hash.length>MAX_TEXT||!hash.startsWith('#analysis?'))invalid('Некорректная ссылка анализа');const p=new URLSearchParams(hash.slice('#analysis?'.length));if(p.getAll('fen').length!==1||p.getAll('moves').length>1||[...p.keys()].some(k=>!['fen','moves'].includes(k)))invalid('Некорректные параметры анализа');const tree=createTree(strictFen(p.get('fen'),e),e);const moves=(p.get('moves')||'').trim();if(moves)for(const move of moves.split(/\s+/))addMove(tree,move);return tree;
  }
  const hashId=value=>{let hash=2166136261;for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619)>>>0;return `pos-${hash.toString(36)}`;};
  function mount(root,ctx){
    const e=eng(ctx.engine),d=root.ownerDocument,w=d.defaultView;
    let tree=createTree(null,e),message='',alternatives=[],pending=false,requestToken=0,disposed=false,boardCleanup=null,formText='',fenText='',depth=3;
    if(w.location.hash.startsWith('#analysis?')){try{tree=importRouteHash(w.location.hash,e);message='Партия загружена в отдельное дерево анализа.';}catch(err){message=err.message;}}
    const el=(tag,cls='',text='')=>{const n=d.createElement(tag);if(cls)n.className=cls;n.textContent=text;return n;};
    const button=(label,fn,cls='')=>{const n=el('button',cls,label);n.type='button';n.onclick=fn;return n;};
    const group=(...children)=>{const n=el('div','ac-actions');n.append(...children);return n;};
    const field=(title,input)=>{const n=el('label','');input.setAttribute('aria-label',title);n.append(el('span','',title),input);return n;};
    function changed(){requestToken++;pending=false;alternatives=[];render();}
    function go(id){if(jump(tree,id)){message='';changed();}}
    function play(move){try{addMove(tree,move);message='Ход добавлен. Вернитесь назад, чтобы изучить другой вариант.';changed();}catch(err){message=err.message;render();}}
    function replace(next){tree=next;message='Новая позиция загружена только в Academy.';changed();}
    async function analyze(){const n=currentNode(tree),token=++requestToken;if(!e.legalMoves(n.board,n.turn).length){message='У стороны нет легальных ходов.';render();return;}pending=true;message='Движок оценивает кандидатов…';alternatives=[];render();
      try{const result=await ctx.analyze(e.cloneBoard(n.board),n.turn,depth,3);if(disposed||requestToken!==token)return;const candidates=Array.isArray(result)?result:result?.moves;if(!Array.isArray(candidates))throw Error('Неверный ответ движка');alternatives=candidates.slice(0,3).flatMap(move=>{try{const legal=resolveMove(n.board,n.turn,e.notation(move),e);return [{...legal,score:Number.isFinite(move.score)?move.score:null}];}catch{return [];}});if(!alternatives.length)throw Error('Нет проверенных вариантов');message='Найдены кандидаты. Оценка относительная, ограничена глубиной поиска и не гарантирует выигрыш.';ctx.record?.({kind:'analysis',id:hashId(e.boardToFen(n.board,n.turn))});
      }catch(err){if(!disposed&&requestToken===token)message='Не удалось выполнить анализ. Попробуйте ещё раз.';}finally{if(!disposed&&requestToken===token){pending=false;render();}}
    }
    function render(){if(disposed)return;if(typeof boardCleanup==='function')boardCleanup();boardCleanup=null;root.replaceChildren();const n=currentNode(tree);root.append(el('h2','','Анализ и варианты'),el('p','','Исследуйте свои линии на независимой доске, сравнивайте кандидатов и разбирайте партии. Текущая игра не изменяется.'));
      const status=el('p','ac-status',message);status.setAttribute('role','status');root.append(status);
      const grid=el('div','ac-grid'),left=el('section','ac-card'),right=el('section','ac-card');grid.append(left,right);root.append(grid);
      left.append(el('h3','',`Позиция ${n.ply} · ход ${n.turn==='w'?'белых':'чёрных'}`));const boardWrap=el('div','ac-board-wrap');left.append(boardWrap);boardCleanup=ctx.board(boardWrap,{board:n.board,turn:n.turn,onMove:play});
      const back=button('← Назад',()=>go(n.parent));back.disabled=n.parent===null;const next=button('Вперёд →',()=>go(n.children[0]));next.disabled=!n.children.length;
      left.append(group(button('В начало',()=>go(0)),back,next));
      const position=el('input');position.readOnly=true;position.value=e.boardToFen(n.board,n.turn);position.style.width='100%';left.append(field('Текущий FEN',position));
      right.append(el('h3','','Варианты'),el('p','',`В дереве ${tree.nodes.length}/${MAX_NODES} позиций. Первая ветвь — основная; остальные — варианты.`));
      const pathNodes=[];let p=n;while(p.parent!==null){pathNodes.unshift(p);p=tree.nodes[p.parent];}const path=el('div','ac-actions');path.append(button('Начало',()=>go(0)));for(const item of pathNodes)path.append(button(`${item.ply}. ${e.notation(item.move)}`,()=>go(item.id)));right.append(path);
      const children=el('div','ac-actions');for(const id of n.children){const child=tree.nodes[id];children.append(button(e.notation(child.move),()=>go(id)));}if(!n.children.length)right.append(el('p','','Из этой позиции пока нет изученных ветвей.'));else right.append(children);
      const nodeSelect=el('select');for(const node of tree.nodes){const option=el('option','',node.id===0?'Начальная позиция':`${node.id} · ${node.ply}. ${e.notation(node.move)} · из ${node.parent}`);option.value=String(node.id);nodeSelect.append(option);}nodeSelect.value=String(n.id);nodeSelect.onchange=()=>go(Number(nodeSelect.value));right.append(field('Перейти к позиции дерева',nodeSelect));
      right.append(el('h3','','Анализ движком'));const select=el('select');for(const value of [2,3,4]){const opt=el('option','',String(value));opt.value=String(value);select.append(opt);}select.value=String(depth);select.onchange=()=>{depth=Number(select.value);changed();};const run=button(pending?'Анализ…':'Найти 3 варианта',()=>void analyze(),'ac-primary');run.disabled=pending||!e.legalMoves(n.board,n.turn).length;right.append(group(field('Глубина поиска',select),run));
      const hints=el('ol');for(const move of alternatives){const item=el('li');const score=move.score,assessment=score===null?'оценка недоступна':Math.abs(score)>=1000?(score>0?'движок видит выигрыш в поиске':'движок видит проигрыш в поиске'):`оценка ${score>0?'+':''}${score}`;item.append(el('span','',''+e.notation(move)+' · '+assessment+(move.captures.length?' · взятия: '+move.captures.length:' · тихий ход')+' '),button('Изучить',()=>play(move)));hints.append(item);}right.append(hints,el('small','','Положительная оценка благоприятна стороне, которая ходит; варианты ограничены глубиной и бюджетом, это не доказательство результата.'));
      const io=el('section','ac-card');io.append(el('h3','','Позиция и импорт / экспорт PDN'));const fen=el('input');fen.value=fenText;fen.maxLength=300;fen.style.width='100%';fen.oninput=()=>{fenText=fen.value;};
      io.append(field('FEN начальной позиции',fen),group(button('Начальная расстановка',()=>{if(tree.nodes.length===1||w.confirm('Создать новое дерево анализа?'))replace(createTree(null,e));}),button('Загрузить FEN',()=>{try{const next=createTree(strictFen(fenText.trim(),e),e);if(tree.nodes.length===1||w.confirm('Заменить текущее дерево анализа?'))replace(next);}catch(err){message=err.message;render();}})));
      const area=el('textarea');area.value=formText;area.maxLength=MAX_TEXT;area.rows=6;area.style.width='100%';area.oninput=()=>{formText=area.value;};const load=()=>{try{const next=importPdn(formText,e);if(tree.nodes.length===1||w.confirm('Заменить текущее дерево анализа?'))replace(next);}catch(err){message=err.message;render();}};
      const file=el('input');file.type='file';file.accept='.pdn,.txt,text/plain';file.onchange=async()=>{const f=file.files?.[0];if(!f)return;if(f.size>MAX_TEXT){message='Файл слишком большой.';render();return;}try{formText=await f.text();if(!disposed)render();}catch{message='Не удалось прочитать файл.';render();}};
      io.append(field('PDN — текст записи',area),field('Открыть файл PDN / TXT (локально)',file),group(button('Импортировать PDN',load),button('Экспорт в текст',()=>{try{formText=exportPdn(tree);message='PDN подготовлен.';render();}catch(err){message=err.message;render();}}),button('Скачать PDN',()=>{try{const url=w.URL.createObjectURL(new Blob([exportPdn(tree)],{type:'text/plain;charset=utf-8'}));const a=el('a');a.href=url;a.download='gm-academy-analysis.pdn';d.body.append(a);a.click();a.remove();w.setTimeout(()=>w.URL.revokeObjectURL(url),2000);}catch(err){message=err.message;render();}})));
      io.append(el('small','','Поддерживаемое подмножество PDN: русские шашки 8×8, поля a1–h8 или 1–32 (сверху слева направо по тёмным полям), полные маршруты взятия x или :, тихие ходы -, скобки для вариантов, комментарии в фигурных скобках и FEN начальной позиции. Не все форматы PDN поддерживаются; неполные и нелегальные маршруты отклоняются целиком. Результат партии не подтверждается поиском.'));root.append(io);
    }
    render();return ()=>{disposed=true;requestToken++;if(typeof boardCleanup==='function')boardCleanup();};
  }
  return {mount,strictFen,numberedSquare,parsePdnFen,createTree,currentNode,resolveMove,addMove,jump,importPdn,exportPdn,importRouteHash,MAX_NODES};
});
