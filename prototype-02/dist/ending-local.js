(function(){
  'use strict';
  const nav=document.querySelector('.ending-contact'),button=nav?.querySelector('.ending-contact-toggle'),links=nav?.querySelector('.ending-contact-links');
  if(!nav||!button||!links)return;
  const root=document.documentElement;
  const language=()=>root.lang.startsWith('zh')?'zh':'en';
  function labels(){
    const zh=language()==='zh';button.querySelector('span').textContent=zh?'联系我':'Get in touch';nav.setAttribute('aria-label',zh?'联系方式':'Contact');
    const anchors=links.querySelectorAll('a');anchors[0].textContent=zh?'发一封邮件 ↗':'Email ↗';anchors[1].textContent='GitHub ↗';anchors[2].textContent=zh?'查看简历 ↗':'Résumé ↗';
    anchors[2].setAttribute('aria-label',zh?'简历 PDF（新标签页）':'Résumé PDF (new tab)');
  }
  function close(restoreFocus=false){links.hidden=true;links.inert=true;button.setAttribute('aria-expanded','false');if(restoreFocus&&!nav.inert)button.focus({preventScroll:true});}
  function open(){if(nav.inert||nav.getAttribute('aria-hidden')==='true')return;links.hidden=false;links.inert=false;button.setAttribute('aria-expanded','true');}
  button.addEventListener('click',()=>{if(links.hidden)open();else close();});
  nav.addEventListener('keydown',event=>{if(event.key==='Escape'&&!links.hidden){event.preventDefault();event.stopPropagation();close(true);}else if(event.key==='ArrowDown'&&event.target===button){event.preventDefault();open();links.querySelector('a').focus({preventScroll:true});}});
  document.addEventListener('pointerdown',event=>{if(!nav.contains(event.target))close();});
  document.addEventListener('focusin',event=>{if(!nav.contains(event.target))close();});
  links.addEventListener('click',event=>{if(event.target.closest('a'))close(true);});
  document.addEventListener('cora:twin-beforeopen',()=>close());
  document.addEventListener('cora:languagechange',labels);
  new MutationObserver(labels).observe(root,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(()=>{if(nav.inert||nav.getAttribute('aria-hidden')==='true')close();}).observe(nav,{attributes:true,attributeFilter:['inert','aria-hidden']});
  window.addEventListener('pagehide',()=>close());labels();
})();
