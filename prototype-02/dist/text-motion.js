(() => {
  if(!window.gsap || !window.SplitText)return;
  gsap.registerPlugin(SplitText);
  const root=document.documentElement, media=matchMedia('(prefers-reduced-motion: reduce)');
  const entries=[...document.querySelectorAll('.about-copy p,.work-details p > span')].map(el=>({el,split:null,shown:false}));
  const reduced=()=>media.matches||root.classList.contains('reduced');
  function clear(){entries.forEach(e=>{e.split?.revert();e.split=null;e.shown=false;});}
  function visible(e){
    if(reduced()){const r=e.el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;}
    if(e.el.closest('.about-copy'))return +root.style.getPropertyValue('--about-text-p')>.8 && +root.style.getPropertyValue('--about-exit')<.1;
    const p=e.el.closest('[data-project]'), work=e.el.closest('.work');return work.getAttribute('aria-hidden')==='false'&&String(+p.dataset.project+1)===work.dataset.active;
  }
  function frame(){
    if(document.hidden)return;
    if(reduced()){if(entries.some(e=>e.split))clear();return;}
    for(const e of entries){if(e.shown||!visible(e))continue;e.shown=true;
      e.split=SplitText.create(e.el,{type:'lines',autoSplit:true,aria:'none',linesClass:'cora-text-line',onSplit(self){return gsap.fromTo(self.lines,{y:10,opacity:0},{y:0,opacity:1,duration:.5,stagger:.05,ease:'power2.out',clearProps:'transform,opacity'});}});
    }
  }
  document.addEventListener('cora:beforelanguagechange',clear);
  document.addEventListener('cora:languagechange',clear);
  media.addEventListener('change',clear);
  document.querySelector('.motion-toggle').addEventListener('click',clear);
  document.fonts.ready.then(()=>gsap.ticker.add(frame));
  for(const link of document.querySelectorAll('.skills-list a,.ending-contact a')){
    const set=on=>gsap.to(link,{'--type-underline':on?1:0,duration:reduced()?0:.18,ease:'power2.out',overwrite:true});
    link.addEventListener('pointerenter',()=>set(true));link.addEventListener('pointerleave',()=>set(false));link.addEventListener('focus',()=>set(true));link.addEventListener('blur',()=>set(false));
  }
  addEventListener('pagehide',()=>{clear();gsap.ticker.remove(frame);});
})();
