/* P03.5: one current-progress system. No traversal state or second RAF. */
(function(host){
  'use strict';
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  const start=5.35,range=5.8,holds=[.36,.54,.70,.88];
  function sample(p,out){
    out.orbit=smooth(.015,.205,p);
    out.move=smooth(.015,.20,p);
    out.frame=smooth(.075,.205,p);
    out.copy=smooth(.015,.13,p);
    out.title=smooth(.21,.29,p);
    out.exit=smooth(.24,.30,p);
    out.pose=1-smooth(0,.12,p);
    out.scale=1-.09*out.orbit;
    out.row1=out.row2=out.row3=out.row4=out.title;
    // Keep caller's legacy track interface while retiring the reflection line.
    out.anchor=out.stretch=out.flat=0;
    const b=smooth(.44,.48,p),c=smooth(.60,.64,p),d=smooth(.76,.80,p);
    out.researchAlpha=1-b;
    out.preview0=out.exit*(1-b);out.preview1=b*(1-c);out.preview2=c*(1-d);out.preview3=d;
    out.active=p<.46?0:p<.62?1:p<.78?2:3;
    out.indicator=b+c+d;
    out.stop=smooth(.94,1,p);
    return out;
  }
  const api={start,range,holds,sample};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const root=document.documentElement,work=document.querySelector('.work');
  const buttons=Array.from(work.querySelectorAll('.work-row button'));
  const worlds=Array.from(work.querySelectorAll('.work-world'));
  const titles=Array.from(work.querySelectorAll('.work-active-title'));
  const details=Array.from(work.querySelectorAll('.work-details p'));
  let lastActive=-1,lastReduced;
  buttons.forEach((button,i)=>button.addEventListener('click',()=>{
    if(root.classList.contains('reduced'))worlds[i].scrollIntoView({block:'center',behavior:'auto'});
    else host.scrollTo({top:(start+range*holds[i])*innerHeight,behavior:'smooth'});
  }));
  api.render=function(reduced,s){
    root.style.setProperty('--work-about-visibility',!reduced&&s.move>0?'hidden':'visible');
    root.style.setProperty('--work-replace',s.exit.toFixed(5));
    root.style.setProperty('--work-research-alpha',s.researchAlpha.toFixed(5));
    root.style.setProperty('--work-move',reduced?0:s.move.toFixed(5));
    root.style.setProperty('--work-frame',reduced?1:s.frame.toFixed(5));
    root.style.setProperty('--work-helmet',reduced?1:(1-s.exit).toFixed(5));
    root.style.setProperty('--work-indicator',s.indicator.toFixed(5));
    root.style.setProperty('--work-stop',s.stop.toFixed(5));
    for(let i=0;i<4;i++)root.style.setProperty('--project-'+i,reduced?1:s['preview'+i].toFixed(5));
    // The transparent frame appears before the accessible portfolio content.
    work.style.visibility=reduced||s.frame>0?'visible':'hidden';
    if(lastActive!==s.active||lastReduced!==reduced){
      buttons.forEach((b,i)=>{b.setAttribute('aria-current',String(i===s.active));b.parentElement.classList.toggle('is-active',i===s.active);});
      worlds.forEach((el,i)=>{const inactive=!reduced&&i!==s.active;el.setAttribute('aria-hidden',String(inactive));el.inert=inactive;});
      titles.forEach((el,i)=>el.setAttribute('aria-hidden',String(!reduced&&i!==s.active)));
      details.forEach((el,i)=>el.setAttribute('aria-hidden',String(!reduced&&i!==s.active)));
      work.dataset.active=String(s.active+1);lastActive=s.active;lastReduced=reduced;
    }
  };
  host.CoraWork=api;
})(typeof globalThis==='object'?globalThis:this);
