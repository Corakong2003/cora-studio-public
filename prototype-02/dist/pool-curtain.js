/* AP029 v8. Stationary texture-derived WORK and one soft, center-out water reveal. */
(() => {
  'use strict';
  const clamp=n=>Math.max(0,Math.min(1,n));
  let targets=null,geometry=null,lastView=null,lastMask='',lettersMask='',failed=false,entryTL=null,exitTL=null;
  const state={helmet:1,copy:1,water:0,open:0,frame:0,objects:0,helmetScale:1,helmetY:0,exitScale:1,exitY:0,exitFade:1,ending:0,header:1};
  function build(){try{
    if(!window.gsap)throw Error('GSAP unavailable');
    entryTL=gsap.timeline({paused:true})
      .fromTo(state,{copy:1,helmet:1,helmetScale:1,helmetY:0},{copy:0,helmet:0,helmetScale:.93,helmetY:-24,duration:.46,ease:'power1.inOut'},0)
      .fromTo(state,{water:0},{water:1,duration:.24,ease:'sine.inOut'},.18)
      .fromTo(state,{open:0},{open:1,duration:.43,ease:'power1.inOut'},.42)
      .fromTo(state,{frame:0},{frame:1,duration:.15,ease:'sine.inOut'},.85)
      .fromTo(state,{objects:0},{objects:1,duration:.12,ease:'sine.out'},.88);
    exitTL=gsap.timeline({paused:true})
      .fromTo(state,{exitScale:1,exitY:0},{exitScale:.88,exitY:-70,duration:1,ease:'sine.inOut'},0)
      .fromTo(state,{exitFade:1},{exitFade:0,duration:.6,ease:'sine.inOut'},.22)
      .fromTo(state,{ending:0,header:1},{ending:1,header:0,duration:.55,ease:'sine.inOut'},.2);
  }catch(error){failed=true;}}
  build();
  function evaluate(entry,exit,reduced){
    const t=clamp(entry),e=clamp(exit);
    if(failed||reduced){const pool=t>=.5&&e<.5,ending=e>=.5;return {helmet:t<.5?1:0,copy:t<.5?1:0,water:pool?1:0,open:1,frame:1,objects:1,helmetScale:1,helmetY:0,exitScale:1,exitY:0,exitFade:1,ending:ending?1:0,header:ending?0:1,mask:false,letters:true};}
    try{entryTL.progress(t,true);exitTL.progress(e,true);return {...state,water:state.water*state.exitFade,mask:t>0&&t<.88,letters:true};}
    catch(error){failed=true;return evaluate(t,e,true);}
  }
  // Receives the exact existing texture, not a second font/layout implementation.
  // Encoding happens only when the original water texture changes dimensions.
  function setLetters(canvas){lettersMask=`url("${canvas.toDataURL()}")`;lastMask='';if(targets){targets.deck.dataset.workMaskSource=`${canvas.width}x${canvas.height}:original-letter-texture`;}if(lastView)apply(lastView);}
  function measure(){if(!targets)return;const w=targets.water.clientWidth,h=targets.water.clientHeight;if(!w||!h)return;geometry={w,h,rx:w*.95,ry:h*1.05};lastMask='';}
  function clearMask(){if(!targets)return;const style=targets.rim.style;style.maskImage='';style.webkitMaskImage='';lastMask='';}
  function apply(view){lastView=view;if(!targets)return;const {rim,deck}=targets;
    if(view.mask&&geometry){const {rx,ry}=geometry,q=view.open;
      // The letter alpha is constant. Only the second soft mask expands; it
      // reaches all four corners before removal, including the .52 text center.
      const radial=q>0?`,radial-gradient(ellipse ${Math.max(.1,rx*q).toFixed(3)}px ${Math.max(.1,ry*q).toFixed(3)}px at 50% 52%,#000 78%,transparent 100%)`:'';
      const mask=(lettersMask||'linear-gradient(transparent,transparent)')+radial;
      if(mask!==lastMask){rim.style.maskImage=mask;rim.style.webkitMaskImage=mask;lastMask=mask;}
    }else if(rim.style.maskImage||rim.style.webkitMaskImage)clearMask();
    const phase=view.mask?(view.open>0?'center-out-water':'stationary-WORK'):view.ending>0?'pool-pullback':'settled';
    if(deck.dataset.transitionPhase!==phase)deck.dataset.transitionPhase=phase;
    const coverage=view.open>=1?'full':view.mask?'partial':'unmasked';if(deck.dataset.apertureCoverage!==coverage)deck.dataset.apertureCoverage=coverage;
  }
  let observer=null;
  function mount(value){targets=value;measure();observer=new ResizeObserver(measure);observer.observe(targets.water);}
  addEventListener('pagehide',()=>{entryTL?.kill();exitTL?.kill();entryTL=exitTL=null;clearMask();});
  addEventListener('pageshow',()=>{if(!entryTL&&!failed)build();measure();});
  window.CoraPoolTransition={mount,evaluate,apply,setLetters,get available(){return !failed;},get geometry(){return geometry;}};
})();
