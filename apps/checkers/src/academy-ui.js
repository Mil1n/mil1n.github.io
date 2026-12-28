/* Shared isolated Academy UI. The original game's board and state are never modified. */
(function(global){
  const engine=Object.freeze({
    WHITE,BLACK,DRAW,SIZE,applyMove,bestMoves,boardToFen,capturesFrom,cloneBoard,createEmptyBoard,evaluate,fenToBoard,initialBoard,isPlayable,legalMoves,notation,opponent,parseSquare,squareName
  });
  const el=(tag,className,text)=>{
    const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined&&text!==null)node.textContent=String(text);return node;
  };
  const button=(label,onClick,className='ac-button')=>{
    const node=el('button',className,label);node.type='button';if(onClick)node.addEventListener('click',onClick);return node;
  };
  function parseFen(fen){
    if(typeof fen!=='string'||fen.length>250)throw Error('Слишком длинная позиция');
    const text=fen.trim();
    if(!/^[wb]:[wb][KM][a-h][1-8](?:,[wb][KM][a-h][1-8])*$/.test(text))throw Error('Проверьте формат FEN');
    const tokens=text.slice(2).split(','),used=new Set();
    if(tokens.length>24)throw Error('Не более 24 шашек');
    const count={w:0,b:0};
    for(const token of tokens){
      const sq=token.slice(2),coordinate=parseSquare(sq);
      if(!coordinate||!isPlayable(...coordinate)||used.has(sq))throw Error('Фигуры должны быть на разных тёмных клетках');
      if(++count[token[0]]>12)throw Error('Не более 12 шашек одного цвета');
      if(token[1]==='M'&&coordinate[0]===(token[0]===WHITE?0:7))throw Error('На последней горизонтали шашка должна быть дамкой');
      used.add(sq);
    }
    return fenToBoard(text);
  }
  const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
  function board(container,{board:position,turn=WHITE,onMove,onSquare,disabled=false,highlight=[],flipped=false}={}){
    const wrapper=el('div','ac-board');wrapper.setAttribute('role','group');wrapper.setAttribute('aria-label','Доска русских шашек');
    const enabled=!disabled&&(typeof onMove==='function'||typeof onSquare==='function');
    let selected=null,route=[];
    const legal=enabled&&!onSquare?legalMoves(position,turn):[];
    const getChoices=()=>selected?legal.filter(m=>same(m.from,selected)&&route.every((point,i)=>same(point,m.route?.[i]))):[];
    const nextPoint=move=>move.route?move.route[route.length]:move.to;
    const highlights=Array.isArray(highlight)?highlight:[];
    const isHighlighted=(r,c)=>highlights.some(x=>Array.isArray(x)?same(x,[r,c]):x===squareName(r,c));
    function paint(focus){
      wrapper.replaceChildren();
      const options=getChoices();
      for(let vr=0;vr<8;vr++)for(let vc=0;vc<8;vc++){
        const r=flipped?7-vr:vr,c=flipped?7-vc:vc,square=squareName(r,c),piece=position[r][c],dark=isPlayable(r,c);
        const tile=button('',()=>click(r,c),'ac-square '+(dark?'dark':'light'));
        tile.dataset.square=square;tile.dataset.row=String(r);tile.dataset.col=String(c);
        tile.setAttribute('aria-label',square+(piece?', '+(piece.color===WHITE?'белая':'чёрная')+' '+(piece.king?'дамка':'шашка'):', пусто'));
        tile.disabled=!enabled||!dark;
        if(same(selected,[r,c]))tile.classList.add('selected');
        if(route.some(s=>same(s,[r,c])))tile.classList.add('waypoint');
        if(isHighlighted(r,c))tile.classList.add('highlight');
        if(options.some(m=>same(nextPoint(m),[r,c])))tile.classList.add('target');
        if(!onSquare&&legal.some(m=>same(m.from,[r,c])))tile.classList.add('movable');
        if(piece){
          const disc=el('span','ac-piece '+(piece.color===WHITE?'white':'black')+(piece.king?' king':''),piece.king?'Д':'');
          disc.setAttribute('aria-hidden','true');tile.append(disc);
        }
        if(!piece&&tile.classList.contains('target'))tile.append(el('span','ac-target-dot'));
        if(vc===0){const coord=el('span','ac-rank',String(8-r));coord.setAttribute('aria-hidden','true');tile.append(coord);}
        if(vr===7){const coord=el('span','ac-file',String.fromCharCode(97+c));coord.setAttribute('aria-hidden','true');tile.append(coord);}
        wrapper.append(tile);
      }
      if(focus)wrapper.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
    }
    function click(r,c){
      if(!enabled)return;
      if(onSquare){onSquare(r,c);return;}
      if(!onMove)return;
      const point=[r,c],options=getChoices(),chosen=options.filter(m=>same(nextPoint(m),point));
      if(chosen.length){
        // For multiple capture routes, use each landing in turn. Never guess a route.
        const newRoute=[...route,point];
        const full=chosen.filter(m=>!m.route||m.route.length===newRoute.length);
        if(full.length===1){onMove(full[0]);return;}
        if(chosen.length===1&&(!chosen[0].route||chosen[0].route.length===newRoute.length)){onMove(chosen[0]);return;}
        route=newRoute;paint(squareName(r,c));return;
      }
      if(legal.some(m=>same(m.from,point))){selected=point;route=[];paint(squareName(r,c));}
      else{selected=null;route=[];paint(squareName(r,c));}
    }
    container.replaceChildren(wrapper);paint();
    return wrapper;
  }
  function analyze(position,turn,depth=3,limit=3){
    depth=Math.min(4,Math.max(1,Number(depth)||3));limit=Math.min(3,Math.max(1,Number(limit)||3));
    if(typeof Worker==='undefined')return Promise.resolve(bestMoves(position,turn,Math.min(depth,2),'',limit,300));
    return new Promise((resolve,reject)=>{
      let worker,timeout,done=false;
      const finish=(error,moves)=>{if(done)return;done=true;clearTimeout(timeout);worker?.terminate();error?reject(error):resolve(moves.slice(0,limit));};
      try{
        worker=new Worker('./src/engine.worker.js');
        worker.onmessage=event=>Array.isArray(event.data?.moves)?finish(null,event.data.moves):finish(Error('Некорректный ответ движка'),[]);
        worker.onerror=()=>{try{finish(null,bestMoves(position,turn,Math.min(depth,2),'',limit,350));}catch(e){finish(e,[]);}};
        timeout=setTimeout(()=>{try{finish(null,bestMoves(position,turn,Math.min(depth,2),'',limit,350));}catch(e){finish(e,[]);}},4000);
        worker.postMessage({board:position,color:turn,depth,style:''});
      }catch(error){try{finish(null,bestMoves(position,turn,Math.min(depth,2),'',limit,350));}catch(e){finish(e,[]);}}
    });
  }
  global.GMAcademyUI=Object.freeze({engine,el,button,board,parseFen,analyze});
})(window);
