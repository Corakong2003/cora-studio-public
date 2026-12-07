/* AP-019: single immutable K3, connected to the full site's original scroll owner.
   No image swap, second RAF, scroll listener, new pose or altered idle parameters. */
const CoraKoalaPortal = (() => {
  'use strict';
  const aspect=1230/1278, clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  function sequence(progress) {
    // Preserve the approved Cora type trajectory. The character and white
    // handoff below advance during its deliberate letterform hold.
    const geometryProgress=progress<=.57?progress:progress<=.70?.57:
      progress<.84?.57+(.84-.57)*smooth(.70,.84,progress):progress;
    const portal=smooth(.26,.72,geometryProgress);
    return {progress,geometryProgress,portal,reveal:smooth(.24,.64,portal),
      handoff:smooth(.57,.84,progress),aperture:smooth(.57,.82,progress),
      ice:smooth(.57,.84,progress),exit:smooth(.57,.82,progress),
      rim:1-smooth(.80,.84,progress),aboutText:smooth(.84,.985,progress)};
  }
  function measureGlyph(el){
    const b=el.getBoundingClientRect(),c=getComputedStyle(el),f=parseFloat(c.fontSize);
    const ex=f*b.width/parseFloat(c.width),ey=f*b.height/parseFloat(c.lineHeight);
    return {x:b.left+ex*(799.5/2048),y:b.top+ey*(.72/2+(1854-434)/4096-733/2048),rx:ex*.205,ry:ey*.252};
  }
  function aboutGeometry(w,h){
    const narrow=w<=720;
    const extent=narrow?Math.min(w*.56,h*.24):Math.min(w*.43,h*(h<=650?.62:.73));
    return {extent,x:narrow?w*.5:w*.235,y:narrow?80+extent*aspect*.5:h*(h<=650?.53:.52)};
  }
  function create(canvas,{front,isReduced}){
    const beforeMode=new URLSearchParams(location.search).has('before'),auditMode=new URLSearchParams(location.search).has('geometry-audit');
    const ctx=canvas.getContext('2d'),image=new Image(),closed=new Image();
    const glyph=document.querySelector('.hero-word:not(.koala-pose-reference) .o-glyph');
    const reference=document.querySelector('.koala-pose-reference .o-glyph');
    const stage=document.querySelector('.stage');
    let idle=null,ready=false,active=false,lastProgress=null,lastMove=0,geometry=null,glyphCache=null,canvasCache=null,typeMetrics=null,geometryFallback=false;
    const invalidateGlyph=()=>{glyphCache=null;canvasCache=null;typeMetrics=null;geometryFallback=false;};
    addEventListener('resize',invalidateGlyph,{passive:true});document.fonts?.addEventListener('loadingdone',invalidateGlyph);document.fonts?.ready.then(invalidateGlyph);
    image.src='./assets/k3/k3-original.png';closed.src='./assets/k3/k3-closed-candidate.png';
    Promise.all([image.decode(),closed.decode()]).then(()=>{
      try{idle=window.createK3Idle(image,closed);window.CoraPerf?.wrapNamed(idle,"render","idleGL");window.K3Idle=idle;idle.pause(!active)}
      catch(e){canvas.dataset.idleFallback='static';console.warn('K3 idle unavailable; original retained',e)}
      ready=true;canvas.dataset.koala='ready';canvas.dataset.asset='KOR-WEB-004';
    }).catch(e=>{canvas.dataset.koala='asset-error';console.error('K3 asset unavailable',e)});
    function setActive(next){
      active=next;idle?.reduce(isReduced());idle?.pause(!next);
      canvas.dataset.k3Active=String(next);
    }
    // Calibrate native type once per viewport/font. Layout remains owned by CSS;
    // only the existing axis-aligned transforms are composed here each frame.
    function calibrateType(){
      const probe=glyph.closest('.hero-word').cloneNode(true);
      probe.removeAttribute('aria-label');probe.setAttribute('aria-hidden','true');
      probe.style.cssText='visibility:hidden;pointer-events:none;left:0;top:0;transform:none;--p:0;--portal-p:0;--portal-exit:0;';
      for(const span of probe.querySelectorAll('span'))span.style.transform='none';
      stage.append(probe);
      try{
        const o=probe.querySelector('.hero-o'),g=probe.querySelector('.o-glyph');
        const b=probe.getBoundingClientRect(),ob=o.getBoundingClientRect(),gb=g.getBoundingClientRect(),css=getComputedStyle(probe);
        const metrics={width:b.width,height:b.height,ox:ob.left-b.left,oy:ob.top-b.top,ow:ob.width,oh:ob.height,gx:gb.left-ob.left,gy:gb.top-ob.top,gw:gb.width,gh:gb.height,font:parseFloat(css.fontSize),stage:stage.getBoundingClientRect()};
        return metrics;
      }finally{probe.remove();}
    }
    function calculateGlyph(state,ref){
      const m=typeMetrics,p=ref?.57:Number(state.geometryProgress.toFixed(4)),portal=Number(state.portal.toFixed(4));
      const spacing=-.018*m.font*p,wordWidth=m.width+4*spacing,oWidth=m.ow+spacing,gWidth=m.gw+spacing;
      const parentScale=1+4.3*p,oScaleX=1+.025*p,gScale=1+.25*portal,gScaleX=gScale*(1+.045*portal);
      const wordX=m.stage.left+m.stage.width*.5-wordWidth*.5+wordWidth*.435*(1-parentScale);
      const wordY=m.stage.top+m.stage.height*.51-m.height*.5+m.height*.5*(1-parentScale);
      const localX=m.ox+spacing+oWidth*.5+(m.gx+gWidth*.5-oWidth*.5)*oScaleX-gWidth*gScaleX*oScaleX*.5;
      const localY=m.oy+m.gy+m.gh*.5-m.gh*gScale*.5;
      const ex=m.font*parentScale*oScaleX*gScaleX,ey=m.font*parentScale*gScale;
      return {x:wordX+localX*parentScale+ex*(799.5/2048),y:wordY+localY*parentScale+ey*(.72/2+(1854-434)/4096-733/2048),rx:ex*.205,ry:ey*.252};
    }
    function frame(time,state,aboutExit){
      if(!ready)return;const perfStart=performance.now();
      const w=innerWidth,h=innerHeight,before=beforeMode;
      // This canvas belongs to the sticky stage throughout its active interval.
      // Cache its stable box; dynamic glyph transforms retain their own key.
      if(before||!canvasCache)canvasCache={bounds:canvas.getBoundingClientRect(),cw:canvas.clientWidth,ch:canvas.clientHeight};
      const {bounds,cw,ch}=canvasCache,target=aboutGeometry(w,h);
      const ref=state.handoff>0,cacheKey=(ref?'reference':state.geometryProgress.toFixed(4))+':'+state.portal.toFixed(4);
      let initialCheck=false;
      if(!typeMetrics&&!beforeMode){typeMetrics=calibrateType();initialCheck=true;}
      if(beforeMode||geometryFallback||!glyphCache||glyphCache.key!==cacheKey)glyphCache={key:cacheKey,value:beforeMode||geometryFallback?measureGlyph(ref?reference:glyph):calculateGlyph(state,ref)};
      let start=glyphCache.value;
      if(initialCheck||auditMode){
        const live=measureGlyph(ref?reference:glyph);let error=0;
        for(const key of ['x','y','rx','ry'])error=Math.max(error,Math.abs(live[key]-start[key]));
        canvas.dataset.geometryCheck=error.toFixed(4);
        if(auditMode){canvas.dataset.geometryMath=JSON.stringify(start);canvas.dataset.geometryLive=JSON.stringify(live);document.documentElement.dataset.perfGeometryError=String(Math.max(Number(document.documentElement.dataset.perfGeometryError)||0,error));}
        if(error>1){geometryFallback=true;start=live;glyphCache={key:cacheKey,value:live};}
        canvas.dataset.geometryMode=geometryFallback?'dom-fallback':'cached-type';
      }
      if(auditMode){const live=measureGlyph(ref?reference:glyph),liveBounds=canvas.getBoundingClientRect();let delta=0;for(const k of ['x','y','rx','ry'])delta=Math.max(delta,Math.abs(live[k]-start[k]));for(const k of ['left','top','width','height'])delta=Math.max(delta,Math.abs(liveBounds[k]-bounds[k]));document.documentElement.dataset.perfGeometryError=String(Math.max(Number(document.documentElement.dataset.perfGeometryError)||0,delta));}
      window.CoraPerf?.record("K3measure",performance.now()-perfStart);const openingExtent=Math.max(target.extent*1.42,start.rx*3.1);
      const opening={extent:openingExtent,x:start.x-openingExtent*.025,y:start.y+openingExtent*aspect*.14};
      const needsContain=opening.y+opening.extent*aspect*.5>h;
      const travel=needsContain?1-Math.pow(1-state.handoff,3):state.handoff;
      const pose={extent:mix(opening.extent,target.extent,travel),x:mix(opening.x,target.x,travel),y:mix(opening.y,target.y,travel)-aboutExit*h*.95};
      // Native O retains its existing scale/release. Expand the same aperture as it leaves.
      const release=state.aperture,grow=1+release*Math.max(w/start.rx,h/start.ry)*1.2;
      const aperture={x:start.x,y:start.y-aboutExit*h*.95,rx:start.rx*grow,ry:start.ry*grow};
      if(lastProgress!==null&&Math.abs(state.progress-lastProgress)>.00015)lastMove=time;
      lastProgress=state.progress;
      const moving=time-lastMove<180;
      const dpr=Math.min(devicePixelRatio,2);
      if(canvas.width!==Math.round(cw*dpr)||canvas.height!==Math.round(ch*dpr)){canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr)}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);ctx.save();
      ctx.translate(-bounds.left,-bounds.top);
      ctx.beginPath();ctx.ellipse(aperture.x,aperture.y,aperture.rx,aperture.ry,0,0,Math.PI*2);ctx.clip();
      // The whole same source rises behind the native counter; no cut body layers.
      const entrance=(1-state.reveal)*(start.ry+opening.extent*aspect*.5);
      const drawY=pose.y+entrance*(1-state.handoff);
      const source=idle?idle.render({reduced:isReduced(),moving}):image;
      ctx.drawImage(source,pose.x-pose.extent*.5,drawY-pose.extent*aspect*.5,pose.extent,pose.extent*aspect);ctx.restore();
      for(const [key,value] of [['--ice-origin-x',start.x+'px'],['--ice-origin-y',start.y+'px']])if(before||stage.style.getPropertyValue(key)!==value)stage.style.setProperty(key,value);
      canvas.dataset.koalaState=state.handoff===0?'portal':state.handoff===1?'about':'transition';
      canvas.dataset.drawCount='1';canvas.dataset.koalaProgress=state.progress.toFixed(5);
      canvas.dataset.koalaBlink=String(idle?.state.output?.blink||0);
      window.CoraPerf?.record("K3total",performance.now()-perfStart);geometry={progress:state.progress,pose:{...pose,y:drawY},target,aperture,travel,release,aboutExit,moving,ready,active,src:image.currentSrc,scaleX:pose.extent/1278,scaleY:pose.extent/1278};
    }
    window.K3Integration={get state(){return {...geometry,idle:idle?.state}},aboutGeometry};
    return {frame,setActive};
  }
  return {create,sequence,aboutGeometry};
})();
