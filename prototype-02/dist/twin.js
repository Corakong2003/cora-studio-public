(function () {
  'use strict';
  const content = window.CoraTwinContent;
  if (!content || !window.CoraTwinClient || !window.CoraTwinIME) return;
  const root = document.documentElement;
  const scene = document.querySelector('.ending-scene');
  if (!scene) return;
  const copy = {
    zh: {entry:'meet my ai', invitation:'和我聊聊 ↗', title:['既然来了，','再聊两句。'], note:'关于 AI、赛车、音乐，或是那只爱睡觉的考拉。', subtitle:'AI 分身 · 非本人实时回复', close:'返回网站', preview:'AI 生成回复 · 发送后由 OpenRouter 及模型提供商处理，请勿输入私密信息', topics:'不知道从哪儿开始？', prompts:['为什么做这个网站？','你喜欢谁，F1车手？','你喜欢什么歌手？','为什么喜欢考拉？'], labels:['网站的起点 ↗','F1 & George ↗','听点什么 ↗','为什么是 Kora ↗'], placeholder:'想聊点什么？', input:'输入聊天内容', send:'发送消息', me:'你', clear:'清空对话', memory:'本站不记录对话；页面记录可清空。OpenRouter 及模型提供商会处理消息。', cleared:'对话已清空', limit:'这一页已聊了 40 条，清空后可以重新开始。', edition:'ONE MORE CONVERSATION', footer:'CORA AI TWIN / OPENROUTER PREVIEW'},
    en: {entry:'meet my ai', invitation:'Let’s chat ↗', title:['One more','conversation.'], note:'AI, racing, music, or that koala who loves a good nap.', subtitle:'AI twin · Not a live conversation with Cora', close:'Back to website', preview:'AI-generated replies · Messages are processed by OpenRouter and its model provider. Avoid private information.', topics:'A little conversation starter', prompts:['Why did you build this website?','Do you like F1?','What music do you like?','Why do you like koalas?'], labels:['Why this website ↗','F1 & George ↗','On repeat ↗','Why Kora ↗'], placeholder:'What’s on your mind?', input:'Your message', send:'Send message', me:'YOU', clear:'Clear chat', memory:'This site does not log chats. Clear erases page history; OpenRouter and its model provider process messages.', cleared:'Chat cleared', limit:'This page has 40 messages. Clear the chat to start again.', edition:'ONE MORE CONVERSATION', footer:'CORA AI TWIN / OPENROUTER PREVIEW'}
  };
  let language = root.lang.startsWith('zh') ? 'zh' : 'en';
  let messages = [];
  let chatState={messages:[],busy:false,error:null,canRetry:false};
  let connection='checking';
  const statusCopy={
    zh:{checking:'正在检查连接…',ready:'OpenRouter 已配置 · 发消息后开始生成',missing:'尚未配置 OpenRouter 密钥，暂时无法生成回复。',offline:'无法连接本地服务，请稍后重试。',pending:'正在想…',stop:'停止生成',retry:'重试这一条',interrupted:'回复未完成',truncated:'已达到本次回复长度上限',errors:{free_unavailable:'免费通道暂不可用；本预览不会转为付费，请稍后重试。',model_unavailable:'固定免费模型暂不可用；不会自动切换模型。',not_configured:'尚未配置 OpenRouter 密钥，暂时无法生成回复。',configuration:'OpenRouter 凭据或模型权限需要检查。',rate_limited:'请求或免费额度暂受限制，请稍后再试；不会转为付费。',busy:'上一条请求正在收尾，请稍后重试。',timeout:'这次回复等得有点久，请重试。',upstream_unavailable:'暂时连不上 OpenRouter，请稍后重试。',empty_response:'模型没有返回正文，请重试。',stream_interrupted:'连接中断了，回复尚未完成。',stopped:'已停止生成，可以重试这一条。',network:'网络连接失败，请重试。',input_limit:'每条最多 500 字。',session_limit:'这一页已聊了 40 条，清空后重新开始。',context_limit:'上下文太长了，请清空后重新开始。',invalid_request:'请求格式有误，请清空后重试。'}},
    en:{checking:'Checking connection…',ready:'OpenRouter configured · Send a message to begin',missing:'OpenRouter key is not configured. Replies are unavailable.',offline:'Local service is unreachable. Please try again.',pending:'Thinking…',stop:'Stop generating',retry:'Retry this message',interrupted:'Reply interrupted',truncated:'Reply length limit reached',errors:{free_unavailable:'The free route is unavailable. No paid fallback will be used.',model_unavailable:'The fixed free model is unavailable. No model switch will be made.',not_configured:'OpenRouter key is not configured. Replies are unavailable.',configuration:'OpenRouter credentials or model permissions need checking.',rate_limited:'Request or free-tier limits reached. Please retry later; no paid fallback.',busy:'The previous request is finishing. Please retry shortly.',timeout:'This reply timed out. Please retry.',upstream_unavailable:'OpenRouter is unavailable right now. Please retry.',empty_response:'The model returned no answer. Please retry.',stream_interrupted:'Connection interrupted; this reply is incomplete.',stopped:'Generation stopped. You can retry this message.',network:'Connection failed. Please retry.',input_limit:'Please keep each message under 500 characters.',session_limit:'40 exchanges reached. Clear the chat to start again.',context_limit:'Context is too long. Please clear the chat.',invalid_request:'Invalid request. Please clear and retry.'}}
  };
  let opener = null;
  const entry = document.createElement('button');
  entry.type = 'button'; entry.className = 'twin-entry'; entry.hidden = true;
  entry.setAttribute('aria-haspopup','dialog'); entry.setAttribute('aria-controls','cora-twin');
  const entryLabel = document.createElement('span'); entryLabel.className='twin-entry-label';
  entry.innerHTML=`<span class="twin-corner-paper" aria-hidden="true"><svg viewBox="0 0 160 140" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="twin-corner-cream" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#b6ae99"/><stop offset=".18" stop-color="#e5ddca"/><stop offset=".38" stop-color="#fffdf4"/><stop offset=".75" stop-color="#f8f2e3"/><stop offset="1" stop-color="#ddd4c1"/></linearGradient><linearGradient id="twin-corner-depth" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#0b2467" stop-opacity=".23"/><stop offset=".7" stop-color="#e9edf5" stop-opacity=".1"/></linearGradient></defs><path d="M0 0C42 66 98 106 160 140H0Z" fill="#e5e9f2"/><path class="twin-corner-depth-path" d="M0 3C48 22 112 9 151 20C135 70 139 117 160 140C98 109 42 69 0 3Z" fill="url(#twin-corner-depth)"/><g class="twin-corner-back"><path class="twin-corner-face" d="M0 0C48 18 112 3 150 15C135 64 139 112 160 140C98 106 42 66 0 0Z" fill="url(#twin-corner-cream)"/><path class="twin-corner-highlight" d="M3 2C51 20 112 5 148 16" stroke="#fffef8" stroke-width="1.3" fill="none" opacity=".95"/><path d="M0 0C42 66 98 106 160 140" stroke="#a89e86" stroke-width="1.2" fill="none" opacity=".45"/><path d="M1 1C44 65 99 104 157 137" stroke="#fffdf3" stroke-width=".8" fill="none" opacity=".65"/></g></svg><span class="twin-corner-title">meet my ai</span><span class="twin-corner-invitation"></span></span>`;
  const invitation=entry.querySelector('.twin-corner-invitation');
  entry.append(entryLabel);scene.append(entry);
  const dialog = document.createElement('dialog');
  dialog.id='cora-twin'; dialog.className='cora-twin'; dialog.setAttribute('aria-labelledby','twin-heading'); dialog.tabIndex=-1;
  dialog.innerHTML = `<div class="twin-shell">
    <section class="twin-main">
      <header class="twin-topbar"><div><h2 class="twin-heading" id="twin-heading">CORA AI</h2></div>
        <div class="twin-tools"><button type="button" class="twin-info-toggle" aria-expanded="false" aria-controls="twin-info">i</button><div class="twin-language" role="group" aria-label="Language"><button type="button" data-twin-lang="zh" lang="zh-CN">中</button><button type="button" data-twin-lang="en" lang="en">EN</button></div><button type="button" class="twin-close">×</button></div>
      </header>
      <section class="twin-info" id="twin-info" aria-labelledby="twin-info-heading" hidden><header><h3 id="twin-info-heading"></h3><button type="button" class="twin-info-close">×</button></header><p class="twin-info-body"></p></section>
      <div class="twin-messages" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation"></div>
      <div class="twin-bottom">
        <div class="twin-topics"></div>
        <form class="twin-compose"><textarea maxlength="500" rows="1" autocomplete="off" spellcheck="false"></textarea><button type="submit" class="twin-send" disabled>↑</button></form>
        <div class="twin-request-row"><p class="twin-request-status" role="status"></p><button type="button" class="twin-stop" hidden></button><button type="button" class="twin-retry" hidden></button></div><div class="twin-footnotes"><button type="button" class="twin-clear"></button></div>
      </div>
    </section><p class="twin-live" role="status"></p>
  </div>`;
  document.body.append(dialog);
  const $ = selector => dialog.querySelector(selector);
  const log=$('.twin-messages'), textarea=$('textarea'), form=$('form'), send=$('.twin-send');
  const apply = (selector,text) => { $(selector).textContent=text; };
  const ime=window.CoraTwinIME.createGuard();
  let pendingLanguage=null,compositionTimer=0;
  const info=$('.twin-info'),infoButton=$('.twin-info-toggle');
  const infoCopy={zh:{title:'关于这个 AI',close:'关闭说明',body:'这是 Cora 的 AI 分身，不是本人实时回复。\n\n发送后，公开人物资料与当前对话会交给 OpenRouter 及所选模型提供商处理，请勿输入私密信息。\n\n本站不记录对话。对话只保留在当前页面；清空或刷新会移除页面记录。关闭聊天会停止生成，保留本页记录。服务商的数据处理遵循其自身政策。\n\nAI 可能出错，也不能代表 Cora 承诺合作或执行外部操作。'},en:{title:'About this AI',close:'Close information',body:'This is Cora’s AI twin, not Cora replying live.\n\nWhen you send a message, the public persona and current conversation are processed by OpenRouter and its model provider. Please avoid private information.\n\nThis site does not log chats. History stays in this page; clear or refresh removes it. Closing the chat stops generation and keeps this page’s history. Providers process data under their own policies.\n\nAI can make mistakes. It cannot make commitments or take external actions for Cora.'}};
  function hideInfo(restoreFocus=false){info.hidden=true;infoButton.setAttribute('aria-expanded','false');if(restoreFocus)infoButton.focus({preventScroll:true});}
  infoButton.addEventListener('click',()=>{if(info.hidden){info.hidden=false;infoButton.setAttribute('aria-expanded','true');$('.twin-info-close').focus({preventScroll:true});}else hideInfo(true);});
  $('.twin-info-close').addEventListener('click',()=>hideInfo(true));
  dialog.addEventListener('pointerdown',event=>{if(!info.hidden&&!info.contains(event.target)&&!infoButton.contains(event.target))hideInfo();});

  function drawMessages() {
    log.replaceChildren();
    const all=[{role:'assistant',text:content.replies.greeting[language]},...messages];
    for(const message of all) {
      const wrapper=document.createElement('div'); wrapper.className='twin-message'+(message.role==='user'?' twin-message-user':'');
      const label=document.createElement('p'); label.className='twin-message-label'; label.textContent=message.role==='user'?copy[language].me:'CORA';
      const bubble=document.createElement('p'); bubble.className='twin-bubble'; bubble.textContent=message.text||(message.status==='streaming'?statusCopy[language].pending:statusCopy[language].interrupted);
      wrapper.append(label,bubble);if(message.truncated||message.status==='interrupted'){const note=document.createElement('small');note.className='twin-reply-note';note.textContent=message.truncated?statusCopy[language].truncated:statusCopy[language].interrupted;wrapper.append(note);}log.append(wrapper);
    }
    log.scrollTop=log.scrollHeight;
  }
  function translate() {
    const c=copy[language]; dialog.lang=language==='zh'?'zh-CN':'en'; entryLabel.textContent=c.entry; entry.setAttribute('aria-label',c.entry); invitation.textContent=c.invitation;
    apply('.twin-clear',c.clear);apply('#twin-info-heading',infoCopy[language].title);apply('.twin-info-body',infoCopy[language].body);infoButton.setAttribute('aria-label',infoCopy[language].title);$('.twin-info-close').setAttribute('aria-label',infoCopy[language].close);
    $('.twin-close').setAttribute('aria-label',c.close); textarea.placeholder=c.placeholder; textarea.setAttribute('aria-label',c.input); send.setAttribute('aria-label',c.send);
    log.setAttribute('aria-label',language==='zh'?'对话记录':'Conversation');
    dialog.querySelectorAll('[data-twin-lang]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.twinLang===language)));
    const topics=$('.twin-topics'); topics.replaceChildren();
    c.labels.forEach((label,index)=>{const button=document.createElement('button'); button.type='button'; button.className='twin-topic'; button.textContent=label; button.addEventListener('click',()=>submit(c.prompts[index]));topics.append(button);});
    drawMessages();updateControls();
  }
  function setLanguage(value) {
    if(ime.composing()){pendingLanguage=value;return;}
    language=value==='en'?'en':'zh';
    if(window.CoraI18n) window.CoraI18n.select(language==='zh'?'zh-CN':'en');
    else root.lang=language==='zh'?'zh-CN':'en';
    translate();
  }
  dialog.querySelectorAll('[data-twin-lang]').forEach(button=>button.addEventListener('click',()=>setLanguage(button.dataset.twinLang)));
  document.addEventListener('cora:languagechange',event=>{const next=String(event.detail?.language||root.lang).startsWith('zh')?'zh':'en';if(ime.composing()){pendingLanguage=next;return;}language=next;translate();});
  const rootLanguageObserver=new MutationObserver(()=>{const next=root.lang.startsWith('zh')?'zh':'en';if(next!==language){if(ime.composing()){pendingLanguage=next;return;}language=next;translate();}});
  rootLanguageObserver.observe(root,{attributes:true,attributeFilter:['lang']});
  function updateControls(){
    const c=statusCopy[language];send.disabled=chatState.busy||ime.blocked()||!textarea.value.trim();
    $('.twin-stop').hidden=!chatState.busy;$('.twin-stop').textContent=c.stop;
    $('.twin-retry').hidden=!chatState.canRetry;$('.twin-retry').textContent=c.retry;
    dialog.querySelectorAll('.twin-topic').forEach(button=>button.disabled=chatState.busy||ime.blocked());
    log.setAttribute('aria-busy',String(chatState.busy));
    $('.twin-request-status').textContent=chatState.error?(c.errors[chatState.error]||c.errors.upstream_unavailable):chatState.busy?c.pending:connection==='missing'?c.missing:connection==='offline'?c.offline:connection==='checking'?c.checking:'';
    $('.twin-request-row').hidden=!$('.twin-request-status').textContent&&!chatState.busy&&!chatState.canRetry;
  }
  let drawFrame=0;
  const chat=window.CoraTwinClient.createConversation({onChange:state=>{
    chatState=state;messages=state.messages;updateControls();
    if(!drawFrame)drawFrame=requestAnimationFrame(()=>{drawFrame=0;drawMessages();});
  }});
  async function checkConnection(){try{const response=await fetch('/api/status',{cache:'no-store'});if(!response.ok)throw new Error();const status=await response.json();connection=status.configured?'ready':'missing';}catch{connection='offline';}updateControls();}
  function submit(raw){const text=String(raw).trim();if(!text||chatState.busy||ime.blocked())return;textarea.value='';chat.send(text,language);textarea.focus({preventScroll:true});}
  form.addEventListener('submit',event=>{event.preventDefault();submit(textarea.value);});
  textarea.addEventListener('input',updateControls);
  textarea.addEventListener('compositionstart',()=>{clearTimeout(compositionTimer);ime.start();updateControls();});
  textarea.addEventListener('compositionend',()=>{ime.end();compositionTimer=setTimeout(()=>{if(pendingLanguage!==null){const next=pendingLanguage;pendingLanguage=null;setLanguage(next);}updateControls();},85);});
  textarea.addEventListener('keydown',event=>{const action=ime.keydown(event);if(action==='composition'){if(event.key==='Enter'&&!ime.composing()&&!event.isComposing&&event.keyCode!==229)event.preventDefault();return;}if(action==='send'){event.preventDefault();submit(textarea.value);}});
  textarea.addEventListener('keyup',event=>{ime.keyup(event);updateControls();});
  $('.twin-stop').addEventListener('click',()=>{chat.stop();textarea.focus({preventScroll:true});});
  $('.twin-retry').addEventListener('click',()=>{chat.retry(language);textarea.focus({preventScroll:true});});
  $('.twin-clear').addEventListener('click',()=>{if(ime.blocked())return;chat.clear();textarea.value='';drawMessages();updateControls();$('.twin-live').textContent=copy[language].cleared;textarea.focus({preventScroll:true});});
  window.addEventListener('pagehide',()=>{chat.stop();clearTimeout(compositionTimer);ime.reset();});
  checkConnection();
  // Print-effects pullCorner geometry, adapted to a disposable snapshot overlay.
  // The real ending, its typography, and its return control are never transformed.
  const shell=$('.twin-shell');
  const stage=document.createElement('div');stage.className='twin-peel-stage';stage.hidden=true;stage.setAttribute('aria-hidden','true');
  stage.innerHTML=`<div class="twin-peel-sheet"></div><svg class="twin-peel-svg" aria-hidden="true"><defs><linearGradient id="twin-fold-paper" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#c3bba9"/><stop offset=".18" stop-color="#faf5e8"/><stop offset=".65" stop-color="#fffdf5"/><stop offset="1" stop-color="#ddd4c1"/></linearGradient></defs><polygon class="twin-peel-back" fill="url(#twin-fold-paper)"/><path class="twin-peel-seam"/></svg>`;
  dialog.append(stage);
  const sheet=stage.querySelector('.twin-peel-sheet'),flap=stage.querySelector('polygon'),seam=stage.querySelector('path'),foldSvg=stage.querySelector('svg');
  const gsap=window.gsap, motionContext=gsap?.context(()=>{},dialog), media=matchMedia('(prefers-reduced-motion: reduce)');
  const motion={progress:0},dimensions={w:innerWidth,h:innerHeight};
  let tween=null,phase='closed',intent='closed',base=0;
  const reduced=()=>media.matches||root.classList.contains('reduced')||!gsap;
  // V5 local curl: only the free edge bends; both crease endpoints stay attached.
  const curlFace=entry.querySelector('.twin-corner-face'),curlDepth=entry.querySelector('.twin-corner-depth-path'),curlHighlight=entry.querySelector('.twin-corner-highlight');
  const curlState={value:0};let curlTween=null,pointerOver=false;
  const hoverCapability=matchMedia('(hover: hover)');
  function cornerCurves(progress){
    const p=Math.max(0,Math.min(1,progress));
    return {
      face:`M0 0C${48-2*p} ${18-2*p} ${112-4*p} ${3-3*p} ${150-7*p} ${15-7*p}C${135-8*p} ${64-6*p} ${139-3*p} ${112+p} 160 140C98 106 42 66 0 0Z`,
      depth:`M0 3C${48-2*p} ${22-2*p} ${112-3*p} ${9-2*p} ${151-5*p} ${20-5*p}C${135-6*p} ${70-4*p} ${139-2*p} ${117+p} 160 140C98 109 42 69 0 3Z`,
      highlight:`M3 2C${51-2*p} ${20-2*p} ${112-4*p} ${5-3*p} ${148-7*p} ${16-7*p}`
    };
  }
  function renderCurl(){
    const curves=cornerCurves(curlState.value);
    curlFace.setAttribute('d',curves.face);curlDepth.setAttribute('d',curves.depth);curlHighlight.setAttribute('d',curves.highlight);
    curlDepth.style.opacity=String(.8+curlState.value*.18);
    entry.style.setProperty('--curl-ink-shift',(-.8*curlState.value)+'px');
    entry.style.setProperty('--curl-ink-turn',(-.35*curlState.value)+'deg');
  }
  function updateCurl(){
    const active=pointerOver||document.activeElement===entry,target=active?1:0;
    entry.dataset.curlActive=String(active);curlTween?.kill();
    if(reduced()){curlState.value=target;renderCurl();return;}
    motionContext.add(()=>{curlTween=gsap.to(curlState,{value:target,duration:.24,ease:'power2.out',overwrite:'auto',onUpdate:renderCurl,onComplete:()=>{curlTween=null;}});});
  }
  entry.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'&&hoverCapability.matches){pointerOver=true;updateCurl();}});
  entry.addEventListener('pointerleave',()=>{pointerOver=false;updateCurl();});
  entry.addEventListener('pointercancel',()=>{pointerOver=false;updateCurl();});
  entry.addEventListener('focus',updateCurl);entry.addEventListener('blur',updateCurl);
  media.addEventListener('change',updateCurl);
  new MutationObserver(updateCurl).observe(root,{attributes:true,attributeFilter:['class']});
  window.addEventListener('pagehide',()=>{curlTween?.kill();curlTween=null;pointerOver=false;curlState.value=0;entry.dataset.curlActive='false';renderCurl();});
  renderCurl();
  const setPhase=value=>{phase=value;dialog.dataset.phase=value;};
  setPhase('closed');
  function clipBelow(points,c){
    const result=[];
    points.forEach((a,i)=>{const b=points[(i+1)%points.length],insideA=a[0]+a[1]<=c,insideB=b[0]+b[1]<=c;if(insideA)result.push(a);if(insideA!==insideB){const t=(c-a[0]-a[1])/(b[0]+b[1]-a[0]-a[1]);result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}});
    return result;
  }
  function drawFold(){
    const {w,h}=dimensions,p=motion.progress,c=(w+h)*(1-p),rect=[[0,0],[w,0],[w,h],[0,h]],map=([x,y])=>[w-x,y];
    const kept=clipBelow(rect,c).map(map);
    const lifted=clipBelow(rect.map(([x,y])=>[-x,-y]),-c).map(([x,y])=>[-x,-y]);
    const folded=lifted.map(([x,y])=>[c-y,c-x]).map(map);
    sheet.style.clipPath=p>=1?'polygon(0 0)':`polygon(${kept.map(([x,y])=>`${x.toFixed(2)}px ${y.toFixed(2)}px`).join(',')})`;
    flap.setAttribute('points',folded.map(v=>v.join(',')).join(' '));
    const ends=kept.filter(([x,y])=>Math.abs((w-x)+y-c)<.1);
    seam.setAttribute('d',ends.length>=2?`M${ends[0].join(' ')}L${ends[ends.length-1].join(' ')}`:'');
  }
  function snapshotEnding(){
    const original=scene,box=original.getBoundingClientRect(),clone=original.cloneNode(true);
    const originals=[original,...original.querySelectorAll('*')],clones=[clone,...clone.querySelectorAll('*')];
    originals.forEach((element,i)=>{const style=getComputedStyle(element),target=clones[i];let css='';for(const key of style)css+=key+':'+style.getPropertyValue(key)+';';target.style.cssText=css;target.removeAttribute('id');target.removeAttribute('name');target.removeAttribute('href');target.removeAttribute('srcset');target.setAttribute('tabindex','-1');});
    clone.querySelector('.twin-entry')?.remove();
    Object.assign(clone.style,{position:'absolute',left:box.left+'px',top:box.top+'px',right:'auto',bottom:'auto',width:box.width+'px',height:box.height+'px',margin:'0',transform:'none',pointerEvents:'none'});
    clone.inert=true;clone.setAttribute('aria-hidden','true');sheet.replaceChildren(clone);
    dimensions.w=innerWidth;dimensions.h=innerHeight;foldSvg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
    const entryStyle=getComputedStyle(entry);base=(parseFloat(entryStyle.getPropertyValue('--corner-height'))+parseFloat(entryStyle.getPropertyValue('--corner-width')))/2/(innerWidth+innerHeight);
  }
  function settledOpen(){
    tween=null;motion.progress=1;stage.hidden=true;sheet.style.removeProperty('will-change');shell.inert=false;setPhase('open');window.CoraTwinIME.focusAfterOpen({dialog,input:textarea,activeElement:document.activeElement,composing:ime.composing()});
  }
  function settledClosed(){
    clearTimeout(compositionTimer);ime.reset();updateControls();
    tween=null;stage.hidden=true;sheet.replaceChildren();sheet.style.removeProperty('clip-path');shell.inert=false;setPhase('closed');dialog.close();root.classList.remove('twin-open');entry.setAttribute('aria-expanded','false');if(opener?.isConnected&&!opener.hidden)opener.focus({preventScroll:true});
  }
  function transition(to){
    tween?.kill();stage.hidden=false;shell.inert=to!=='open';
    const target=to==='open'?1:base;
    setPhase(to==='open'?'opening':'closing');
    if(reduced()){motion.progress=target;to==='open'?settledOpen():settledClosed();return;}
    const run=()=>{tween=gsap.to(motion,{progress:target,duration:Math.max(.18,(to==='open'?.82:.65)*Math.abs(target-motion.progress)/(1-base)),ease:'power2.inOut',overwrite:'auto',onUpdate:drawFold,onComplete:()=>{if(intent===to)(to==='open'?settledOpen:settledClosed)();}});};
    motionContext.add(run);
  }
  function open(){
    if(phase==='open'||phase==='opening')return;
    document.dispatchEvent(new Event('cora:twin-beforeopen'));
    intent='open';opener=entry;entry.setAttribute('aria-expanded','true');
    if(!dialog.open){snapshotEnding();motion.progress=base;drawFold();stage.hidden=false;shell.inert=true;root.classList.add('twin-open');dialog.showModal();dialog.focus({preventScroll:true});drawMessages();}
    transition('open');
  }
  function close(){hideInfo();chat.stop();if(phase==='closed'||phase==='closing')return;if(phase==='open'){snapshotEnding();motion.progress=1;drawFold();}intent='closed';transition('closed');}
  $('.twin-close').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(ime.composing())return;if(!info.hidden){hideInfo(true);return;}close();});
  dialog.addEventListener('close',()=>{chat.stop();if(phase!=='closed'){tween?.kill();intent='closed';settledClosed();}});
  entry.addEventListener('click',open);
  // Keep the actual ending's original accessibility gate; no early focus target.
  const contact=scene.querySelector('.ending-contact');
  let cornerFrame=0;
  function fitCorner(){
    cornerFrame=0;if(entry.hidden)return;
    const frame=scene.getBoundingClientRect(),scale=frame.height/scene.offsetHeight||1;
    let width=innerWidth<=480?132:innerWidth<=720?148:168;
    let height=innerWidth<=480?112:innerWidth<=720?124:144,safeColumn=width;
    // Fit the fuller fold into the unused left corner without moving any existing control.
    scene.querySelectorAll('.ending-contact a,.ending-contact-toggle,.ending-return').forEach(element=>{
      const box=element.getBoundingClientRect();if(!box.width||!box.height)return;
      if(box.left<frame.left+width*scale+10&&box.right>frame.left&&box.bottom>frame.bottom-height*scale){
        const freeWidth=(box.left-frame.left)/scale-12;
        if(freeWidth>=104){width=Math.min(width,freeWidth);height=Math.min(height,width*.88);}
        else height=Math.min(height,Math.max(30,(frame.bottom-box.bottom)/scale-10));
      }
    });
    scene.querySelectorAll('.ending-contact a,.ending-contact-toggle').forEach(element=>{const box=element.getBoundingClientRect();if(box.bottom>frame.bottom-44*scale)safeColumn=Math.min(safeColumn,Math.max(0,(box.left-frame.left)/scale-5));});
    safeColumn=Math.min(width,safeColumn);
    entry.style.setProperty('--corner-width',width+'px');
    entry.style.setProperty('--corner-height',Math.floor(height)+'px');
    entry.style.setProperty('--corner-safe-column',safeColumn+'px');
    entry.style.clipPath=height>=44?'none':'polygon(0 0,var(--corner-safe-column) 0,var(--corner-safe-column) calc(100% - var(--corner-height)),100% calc(100% - var(--corner-height)),100% 100%,0 100%)';
  }
  function scheduleCorner(){if(!cornerFrame)cornerFrame=requestAnimationFrame(fitCorner);}
  function gate(){entry.hidden=!!(contact?.inert||contact?.getAttribute('aria-hidden')==='true');scheduleCorner();}
  const cornerObserver=new ResizeObserver(scheduleCorner);
  [scene,scene.querySelector('.ending-signature'),contact].filter(Boolean).forEach(element=>cornerObserver.observe(element));
  document.addEventListener('cora:languagechange',scheduleCorner);
  const contactToggle=scene.querySelector('.ending-contact-toggle');
  if(contactToggle)new MutationObserver(scheduleCorner).observe(contactToggle,{attributes:true,attributeFilter:['aria-expanded']});
  window.addEventListener('resize',scheduleCorner,{passive:true});
  if(contact)new MutationObserver(gate).observe(contact,{attributes:true,attributeFilter:['inert','aria-hidden']});
  function settleInterruption(){if(phase==='opening'||phase==='closing'){tween?.kill();intent==='open'?settledOpen():settledClosed();}}
  media.addEventListener('change',settleInterruption);
  new MutationObserver(()=>{if(reduced())settleInterruption();}).observe(root,{attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',settleInterruption,{passive:true});
  window.addEventListener('pagehide',()=>{tween?.kill();if(dialog.open){intent='closed';settledClosed();}motionContext?.revert();});
  gate();translate();
  document.querySelector('[data-review-language]')?.addEventListener('click',()=>setLanguage(language==='zh'?'en':'zh'));
})();
