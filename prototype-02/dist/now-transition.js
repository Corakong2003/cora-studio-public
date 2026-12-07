/* P04.1: current-position tracks; no direction, timers, observers or new RAF. */
(function (host) {
  'use strict';
  const start=11.15, range=1.15, release=12.5;
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  function sample(y,out) {
    const p=(y-start)/range;
    out.exit=smooth(0,.55,p);
    for(let i=1;i<=4;i++)out['exit'+i]=smooth(.015+(i-1)*.035,.29+(i-1)*.035,p);
    out.index=smooth(.40,.52,p);
    out.stamp=smooth(.46,.60,p);
    out.title=smooth(.40,.64,p);
    for(let i=1;i<=5;i++)out['row'+i]=smooth(.56+(i-1)*.035,.76+(i-1)*.035,p);
    out.rule=smooth(.80,1,p);
    return out;
  }
  const api={start,range,release,sample};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const root=document.documentElement,section=document.querySelector('.right-now'),work=document.querySelector('.work'),phase=document.querySelector('.phase');
  const state={}; let lastY=-1,lastReduced,lastHeight=-1,reducedTop=0;
  function access(el,visible){if(el.inert===visible)el.inert=!visible;const a=String(!visible);if(el.getAttribute('aria-hidden')!==a)el.setAttribute('aria-hidden',a);}
  api.render=function(reduced,workState){
    const y=scrollY/innerHeight;
    // Existing ticker owns smoothing in earlier chapters. P04 deliberately
    // uses actual scroll geometry so release into normal flow is pixel exact.
    if(y!==lastY||reduced!==lastReduced||innerHeight!==lastHeight){
      if(reduced&&(lastReduced!==reduced||lastHeight!==innerHeight))reducedTop=section.offsetTop;
      sample(reduced?0:y,state);
      for(const key in state)root.style.setProperty('--now-'+key,state[key].toFixed(5));
      section.style.setProperty('--now-pin',reduced?'0px':Math.min(0,scrollY-release*innerHeight).toFixed(3)+'px');
      root.classList.toggle('now-started',!reduced&&y>start);
      root.style.setProperty('--now-header-top',reduced?reducedTop+'px':(release*100)+'vh');
      root.classList.toggle('now-flow',reduced?scrollY>=reducedTop:y>=release);
      section.style.visibility=reduced||state.stamp>0?'visible':'hidden';
      lastY=y;lastReduced=reduced;lastHeight=innerHeight;
    }
    access(work,reduced||(workState.row4===1&&state.exit===0));
    access(section,reduced||state.row5===1);
    if(reduced?scrollY>=reducedTop:state.title>.5)phase.textContent='RIGHT NOW / DRAFT';
  };
  host.CoraNow=api;
})(typeof globalThis==='object'?globalThis:this);
