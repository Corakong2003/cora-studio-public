(function(host){
  'use strict';
  const T=key=>host.CoraI18n?.t(key)??key;
  // Approved CONTENT V1 with user-confirmed song and artist pairs.
  const COPY={f1:['01 / F1','GEORGE RUSSELL','McLAREN'],music:['02 / MUSIC','360 — Charli xcx','Sports car — Tate McRae'],reading:['03 / READING','ONE HUNDRED YEARS','OF SOLITUDE'],coding:['04 / AI / CODING','BOTS / WEBGL','VIBE CODING']};
  const LABELS={f1:'F1 sticker',music:'Music sticker',reading:'Reading sticker',coding:'AI and Coding sticker'};
  const inside=(p,r,pad=0)=>p.x>=r.left-pad&&p.x<=r.right+pad&&p.y>=r.top-pad&&p.y<=r.bottom+pad;
  const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
  function choosePosition(id,anchor,helmet,w,h,viewport,obstacles){
    const gap=14,margin=16;
    const left=helmet.left-w-gap,right=helmet.right+gap,above=helmet.top-h-gap,below=helmet.bottom+gap;
    const preferred={f1:[anchor.x-w*.7,above],music:[left,anchor.y+h],reading:[right,anchor.y-h*.3],coding:[right,anchor.y-h]}[id];
    const topBand=Math.min(...obstacles.map(r=>r.top).filter(y=>y>viewport.height*.12),helmet.top)-h-gap;
    const bottomBand=Math.max(...obstacles.filter(r=>r.top>viewport.height*.12&&r.top<viewport.height*.7).map(r=>r.bottom),0)+gap;
    const candidates=[preferred,[left,anchor.y-h/2],[right,anchor.y-h/2],[anchor.x-w/2,above],[anchor.x-w/2,below],
      [left,bottomBand],[right,bottomBand],[anchor.x-w/2,topBand],[right,topBand],[left,topBand],
      [margin,bottomBand],[viewport.width-w-margin,bottomBand],[margin,viewport.height-h-margin],[viewport.width-w-margin,viewport.height-h-margin]];
    let best=null,bestScore=Infinity;
    for(const [cx,cy] of candidates){
      const x=Math.max(margin,Math.min(viewport.width-w-margin,cx)),y=Math.max(margin,Math.min(viewport.height-h-margin,cy));
      const rect={left:x,top:y,right:x+w,bottom:y+h};
      const collisions=overlap(rect,helmet)+obstacles.reduce((n,r)=>n+overlap(rect,r),0);
      const score=collisions*10000+Math.hypot(x-preferred[0],y-preferred[1])*.7+Math.hypot(x+w/2-anchor.x,y+h/2-anchor.y);
      if(score<bestScore){bestScore=score;best=rect;}
    }
    return best;
  }
  function create({scene,canvas}){
    const layer=document.createElement('div');layer.className='helmet-hotspots';scene.append(layer);
    const note=document.createElement('div');note.className='helmet-annotation';note.id='helmet-annotation';note.setAttribute('role','note');note.setAttribute('aria-hidden','true');
    const category=document.createElement('span'),line1=document.createElement('span'),line2=document.createElement('span');category.className='helmet-annotation-index';note.append(category,line1,line2);layer.append(note);
    const buttons={};let active=null,mode=null,enabled=false,point=null,gesture=null,rects=[],annotationRect=null,viewport=null,obstacles=[],labelSize=null,lastLayout=0,revealFrame=0;
    const styleCache=new WeakMap();
    function style(el,values){let cache=styleCache.get(el);if(!cache){cache={};styleCache.set(el,cache);}for(const [k,v]of Object.entries(values))if(cache[k]!==v){el.style[k]=v;cache[k]=v;}}
    function clear(){if(!active&&!mode)return;active=mode=null;point=null;note.classList.remove('is-visible');note.setAttribute('aria-hidden','true');layer.dataset.active='';layer.dataset.mode='';for(const b of Object.values(buttons))b.setAttribute('aria-expanded','false');}
    function activate(id,source){if(!enabled||!rects.some(r=>r.id===id&&r.visible))return;
      if(id!==active){active=id;[category.textContent,line1.textContent,line2.textContent]=COPY[id].map(T);note.classList.remove('is-visible');revealFrame=2;labelSize=null;}
      mode=source;note.setAttribute('aria-hidden','false');layer.dataset.active=id;layer.dataset.mode=source;
      for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-expanded',String(key===id));
    }
    for(const id of Object.keys(COPY)){
      const b=document.createElement('button');b.type='button';b.className='helmet-hotspot';b.dataset.sticker=id;b.setAttribute('aria-label',T(LABELS[id]));b.setAttribute('aria-describedby',note.id);b.setAttribute('aria-expanded','false');b.disabled=true;b.tabIndex=-1;
      b.addEventListener('focus',()=>activate(id,'focus'));b.addEventListener('blur',()=>{if(mode==='focus'&&active===id)clear();});
      b.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();clear();}else if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(id,'focus');}});
      buttons[id]=b;layer.append(b);
    }
    document.addEventListener('cora:languagechange',()=>{for(const [id,b] of Object.entries(buttons))b.setAttribute('aria-label',T(LABELS[id]));if(active){[category.textContent,line1.textContent,line2.textContent]=COPY[active].map(T);labelSize=null;}});
    function hit(p){return rects.filter(r=>r.visible&&inside(p,r,9)).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y))[0]?.id??null;}
    function local(e){const r=viewport?.scene;return r?{x:e.clientX-r.left,y:e.clientY-r.top}:null;}
    function inBridge(p,r){if(!annotationRect)return false;if(inside(p,annotationRect,12))return true;
      const a={x:r.x,y:r.y},b={x:(annotationRect.left+annotationRect.right)/2,y:(annotationRect.top+annotationRect.bottom)/2},dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
      return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<18;
    }
    scene.addEventListener('pointermove',e=>{
      if(!enabled||e.pointerType==='touch'||mode==='focus'||gesture)return;
      point=local(e);if(!point)return;const id=hit(point);
      if(id)activate(id,'hover');else if(mode==='hover'){const r=rects.find(r=>r.id===active);if(!r||!inBridge(point,r))clear();}
    },{passive:true});
    scene.addEventListener('pointerleave',()=>{if(mode==='hover')clear();});
    document.addEventListener('pointerdown',e=>{if(!layer.contains(e.target)&&e.target!==canvas)clear();},{capture:true,passive:true});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')clear();});
    addEventListener('blur',clear);addEventListener('scroll',clear,{passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
    function measure(time){
      const s=scene.getBoundingClientRect(),c=canvas.getBoundingClientRect();viewport={scene:s,canvas:c,width:s.width,height:s.height};
      const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left-s.left,top:r.top-s.top,right:r.right-s.left,bottom:r.bottom-s.top};};
      obstacles=[...scene.querySelectorAll('h2 span,.obsession-kicker,.obsession-copy'),...document.querySelectorAll('.micro-header > *')].map(rect);
      lastLayout=time;
    }
    function update(projection,time,isActive,reduced,dragging){
      const wasEnabled=enabled;enabled=!!isActive&&!!projection;
      if(!enabled){if(!wasEnabled)return;clear();gesture=null;for(const b of Object.values(buttons)){b.tabIndex=-1;b.disabled=true;}return;}
      if(!viewport||time-lastLayout>200)measure(time);
      const dx=viewport.canvas.left-viewport.scene.left,dy=viewport.canvas.top-viewport.scene.top;
      rects=projection.stickers.map(r=>({...r,x:r.x+dx,y:r.y+dy,left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy}));
      for(const r of rects){const b=buttons[r.id];b.disabled=!r.visible;b.tabIndex=r.visible?0:-1;style(b,{left:`${r.left-9}px`,top:`${r.top-9}px`,width:`${r.right-r.left+18}px`,height:`${r.bottom-r.top+18}px`});}
      if(dragging){clear();return;}
      const r=rects.find(r=>r.id===active);if(!r?.visible){if(active)clear();return;}
      if(mode==='hover'&&point&&!inside(point,r,12)&&!inBridge(point,r)){clear();return;}
      if(!labelSize)labelSize={width:note.offsetWidth,height:note.offsetHeight};
      const box={left:projection.bounds.left+dx-5,top:projection.bounds.top+dy-5,right:projection.bounds.right+dx+5,bottom:projection.bounds.bottom+dy+5};
      annotationRect=choosePosition(active,r,box,labelSize.width,labelSize.height,viewport,obstacles);
      style(note,{left:`${Math.round(annotationRect.left)}px`,top:`${Math.round(annotationRect.top)}px`});
      note.classList.toggle('is-reduced',reduced);if(revealFrame>0)revealFrame--;else note.classList.add('is-visible');
    }
    return {update,clear,hit,begin(e){if(!enabled)return false;const p=local(e),id=p?hit(p):null;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,sticker:id,touch:e.pointerType==='touch',moved:false};if(e.pointerType==='touch')clear();return !!id&&e.pointerType==='touch';},
      move(e){if(gesture?.id===e.pointerId&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>6){gesture.moved=true;clear();}},
      end(e){if(gesture?.id!==e.pointerId)return;const g=gesture;gesture=null;if(g.touch&&!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<=6&&g.sticker){const p=local(e);if(p&&hit(p)===g.sticker)activate(g.sticker,'touch');}},
      cancel(){gesture=null;},inspect(){return {active,mode,rects,annotationRect};}};
  }
  const api={create,COPY,choosePosition,inside};if(typeof module==='object'&&module.exports)module.exports=api;else host.CoraHelmetAnnotations=api;
})(typeof globalThis==='object'?globalThis:this);
