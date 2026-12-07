(() => {
  'use strict';
  const root=document.documentElement, key='cora-review-language-v1';
  let language='zh-CN', dictionaries={}, sequence=0;
  try { if(localStorage.getItem(key)==='en') language='en'; } catch {}
  const t=key=>dictionaries[language]?.[key] ?? dictionaries.en?.[key] ?? key;
  const records=[];
  const excluded='.hero-word,#about-title,script,style,svg,.phase,.motion-toggle,.kp-clock,.kp-status,.kp-caption,.kp-fallback';
  const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()) {
    const node=walker.currentNode, original=node.nodeValue, source=original.trim();
    if(source && !node.parentElement?.closest(excluded)) records.push({node,parent:node.parentNode,index:[...node.parentNode.childNodes].indexOf(node),source,prefix:original.match(/^\s*/)[0],suffix:original.match(/\s*$/)[0]});
  }
  const attrs=[];
  document.querySelectorAll('[aria-label],[alt],meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[property="og:image:alt"],meta[name="twitter:title"],meta[name="twitter:description"]').forEach(el=>{
    if(el.closest('.hero-word,#about-title')||el.matches('.kp-scene,.kp-leaf'))return;
    for(const name of ['aria-label','alt',...(el.tagName==='META'?['content']:[])]) if(el.hasAttribute(name))attrs.push({el,name,source:el.getAttribute(name)});
  });
  const control=document.querySelector('.language-switch');
  function render(){
    document.dispatchEvent(new Event('cora:beforelanguagechange'));
    root.lang=language;
    records.forEach(({parent,index,source,prefix,suffix})=>{const node=parent.childNodes[index];if(node?.nodeType===3)node.nodeValue=prefix+t(source)+suffix;});
    attrs.forEach(({el,name,source})=>el.setAttribute(name,t(source)));
    control.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===language)));
    control.setAttribute('aria-label',language==='en'?'Language':'语言');
    document.dispatchEvent(new CustomEvent('cora:languagechange',{detail:{language}}));
  }
  function select(next){
    if(!['en','zh-CN'].includes(next)||next===language)return;
    const ticket=++sequence;
    document.dispatchEvent(new Event('cora:beforelanguagechange'));
    const targets=[...document.querySelectorAll('.about-copy,.about-note,.work-details,.skills-list,.now-content')];
    const apply=()=>{if(ticket!==sequence)return;language=next;try{localStorage.setItem(key,next);}catch{}render();};
    if(window.gsap&&!root.classList.contains('reduced')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      gsap.killTweensOf(targets);gsap.to(targets,{opacity:0,duration:.1,onComplete(){apply();gsap.to(targets,{opacity:1,duration:.15,clearProps:'opacity'});}});
    }else{window.gsap?.killTweensOf(targets);window.gsap?.set(targets,{clearProps:'opacity'});apply();}
  }
  window.CoraI18n={t,get language(){return language;},select};
  control.addEventListener('click',e=>{const b=e.target.closest('[data-lang]');if(b)select(b.dataset.lang);});
  Promise.all(['en','zh-CN'].map(async lang=>{const r=await fetch('./locales/'+lang+'.json');if(!r.ok)throw Error('Language load');dictionaries[lang]=await r.json();})).then(render).catch(()=>{root.lang='en';control.hidden=true;});
})();
