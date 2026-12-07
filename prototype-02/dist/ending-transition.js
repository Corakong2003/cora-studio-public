/* P05.4: pure current-scroll expansion of the existing WORK preview. */
(function(host){
  'use strict';
  const start=11.15;
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  function sample(y,out){
    out.width=smooth(.08,1.38,y);
    out.height=smooth(.18,1.62,y);
    out.exit=smooth(.12,.83,y);
    out.blue=smooth(.20,1.15,y);
    out.headline=smooth(.48,1.30,y);
    out.links=smooth(1.43,1.76,y);
    out.signature=smooth(1.62,1.89,y);
    out.koala=smooth(1.75,1.98,y);
    return out;
  }
  const api={start,sample};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const root=document.documentElement,work=document.querySelector('.work');
  const preview=work.querySelector('.work-preview'),section=preview.querySelector('.ending');
  const chrome=work.querySelector('.work-chrome'),contact=section.querySelector('.ending-contact'),back=section.querySelector('.ending-return');
  const worlds=Array.from(preview.querySelectorAll('.work-world')),state={};
  let lastY,lastReduced,lastWidth,lastHeight;
  function access(el,on){if(el.inert===on)el.inert=!on;const hidden=String(!on);if(el.getAttribute('aria-hidden')!==hidden)el.setAttribute('aria-hidden',hidden);}
  back.addEventListener('click',()=>{
    document.querySelector('.motion-toggle')?.focus({preventScroll:true});
    host.scrollTo({top:0,left:0,behavior:lastReduced?'auto':'smooth'});
  });
  api.render=function(reduced,workState){
    const y=host.scrollY/innerHeight-start;
    sample(reduced?2:y,state);
    // The poster is a descendant of WORK: never inert its ancestor at Ending.
    access(work,reduced||workState.row4===1);
    access(chrome,reduced||state.exit===0);
    const visible=reduced||state.headline>0;
    access(section,visible);
    access(contact,reduced||state.links===1);
    access(back,reduced||state.koala===1);
    worlds.forEach((el,i)=>access(el,reduced||(i===workState.active&&state.blue<1)));
    if(chrome.inert&&chrome.contains(document.activeElement))document.querySelector('.motion-toggle')?.focus({preventScroll:true});
    if(section.inert&&section.contains(document.activeElement))document.querySelector('.motion-toggle')?.focus({preventScroll:true});
    if(reduced){
      const r=section.getBoundingClientRect();
      root.style.setProperty('--ending-reduced',smooth(innerHeight,innerHeight*.72,r.top).toFixed(5));
      if(r.top<innerHeight*.75)access(work.querySelector('.work-now'),false);
    }
    if(y===lastY&&reduced===lastReduced&&innerWidth===lastWidth&&innerHeight===lastHeight)return;
    for(const key in state)root.style.setProperty('--ending-'+key,state[key].toFixed(5));
    // Visibility follows the veil, accessibility follows the readable headline.
    section.style.visibility=reduced||state.blue>0?'visible':'hidden';
    root.classList.toggle('ending-handoff',!reduced&&y>0);
    root.classList.toggle('ending-final',!reduced&&state.height===1);
    lastY=y;lastReduced=reduced;lastWidth=innerWidth;lastHeight=innerHeight;
  };
  host.CoraEnding=api;
})(typeof globalThis==='object'?globalThis:this);
