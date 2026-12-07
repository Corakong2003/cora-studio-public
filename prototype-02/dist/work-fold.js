/* P04.4: optional status popup. CoraFold is only the existing ticker hook. */
(function(host){
  'use strict';
  const workStart=5.35,workEnd=11.15,threshold=.12;
  function scrollCloses(openY,y,height,eligible){return !eligible||Math.abs(y-openY)>height*threshold;}
  const api={workStart,workEnd,threshold,scrollCloses};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const beforeMode=new URLSearchParams(location.search).has('before');
  const work=document.querySelector('.work'),note=work.querySelector('.work-now');
  const trigger=note.querySelector('.now-trigger'),panel=note.querySelector('.now-window'),close=note.querySelector('.now-close');
  let open=false,openY=0,eligible=false,lastReduced;
  function setOpen(next,restoreFocus,instant=false,reason='user'){
    if(open===next){if(instant){note.dataset.instant='true';note.dataset.closing='false'}else if(open)close.focus({preventScroll:true});return;}
    open=next;
    if(open)openY=host.scrollY;
    note.dataset.instant=String(instant);note.dataset.closing=String(!open&&!instant&&!lastReduced);
    note.dataset.open=String(open);panel.inert=!open;panel.setAttribute('aria-hidden',String(!open));
    trigger.setAttribute('aria-expanded',String(open));
    document.dispatchEvent(new CustomEvent('cora:nowchange',{detail:{open,reason}}));
    if(open)close.focus({preventScroll:true});
    else if(restoreFocus)trigger.focus({preventScroll:true});
  }
  panel.addEventListener('transitionend',event=>{if(event.target===panel&&event.propertyName==='transform'&&!open)note.dataset.closing='false'});
  trigger.addEventListener('click',()=>{if(eligible)setOpen(true,false)});
  close.addEventListener('click',()=>setOpen(false,true));
  // Non-modal: WORK remains usable; Escape also works after focus moves outside.
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&open){event.preventDefault();setOpen(false,true)}});
  api.render=function(reduced,state,frameMetrics=null){
    if(note.dataset.instant==='true')note.dataset.instant='false';
    const y=(frameMetrics?frameMetrics.scrollY:host.scrollY)/(frameMetrics?frameMetrics.innerHeight:host.innerHeight);
    eligible=reduced||(state.row4===1&&y>=workStart&&y<=workEnd);
    const departing=reduced!==lastReduced||scrollCloses(openY,frameMetrics?frameMetrics.scrollY:host.scrollY,frameMetrics?frameMetrics.innerHeight:host.innerHeight,eligible);
    if(open&&departing){
      const focused=note.contains(document.activeElement);
      setOpen(false,false,true,'scroll-or-scene');
      if(focused)(eligible?trigger:document.querySelector('.motion-toggle')).focus({preventScroll:true});
    }else if(!open&&note.dataset.closing==='true'&&departing)setOpen(false,false,true,'scroll-or-scene');
    const inert=!eligible,hidden=String(inert);if(beforeMode||note.inert!==inert)note.inert=inert;if(beforeMode||note.getAttribute('aria-hidden')!==hidden)note.setAttribute('aria-hidden',hidden);lastReduced=reduced;
  };
  host.CoraFold=api;
})(typeof globalThis==='object'?globalThis:this);
