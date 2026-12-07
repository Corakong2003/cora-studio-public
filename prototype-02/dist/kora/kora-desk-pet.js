/* AP-050 isolated Kora: one state model, one visible-scene clock, no persistence. */
(function(host){'use strict';
 const FEED_MS=4200,MAX_ITEMS=6,NAP_IDLE_MS=60000,HEAD_MS=10000,zone=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 function beijing(now){const p=Object.fromEntries(zone.formatToParts(new Date(now)).map(p=>[p.type,p.value]));return {minute:+p.hour*60+ +p.minute,second:+p.second,label:p.hour+':'+p.minute};}
 function phaseAt(now){const m=beijing(now).minute;return m>=540&&m<1080?'work':m>=1080&&m<1320?'gaming':'sleep';}
 const COOKIE_FILES={star:'christmas/star-cookie.png',tree:'christmas/tree-cookie.png'};
 function snackKind(phase,theme){
  if(theme==='christmas')return phase==='gaming'?'tree':'star';
  return phase==='gaming'?'chip':'leaf';
 }
 function create(now){return {phase:phaseAt(now),theme:'daily',care:{feed:false,pet:false,clean:false},items:[],nextId:1,selected:null,can:'waiting',awakeVisibleMs:0,action:null,actionStart:0,actionUntil:0,happyUntil:0,happyShown:false,lamp:false,lampNoticeUntil:0,last:now,active:false,feedKind:snackKind(phaseAt(now),'christmas'),feedOrigin:null,idleMs:0,nap:false,napAt:0,napFrom:0,heldId:null};}
 // Both clocks count only visible scene time. Dragging suspends the head item's clock.
 function napMix(s,now){const u=Math.max(0,Math.min(1,(now-s.napAt)/360)),t=u*u*(3-2*u);return s.napFrom+((s.nap?1:0)-s.napFrom)*t;}
 function setNap(s,value,now){if(s.phase!=='work'||(value&&s.action))return false;s.napFrom=napMix(s,now);s.nap=value;s.napAt=now;s.idleMs=0;return true;}
 function touch(s){s.idleMs=0;}
 function hold(s,id,value){const item=s.items.find(i=>i.id===id);if(value&&item?.place==='head'){s.heldId=id;touch(s);return true;}if(!value&&s.heldId===id){s.heldId=null;if(item?.place==='head')item.remainingMs=HEAD_MS;return true;}return false;}
 function advance(s,now,active,override){const prior=s.phase,dt=Math.max(0,Math.min(1000,now-s.last));s.phase=override||phaseAt(now);s.last=now;const continuous=active&&s.active&&prior===s.phase;
 if(prior!==s.phase){s.items=s.theme==='christmas'?[]:s.items.filter(i=>i.place!=='head');s.nap=false;s.napFrom=0;s.napAt=now;s.idleMs=0;s.heldId=null;}
 if(s.phase==='sleep'||!active||prior!==s.phase){s.action=null;s.actionUntil=0;s.feedOrigin=null;s.selected=null;s.happyUntil=0;s.heldId=null;}
 if(s.happyUntil&&now>=s.happyUntil)s.happyUntil=0;
 if(continuous&&s.phase!=='sleep'){s.awakeVisibleMs+=dt;for(const item of s.items)if(item.place==='head'&&item.id!==s.heldId)item.remainingMs=Math.max(0,(item.remainingMs??HEAD_MS)-dt);s.items=s.items.filter(i=>i.place!=='head'||i.remainingMs>0);if(s.selected!==null&&!s.items.some(i=>i.id===s.selected))s.selected=null;}
 if(s.action&&now>=s.actionUntil){const completed=s.action;s.action=null;s.actionUntil=0;s.care[completed]=true;if(completed==='clean')s.can='removed';if(completed==='feed'){s.happyUntil=now+2000;s.happyShown=true;}else if(Object.values(s.care).every(Boolean)&&!s.happyShown){s.happyShown=true;s.happyUntil=now+2000;}}
 if(continuous&&s.phase==='work'&&!s.action&&!s.happyUntil&&!s.nap&&s.heldId===null){s.idleMs+=dt;if(s.idleMs>=NAP_IDLE_MS)setNap(s,true,now);}else if(s.action||s.happyUntil||s.heldId!==null)s.idleMs=0;
 s.active=active;if(active&&s.phase!=='sleep'&&!s.action&&s.can==='waiting'&&s.awakeVisibleMs>=15000)s.can='present';return s;}
 function act(s,kind,now,active){if(!['feed','pet','clean'].includes(kind)||!active||s.phase==='sleep'||s.nap||s.action||(kind==='clean'&&s.can!=='present'))return false;touch(s);s.happyUntil=0;s.action=kind;s.actionStart=now;s.actionUntil=now+({feed:FEED_MS,pet:1900,clean:900}[kind]);return true;}
 function drop(s,from,where,p,now,active){if(!active||s.phase==='sleep'||s.nap||s.action)return 'busy';touch(s);const item=typeof from==='number'?s.items.find(i=>i.id===from):null;if(typeof from==='number'&&!item)return 'missing';if(item?.place==='floor')return 'floor-not-food';const kind=item?.kind||snackKind(s.phase,s.theme);
 if(where==='mouth'){if(!act(s,'feed',now,active))return 'busy';s.feedKind=kind;s.feedOrigin=p;if(item)s.items=s.items.filter(i=>i.id!==item.id);s.selected=null;return 'feed';}
 if(!['head','floor'].includes(where))return 'return';if(where==='head'&&s.items.some(i=>i.place==='head'&&i.id!==item?.id))return 'head-full';if(!item&&s.items.length>=MAX_ITEMS)return 'full';const next=item||{id:s.nextId++,kind};next.place=where;next.remainingMs=where==='head'?HEAD_MS:null;s.heldId=null;next.x=Math.max(0,Math.min(768,p[0]));next.y=where==='floor'?Math.max(0,Math.min(512,p[1])):p[1];if(!item)s.items.push(next);s.selected=null;return where;}
 function cleanItem(s,id){const item=s.items.find(i=>i.id===id);if(!item||item.place!=='floor')return false;s.items=s.items.filter(i=>i.id!==id);s.care.clean=true;return true;}
 // Food footprint overlap, with nose/hat exclusion. Pointer position is not the food centre.
 function inPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
 function foodTarget(p,g,footprint=[18,16]){const m=g.mouth,[extraX,extraY,above]=g.mouthReach||[17,9,16];if(p[1]>=m[1]-above&&((p[0]-m[0])/(m[2]+extraX))**2+((p[1]-m[1])/(m[3]+extraY))**2<=1)return 'mouth';if(p[1]<g.mouth[1]-45&&((p[0]-g.hat[0])/(g.hat[2]+footprint[0]))**2+((p[1]-g.hat[1])/(g.hat[3]+footprint[1]))**2<=1)return 'head';if(p[0]<0||p[0]>768||p[1]<0||p[1]>524)return 'return';// Furniture centres are a hard veto. Food overlap only softens exposed floor edges.
 if(g.floorObstacles.some(poly=>inPolygon(p,poly)))return 'return';
 if(inPolygon(p,g.floorContour))return 'floor';
 const rx=Math.max(1,footprint[0]),ry=Math.max(1,footprint[1]);let ground=0,blocked=0;
 for(const [dx,dy] of [[0,0],[-.55,0],[.55,0],[0,-.55],[0,.55],[-.4,-.4],[.4,-.4],[-.4,.4],[.4,.4]]){const q=[p[0]+dx*rx,p[1]+dy*ry];if(g.floorObstacles.some(poly=>inPolygon(q,poly)))blocked++;else if(inPolygon(q,g.floorContour))ground++;}
 if(ground>=3&&blocked===0)return 'floor';return 'return';}
 function dwellStep(d,where,now,allowed=true){if(d.fired)return false;if(!allowed||where!=='mouth'){d.mouthSince=null;return false;}if(d.mouthSince==null)d.mouthSince=now;if(now-d.mouthSince<200)return false;d.fired=true;return true;}
 function floorDwellStep(d,where,p,now,allowed=true){if(d.fired)return false;if(!allowed||where!=='floor'){d.floorSince=null;d.floorAnchor=null;return false;}if(d.floorSince==null||!d.floorAnchor||Math.hypot(p[0]-d.floorAnchor[0],p[1]-d.floorAnchor[1])>6){d.floorSince=now;d.floorAnchor=p.slice();return false;}if(now-d.floorSince<180)return false;d.fired=true;return true;}
 // Speech uses visible scene time, independently of food and idle animation state.
 function speechClock(){return {key:'',remaining:0,last:0,visible:false};}
 function startSpeech(clock,key,now,duration=5000){clock.key=key;clock.remaining=duration;clock.last=now;clock.visible=false;}
 function tickSpeech(clock,now,visible){if(clock.visible)clock.remaining=Math.max(0,clock.remaining-Math.max(0,now-clock.last));clock.last=now;clock.visible=visible;if(clock.remaining===0)clock.key='';return visible&&clock.remaining>0?clock.key:'';}
 // Keep a button's text node stable between pointerdown and click.
 function stableText(node,value){if(node.textContent!==value)node.textContent=value;}
 function stableDisabled(node,value){if(node.disabled!==value)node.disabled=value;}
 function stableAttribute(node,name,value){if(node.getAttribute(name)!==value)node.setAttribute(name,value);}
 function renderControl(node,text,pressed,disabled){stableText(node,text);if(pressed!==undefined)stableAttribute(node,'aria-pressed',pressed);if(disabled!==undefined)stableDisabled(node,disabled);}
 const api={renderControl,speechClock,startSpeech,tickSpeech,foodTarget,dwellStep,floorDwellStep,FEED_MS,MAX_ITEMS,NAP_IDLE_MS,HEAD_MS,beijing,phaseAt,create,advance,act,drop,cleanItem,setNap,napMix,touch,hold};if(typeof module==='object'&&module.exports){module.exports=api;return;}
 const el=document.querySelector('[data-kora-pet]');if(!el)return;const root=document.documentElement,scene=el.querySelector('.kp-scene'),stage=el.querySelector('.kp-stage'),canvas=el.querySelector('canvas'),leaf=el.querySelector('.kp-leaf'),head=el.querySelector('.kp-head'),can=el.querySelector('.kp-can'),food=el.querySelector('.kp-food'),target=el.querySelector('.kp-target'),snackSource=el.querySelector('.kp-snack-source'),clock=el.querySelector('.kp-clock'),status=el.querySelector('.kp-status'),caption=el.querySelector('.kp-caption'),M=host.KoraMotion,renderer=M.create(canvas),cache=new Map(),motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
 const isReview=document.body.hasAttribute('data-kora-review');let override=null,s=create(Date.now()),seen=false,disposed=false,raf=0,timer=0,lastFrame=0,lastModel=0,loaded='',loading='',interactiveLoaded='',token=0,drag=null,hover=0,petIntent=null,notice='',noticeUntil=0,suppressClick=0,frames=0,cost=0,tracking=[0,0],petSide=1,inputMode='pointer',dwellTimer=0,retiredPointer=null,instruction='',instructionUntil=0,speechKey='',speechText='',speechTween=null;const speechTimer=speechClock();const events=[],nodes=new Map(),trailingNodes=new Set();
 const svgLeaf=leaf.querySelector('.kp-eucalyptus-icon').outerHTML,svgChip=leaf.querySelector('.kp-chip-icon').outerHTML;
 const ui=document.createElement('div');ui.className='kp-collection';ui.innerHTML='<span class="kp-collection-title"></span><div class="kp-editions"><button type="button" data-edition="daily"></button><button type="button" data-edition="halloween"></button><button type="button" data-edition="christmas"></button></div><button type="button" class="kp-reset"></button>';el.append(ui);
 const toolbar=document.createElement('div');toolbar.className='kp-toolbar';toolbar.innerHTML='<div class="kp-play-actions"><button type="button" data-care="feed"></button><button type="button" data-care="head"></button><button type="button" data-care="floor"></button><button type="button" data-care="clean"></button></div><p class="kp-hint" aria-live="polite"></p>';el.append(toolbar);
 const speechSlot=document.createElement('div');speechSlot.className='kp-speech-slot';caption.className='kp-caption kp-speech';caption.innerHTML='<span class="kp-speaker" aria-hidden="true">Kora</span><span class="kp-speech-text"></span>';caption.setAttribute('aria-live','polite');speechSlot.append(caption);scene.append(speechSlot);const speechContent=caption.querySelector('.kp-speech-text');const speechContext=host.gsap?.context(()=>{},el);
 const lamp=document.createElement('button');lamp.type='button';lamp.className='kp-object kp-lamp';lamp.innerHTML='<span class="kp-lamp-glow" aria-hidden="true"></span><span class="kp-lamp-label"></span>';scene.append(lamp);
 // Local, native navigation: no request to the tree site until activation.
 const treeLink=document.createElement('a');treeLink.className='kp-tree-pendant';treeLink.href='./tree/index.html';treeLink.hidden=true;
 treeLink.innerHTML=`<svg viewBox="0 0 180 230" aria-hidden="true" focusable="false"><defs><linearGradient id="kp-walnut" x1="0" y1="0" x2="1" y2=".25"><stop stop-color="#3b2117"/><stop offset=".24" stop-color="#76503a"/><stop offset=".49" stop-color="#4a2c20"/><stop offset=".77" stop-color="#68412b"/><stop offset="1" stop-color="#2d1a13"/></linearGradient><linearGradient id="kp-frame-top" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a1764b"/><stop offset=".24" stop-color="#70472e"/><stop offset=".7" stop-color="#3d251b"/><stop offset="1" stop-color="#966a3f"/></linearGradient><linearGradient id="kp-mat" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#faf2dc"/><stop offset="1" stop-color="#d9ccb0"/></linearGradient><linearGradient id="kp-brass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b09152"/><stop offset=".4" stop-color="#d6bc7c"/><stop offset="1" stop-color="#967039"/></linearGradient></defs>
<path d="m14 14 150 0 5 196-7 6H14Z" fill="#2b1a14"/>
<path d="M14 14H164V210H14Z" fill="url(#kp-walnut)" stroke="#28170f" stroke-width="1.2"/>
<path d="M14 14H164L153 26H25Z" fill="url(#kp-frame-top)"/>
<path d="M14 210H164L153 198H25Z" fill="url(#kp-frame-top)"/>
<path d="M17 18V207M20 21V204M159 19l1 187M156 23v179" fill="none" stroke="#b28758" stroke-width=".5" opacity=".28"/>
<path d="M24 25H154V199H24Z" fill="#211b14" stroke="#b49a61" stroke-width=".9"/>
<path d="M27 28H151V196H27Z" fill="url(#kp-mat)"/>
<path d="M35 37H143V166H35Z" fill="#f7efd9" stroke="#c2b499" stroke-width="1"/>
<path d="M36 38H142V165" fill="none" stroke="#fff9e9" stroke-width="1"/>
<g transform="translate(28 39) scale(.77)"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="m78 41-19 23 28-1-8-18M69 62 49 85 99 82 86 63M61 81 39 103 110 102 95 83" stroke="#3f7250" stroke-width="4.1"/>
<path d="m76 48-11 12 17-2m-13 9-12 13 32-2m-25 9-16 12 48-3" stroke="#83a064" stroke-width="2.5" opacity=".85"/>
<path d="m71 54 5-4m-12 22 13-3m-7 6 17-2m-32 21 23-4m-18 8 31-4" stroke="#597d47" stroke-width="1.6" opacity=".7"/>
<path d="m75 103 1 10m4-11-1 12" stroke="#a67d4c" stroke-width="3"/>
<path d="m78 26 3 8 9 1-7 5 2 8-8-5-7 5 1-9-6-5 10 1Z" fill="#eac75f" stroke="#d8ad37" stroke-width="1.7"/>
<path d="m75 29 6 12m-11-5 15 2m-11 7 8-10m-5-11 .5 4m11 14 3 1" stroke="#efd270" stroke-width="2"/>
<path d="m30 102 23 2-1 19-24-2Z" fill="#bd6751" stroke="#a45843" stroke-width="1.4"/>
<path d="m39 104-1 17m-8-11 21 2m-11-11c-10-10-13 2 0 1 11-11 14 2 0 0" stroke="#e8c36c" stroke-width="2"/>
<path d="m105 106 18-2 2 15-19 2Z" fill="#779db0" stroke="#638697" stroke-width="1.3"/>
<path d="m114 105 2 14m-9-6 16-2m-10-7c-8-8-8 2 1 0 5-9 11-3 1 0" stroke="#eee0b6" stroke-width="1.7"/>
<g transform="translate(40 2)"><path d="m53 118-2 12m3-5 7-7m-8 7 7 6m7-8c-7-2-8 8-3 8 6 0 7-9 3-8Zm7 1-2 8m1-5c3-7 6-4 6-3m6-1c-7-1-9 8-4 8 3 0 5-4 5-7l-1 8 3-1" stroke="#536a62" stroke-width="1.5"/>
<path d="m51 135 21 1 13-1" stroke="#9c9c7d" stroke-width=".7" opacity=".6"/></g>
</g>
</g>
<rect x="65" y="180" width="49" height="12" rx="1" fill="url(#kp-brass)" stroke="#84663d" stroke-width=".7"/>
<g fill="none" stroke="#604e31" stroke-linecap="round" stroke-linejoin="round"><path d="m80 182-3 4h2l-3 3h9l-3-3h2Zm1 7v2m15-2 7-6m-6 0h6v6" stroke-width=".85"/><circle cx="68" cy="186" r=".6"/><circle cx="111" cy="186" r=".6"/></g></svg>`;
 scene.append(treeLink);
 // Keep the room instance mounted; the actual tree is loaded only on first entry.
 let treeOpen=false,treePausedAt=0,treeReturnScroll=[0,0],treeReturnFocus=null,treeWasInert=false,treeOverflow='';
 const treeDialog=document.createElement('dialog');treeDialog.className='kp-tree-view';treeDialog.setAttribute('aria-label','Cora’s Christmas tree');
 treeDialog.innerHTML='<div class="kp-tree-viewbar"><button type="button" class="kp-tree-return"></button><span>Cora’s Christmas tree</span></div><div class="kp-tree-content"></div>';
 document.body.append(treeDialog);const treeReturn=treeDialog.querySelector('.kp-tree-return');let treeFrame=null;
 function syncTreeLanguage(){treeReturn.textContent=root.lang.startsWith('zh')?'← 返回 Kora 的房间':'← Back to Kora’s room';treeReturn.setAttribute('aria-label',treeReturn.textContent);}
 function showTree(push=true){
  if(treeOpen)return;treeReturnScroll=[host.scrollX,host.scrollY];treeReturnFocus=treeLink;treePausedAt=Date.now();treeWasInert=el.inert;treeOpen=true;el.inert=true;treeOverflow=document.body.style.overflow;document.body.style.overflow='hidden';cancelAnimationFrame(raf);clearTimeout(timer);raf=0;speechTween?.pause();syncTreeLanguage();
  if(push)history.pushState({...history.state,koraTreeView:true},'',location.pathname+location.search+'#kora-christmas-tree');
  treeDialog.showModal();
  treeFrame=document.createElement('iframe');treeFrame.title='Cora’s Christmas tree';treeFrame.className='kp-tree-iframe';treeFrame.src='./tree/index.html';
  treeFrame.addEventListener('load',()=>{try{const w=treeFrame.contentWindow;w.history.pushState=w.history.replaceState.bind(w.history);}catch{}});
  treeDialog.querySelector('.kp-tree-content').append(treeFrame);treeReturn.focus({preventScroll:true});
 }
 function hideTree(){
  if(!treeOpen)return;const elapsed=Date.now()-treePausedAt;
  for(const key of ['actionStart','actionUntil','happyUntil','napAt','lampNoticeUntil'])if(s[key])s[key]+=elapsed;
  if(noticeUntil)noticeUntil+=elapsed;if(instructionUntil)instructionUntil+=elapsed;s.last=Date.now();speechTimer.last=Date.now();
  treeFrame?.remove();treeFrame=null;treeDialog.close();treeOpen=false;el.inert=treeWasInert;document.body.style.overflow=treeOverflow;speechTween?.resume();wake();host.scrollTo(...treeReturnScroll);(treeReturnFocus?.isConnected?treeReturnFocus:treeLink).focus({preventScroll:true});
 }
 function returnFromTree(){if(!treeOpen)return;hideTree();if(history.state?.koraTreeView)history.back();}
 treeLink.addEventListener('click',event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();showTree();});
 treeReturn.addEventListener('click',returnFromTree);treeDialog.addEventListener('cancel',event=>{event.preventDefault();returnFromTree();});
 host.addEventListener('popstate',()=>{if(history.state?.koraTreeView)showTree(false);else hideTree();});



 const retry=document.createElement('button');retry.type='button';retry.className='kp-retry';retry.hidden=true;retry.addEventListener('click',()=>{loading='';wake();});el.append(retry);
 const selectedMark=document.createElement('span');selectedMark.className='kp-selection';selectedMark.hidden=true;scene.append(selectedMark);
 const words={en:{trick:'Trick or treat!',nap:'A little desk nap. Tap Kora to wake up.',wakeLabel:'Wake Kora',napping:'DESK NAP',collection:'LITTLE SEASONS',daily:'Everyday',halloween:'Halloween · 2026',reset:'Reset',feed:'A little snack',head:'On the hat',headDaily:'On the head',floor:'Drop it',clean:'Tidy the floor',hint:'Drag a snack to the mouth, head, or floor. Or use the buttons.',headHint:'Hey, snacks don’t belong up there!',floorHint:'Oops, on the floor. Tap it to tidy up.',chipFloor:'Oops… my chip hit the floor.',leafFloor:'My leaf! How did it get down there?',woke:'Huh? I wasn’t sleeping. Promise.',full:'A little crowded! Tidy a few snacks first.',headFull:'Only one tiny snack fits up there.',busy:'One thing at a time. Let Kora finish.',sleep:'Shh… see you at 09:00.',pet:'Mmm… one more little pat won’t hurt.',eating:'A snack break. Hands off the keyboard.',gameEating:'',good:'Hehe. That hit the spot.',cleaned:'Thank you! Much better now.',selected:'Snack picked up. Choose the mouth, head, or floor.',lamp:'Light the pumpkin',lampOff:'Turn off the pumpkin',work:'WORKING',gaming:'OFF THE CLOCK',sleeping:'SLEEPING',beijing:'BEIJING',loading:'Kora is getting ready…',failed:'The scene could not load. Try again.',retry:'Reload scene',pick:'Pick up the snack',petLabel:'Pet Kora',canLabel:'Clear the empty can',floorLabel:'Clean this dropped snack',headLabel:'Pick up the snack on Kora’s head',status:'A LITTLE COMPANY'},zh:{trick:'Trick or treat!',nap:'趴桌眯一会儿，点点 Kora 就醒啦。',wakeLabel:'叫醒 Kora',napping:'打盹中',collection:'节日收藏',daily:'日常',halloween:'万圣节 · 2026',reset:'重置',feed:'喂一小口',head:'放到帽子上',headDaily:'放到头顶',floor:'放到地上',clean:'清理地面',hint:'把零食拖到嘴边、头顶或地上，也可以点按钮。',headHint:'好吃的不是放在这里的呀！',floorHint:'啊哦，掉地上啦。点一下就能清理。',chipFloor:'啊哦，薯片掉地上啦……',leafFloor:'我的叶子！怎么跑地上去啦？',woke:'嗯？我刚刚可没睡着。',full:'有点挤啦，先收拾几块零食吧。',headFull:'头顶一次只能放一口哦。',busy:'一件一件来，等 Kora 忙完这一口。',sleep:'嘘……09:00 再见。',pet:'嗯……再摸一下也不是不行。',eating:'暂停敲键盘，认真吃一口。',gameEating:'',good:'嘿嘿，这口不错。',cleaned:'谢谢你呀，舒服多了～',selected:'拿好零食啦，选嘴边、头顶或地面吧。',lamp:'点亮南瓜灯',lampOff:'熄灭南瓜灯',work:'上班中',gaming:'下班啦',sleeping:'睡着啦',beijing:'北京时间',loading:'Kora 正在准备……',failed:'场景没有加载成功，请重试。',retry:'重新加载',pick:'拿起零食',petLabel:'摸摸 Kora',canLabel:'收拾空罐',floorLabel:'清理这块掉落的零食',headLabel:'拿起 Kora 头顶的零食',status:'陪你一小会儿'}};
 const festiveWords={
  en:{christmas:'Christmas · 2026',cookieFloor:'Oops, I dropped my cookie.',starLamp:'Light the star lamp',starLampOff:'Turn off the star lamp',starLit:'That’s a little warmer.',cookieGameEating:'One cookie, then one more round.'},
  zh:{christmas:'圣诞节·2026',cookieFloor:'啊哦，我的饼干掉地上啦。',starLamp:'点亮星星灯',starLampOff:'熄灭星星灯',starLit:'暖和一点了。',cookieGameEating:'吃块饼干，再打一局。'}
 };
 Object.assign(words.en,festiveWords.en);
 Object.assign(words.zh,festiveWords.zh);
 const tr=k=>(words[root.lang.startsWith('zh')?'zh':'en'][k]||k),reduced=()=>motionQuery.matches||root.classList.contains('reduced')||root.classList.contains('kp-reduce');
 const active=()=>!treeOpen&&!disposed&&!document.hidden&&seen&&!el.closest('[inert]')&&el.getAttribute('aria-hidden')!=='true';const key=()=>s.theme+':'+s.phase;const available=()=>active()&&loaded===key()&&s.phase!=='sleep'&&!s.nap&&!s.action&&(s.theme!=='christmas'||interactiveLoaded===key());
 // Mount the prewarmed room only as the visitor approaches the pool.
 const cloudHost=el.querySelector('.kp-cloud');
 const cloudBase=new URL('./cloud/',document.currentScript.src);
 const cloudView=cloudHost.attachShadow({mode:'open'});
 const cloudStatus=document.createElement('div');
 cloudStatus.className='kp-cloud-status';
 cloudStatus.setAttribute('role','status');
 el.append(cloudStatus);
 let cloud=null,cloudImport=null,cloudState=null,cloudAttempt=0,cloudError=false,cloudSlow=false,cloudTimer=0;
 function currentCloudScene(){return ({work:'day',gaming:'evening',sleep:'night'})[phaseAt(Date.now())];}
 function cloudChanged(state){
  cloudState=state;
  if(s.theme!=='daily')return;
  if(state.phase)el.dataset.phase=({day:'work',evening:'gaming',night:'sleep'})[state.phase];
  el.dataset.nap=String(state.pose==='nap');
  el.dataset.action=state.pose==='idle'?'':state.pose||'';
  cloudFeedback();
 }
 function cloudFeedback(){
  const failed=cloudError||!!cloudState?.failed;
  const initial=!cloudState?.phase;
  el.dataset.asset=failed?'failed':initial?'loading':'ready';
  el.dataset.interactions=el.dataset.asset;
  cloudStatus.hidden=!initial;
  cloudHost.inert=initial;
  // Both editions share the real clock and controls, including their responsive styles.
  const statusKey=el.dataset.nap==='true'?'napping':el.dataset.phase==='sleep'?'sleeping':el.dataset.phase;
  stableText(clock,initial?'':tr('beijing')+' '+beijing(Date.now()).label+' / '+tr(statusKey));
  toolbar.querySelectorAll('[data-care]').forEach(b=>{
   const k=b.dataset.care;
   renderControl(b,tr(k==='head'?'headDaily':k),undefined,initial||!(k==='clean'?cloudState.canClean:cloudState.canPlace));
  });
  stableText(toolbar.querySelector('.kp-hint'),initial?'':cloudState.hint);
  if(!initial||failed){
   clearTimeout(cloudTimer);cloudTimer=0;cloudSlow=false;
  }
  if(!initial)return;
  // A slow, valid response still wins unless the visitor explicitly retries.
  if(!failed&&!cloudTimer&&el.dataset.paused==='false'){
   cloudTimer=setTimeout(()=>{cloudSlow=true;if(!disposed&&s.theme==='daily')cloudFeedback();},14000);
  }
  if(failed||cloudSlow){
   const again=document.createElement('button');
   again.textContent=(failed?tr('failed'):tr('loading'))+' · '+tr('retry');
   again.onclick=()=>{
    clearTimeout(cloudTimer);cloudTimer=0;cloudSlow=false;
    if(cloud){cloud.retry();return;}
    cloudImport=null;cloudError=false;prepareCloud();cloudFeedback();
   };
   cloudStatus.replaceChildren(again);
  }else stableText(cloudStatus,tr('loading'));
 }
 function prepareCloud(){
  if(disposed||cloud||cloudImport||cloudError)return;
  host.removeEventListener('scroll',approachCloud);
  const attempt=++cloudAttempt,version='?v=5'+(attempt>1?'&retry='+attempt:'');
  const file=name=>new URL(name+version,cloudBase).href;
  const phase=currentCloudScene();
  const warm=attempt===1?host.CoraCloudWarm:null;
  delete host.CoraCloudWarm;
  const current=warm?.phase===phase?warm:null;
  const first=current?.scene||new Image();
  if(!current){
   first.fetchPriority='high';
   first.src=new URL('assets/'+phase+'.webp',cloudBase).href;
  }
  const code=warm?.code||Promise.all([
   import(file('house.js')),import(file('motion.js')),
   fetch(file('style.css')).then(r=>{if(!r.ok)throw Error('Cloud style');return r.text();})
  ]);
  cloudImport=code.then(([house,motion,css])=>{
    if(disposed||attempt!==cloudAttempt)return;
    const style=document.createElement('style');
    style.textContent=css;
    cloudView.replaceChildren(style);
    cloud=house.mountCloud(cloudHost,cloudChanged,motion.roomMotion,phase,first,current?.food,currentCloudScene);
    syncCloud();
   }).catch(()=>{
    if(disposed||attempt!==cloudAttempt)return;
    cloudImport=null;
    if(attempt===1){prepareCloud();return;}
    cloudError=true;
    if(s.theme==='daily')cloudFeedback();
   });
 }
 function approachCloud(){if(host.scrollY>=host.innerHeight*4.8)prepareCloud();}
 host.addEventListener('scroll',approachCloud,{passive:true});
 approachCloud();
 function syncCloud(){
  const daily=s.theme==='daily';
  if(!daily&&cloudHost.hidden)return;
  // WebKit can deliver the first intersection callback after the panel is already visible.
  const box=daily&&!seen?el.getBoundingClientRect():null;
  const visible=daily&&!disposed&&!document.hidden&&!el.closest('[inert]')&&el.getAttribute('aria-hidden')!=='true'
   &&(seen||!!(box.width&&box.height&&box.bottom>0&&box.top<host.innerHeight));
  const lang=root.lang.startsWith('zh')?'zh':'en';
  if(el.dataset.theme!==s.theme)el.dataset.theme=s.theme;
  if(cloudHost.hidden===daily)cloudHost.hidden=!daily;
  if(cloud)cloud.sync(visible,lang,reduced());
  if(!daily)return;
  el.dataset.paused=String(!visible);
  el.dataset.reduced=String(reduced());
  if(cloudState)cloudChanged(cloudState);else cloudFeedback();
  stableText(ui.querySelector('.kp-collection-title'),tr('collection'));
  stableText(ui.querySelector('.kp-reset'),tr('reset'));
  ui.querySelectorAll('[data-edition]').forEach(b=>renderControl(b,tr(b.dataset.edition),String(b.dataset.edition===s.theme)));
  if(visible)prepareCloud();
 }
 function log(event){events.push({event,phase:s.phase,theme:s.theme,at:Date.now()});if(events.length>40)events.shift();}
 function say(k,duration=5000){if(k==='selected'){instruction=k;instructionUntil=Date.now()+4500;return;}speechKey=k;startSpeech(speechTimer,k,performance.now(),duration);}
 function clearSpeech(){speechKey='';startSpeech(speechTimer,'',performance.now(),0);}
 function displaySpeech(now){const spoken=tickSpeech(speechTimer,performance.now(),active()&&loaded===key()),text=spoken?tr(spoken):'';const changed=text!==speechText;speechText=text;if(changed)speechContent.textContent=text;caption.dataset.empty=String(!text);if(changed||reduced()||!active()){speechTween?.kill();speechTween=null;caption.style.removeProperty('transform');caption.style.removeProperty('opacity');caption.style.removeProperty('will-change');caption.dataset.motionPhase='settled';if(text&&changed&&!reduced()&&active()&&speechContext){caption.dataset.motionPhase='intro';speechContext.add(()=>{speechTween=host.gsap.fromTo(caption,{y:5,scale:.97,opacity:1},{y:0,scale:1,opacity:1,duration:.21,ease:'back.out(1.3)',overwrite:'auto',onComplete(){caption.dataset.motionPhase='settled';caption.style.removeProperty('transform');caption.style.removeProperty('opacity');caption.style.removeProperty('will-change');}});});}}}

 function pos(node,x,y){node.style.left=x/768*100+'%';node.style.top=y/512*100+'%';}
 function geom(){return M.geometry(s.phase,s.theme);}
 function setCookieIcon(node,kind){
  const file=COOKIE_FILES[kind];
  let icon=node.querySelector('.kp-cookie-icon');
  if(!file){
   if(icon)icon.hidden=true;
   return;
  }
  if(!icon){
   icon=document.createElement('img');
   icon.className='kp-cookie-icon';
   icon.alt='';
   icon.draggable=false;
   icon.decoding='async';
   node.prepend(icon);
  }
  if(icon.dataset.kind!==kind){
   icon.dataset.kind=kind;
   icon.src='./kora/assets/'+file;
  }
  icon.hidden=false;
 }
 // Primary scene first; interaction images never hold the first visible frame hostage.
 function asset(file,priority='low'){
  const cached=cache.get(file);
  if(cached){
   if(priority==='high')cached.image.fetchPriority='high';
   return cached.ready;
  }
  const img=new Image();
  img.decoding='async';
  img.fetchPriority=priority;
  const original='./kora/assets/'+file;
  const preferred=Object.values(COOKIE_FILES).includes(file)?original:original.replace(/\.png$/,'.webp');
  let usingOriginal=preferred===original;
  const ready=new Promise(resolve=>{
   img.onload=()=>resolve(img);
   img.onerror=()=>{
    if(!usingOriginal){
     usingOriginal=true;
     img.src='./kora/assets/'+file;
     return;
    }
    cache.delete(file);
    resolve(null);
   };
  });
  cache.set(file,{image:img,ready});
  img.src=preferred;
  return ready;
 }
 function sceneAssets(theme,phase){
  if(theme==='christmas'){
   const path='christmas/v9/'+phase;
   if(phase==='sleep')return {idle:path+'.png'};
   const expression=phase==='work'?'christmas/v18/work':'christmas/v12/gaming';
   return {idle:(phase==='work'?expression:path)+'.png',eating:expression+'-feed.png',happy:expression+'-happy.png',
    nap:phase==='work'?path+'-nap.png':null,cookie:COOKIE_FILES[snackKind(phase,theme)],
    blink:expression+'-blink.png',happyBlink:phase==='work'?expression+'-happy-blink.png':null,held:path+'-held.png'};
  }
  const seasonal=theme==='halloween';const idle=seasonal?(phase==='work'?'halloween/scene-atlas-v1.png':'halloween/environment-atlas-v1.png'):(phase==='work'?'time-states-v2.png':'environment-v3.png');return {idle,eating:phase==='sleep'?null:seasonal?(phase==='work'?'halloween/scene-feed-open-v3.png':idle):phase==='work'?'halloween/daily-feed-atlas-v1.png':'halloween/daily-sofa-feed-atlas-v1.png',happy:seasonal&&phase==='work'?'halloween/scene-happy-v3.png':null};}
 function prewarm(theme=s.theme){
  if(theme==='daily')return;
  Object.values(sceneAssets(theme,s.phase)).filter(Boolean).forEach(file=>asset(file));
 }
 function load(){
  const desired=key();
  if(loading===desired)return;
  loading=desired;loaded='';interactiveLoaded='';
  el.dataset.asset='loading';el.dataset.interactions='loading';
  const mine=++token,theme=s.theme,phase=s.phase,seasonal=theme==='halloween';
  const {idle,...actions}=sceneAssets(theme,phase);
  const current=()=>!disposed&&token===mine;
  const present=(img,images={})=>renderer.setScene(img,phase,{
   theme,geometry:M.geometry(phase,theme),cell:phase==='sleep'?[1,0]:[0,0],
   feedImg:images.eating,happyImg:images.happy,napImg:images.nap,
   cookieImg:images.cookie,blinkImg:images.blink,happyBlinkImg:images.happyBlink,heldImg:images.held,feedCell:[1,1],
   feedOffset:!seasonal&&phase==='gaming'?[20,0]:!seasonal&&phase==='work'?[8,0]:[0,0]
  });
  asset(idle,'high').then(img=>{
   if(!current())return;
   if(!img){el.dataset.asset='failed';update();schedule();return;}
   present(img);loaded=desired;el.dataset.asset='ready';s.last=Date.now();update();schedule();
   requestAnimationFrame(async ()=>{
    if(!current())return;
    const entries=await Promise.all(Object.entries(actions).filter(([,file])=>file)
     .map(async ([role,file])=>[role,await asset(file)]));
    if(!current())return;
    if(entries.every(([,image])=>image)){
     if(entries.length)present(img,Object.fromEntries(entries));
     interactiveLoaded=desired;el.dataset.interactions='ready';
    }else el.dataset.interactions='failed';
    update();schedule();
   });
  });
 }
 ui.querySelectorAll('[data-edition]').forEach(button=>{button.addEventListener('pointerenter',()=>prewarm(button.dataset.edition),{passive:true});button.addEventListener('focus',()=>prewarm(button.dataset.edition));});
 function clearHover(){clearTimeout(hover);hover=0;petIntent=null;}
 function cancelDrag(){clearTimeout(dwellTimer);dwellTimer=0;if(!drag)return;const d=drag;hold(s,d.from,false);drag=null;try{d.node.releasePointerCapture(d.id);}catch{}d.node.classList.remove('is-held');el.dataset.dragging='false';el.dataset.near='false';}
 function reset(){++token;if(s.theme==='daily')cloud?.reset();cancelDrag();clearHover();const theme=s.theme;s=create(Date.now());s.theme=theme;advance(s,Date.now(),active(),override);s.feedKind=snackKind(s.phase,s.theme);notice='';noticeUntil=0;instruction='';instructionUntil=0;clearSpeech();if(s.phase==='sleep')say('sleep');retiredPointer=null;loading='';log('reset');update();schedule();}
 function care(kind){if(kind==='feed'&&interactiveLoaded!==key())return false;if(!available())return false;if(!act(s,kind,Date.now(),active()))return false;clearHover();if(kind==='pet')say('pet');log(kind);update();schedule();return true;}
 function chooseTarget(where,p,from){if(where==='mouth'&&interactiveLoaded!==key()){say('loading');return;}if(!available()){say('busy');return;}const g=geom(),origin=from===undefined?s.selected:from,result=drop(s,origin,where,p||g.leaf,Date.now(),active());log('drop-'+result);if(result==='head')say('headHint');else if(result==='floor'){
  const kind=s.items.find(i=>i.id===origin)?.kind||snackKind(s.phase,s.theme);
  say(COOKIE_FILES[kind]?'cookieFloor':kind==='chip'?'chipFloor':'leafFloor');
 }else if(result==='full')say('full');else if(result==='head-full')say('headFull');else if(result==='feed'){notice='';instruction='';clearHover();if(s.theme==='christmas')say(s.phase==='gaming'?'cookieGameEating':'eating',3600);}else if(result==='busy')say('busy');update();schedule();}
 function scenePoint(e){const r=scene.getBoundingClientRect();return [(e.clientX-r.left)*768/r.width,(e.clientY-r.top)*512/r.height];}
 function foodFootprint(node){const icon=node.querySelector('.kp-cookie-icon:not([hidden])')||node.querySelector((node.dataset.kind|| (s.phase==='gaming'?'chip':'leaf'))==='chip'?'.kp-chip-icon':'.kp-eucalyptus-icon'),r=node.getBoundingClientRect(),sr=scene.getBoundingClientRect();let fx=.35,fy=.35;if(icon instanceof HTMLImageElement){const ir=icon.getBoundingClientRect();return [ir.width*768/sr.width*.43,ir.height*512/sr.height*.43];}if(icon){try{const box=icon.getBBox(),vb=icon.viewBox.baseVal;if(vb.width&&vb.height){fx=Math.min(.5,box.width/vb.width/2);fy=Math.min(.5,box.height/vb.height/2);}}catch{}}return [r.width*768/sr.width*fx,r.height*512/sr.height*fy];}
 function targetFor(p){return foodTarget(p,geom(),foodFootprint(drag?.node||leaf));}
 function dragPoint(e,d=drag){const p=scenePoint(e);return [p[0]+d.offset[0],p[1]+d.offset[1]];}
 function armTrailingClick(source,itemId){trailingNodes.clear();trailingNodes.add(source);const item=nodes.get(itemId);if(item)trailingNodes.add(item);suppressClick=performance.now()+450;}
 function finishDrop(where){const d=drag;if(!d)return;const p=d.point.slice(),from=d.from,itemId=typeof from==='number'?from:s.nextId;retiredPointer=d.id;cancelDrag();chooseTarget(where,p,from);armTrailingClick(d.node,itemId);}
 function checkDwell(){clearTimeout(dwellTimer);if(!drag)return;const d=drag,where=targetFor(d.point),now=performance.now(),allowed=available()&&d.moved;if(dwellStep(d,where,now,allowed)){finishDrop('mouth');return;}if(floorDwellStep(d,where,d.point,now,allowed)){finishDrop('floor');return;}if(where==='mouth'&&allowed&&d.mouthSince!==null)dwellTimer=setTimeout(checkDwell,Math.max(1,201-(now-d.mouthSince)));else if(where==='floor'&&allowed&&d.floorSince!==null)dwellTimer=setTimeout(checkDwell,Math.max(1,181-(now-d.floorSince)));}
 function retireRelease(e){if(retiredPointer===null||e.pointerId!==retiredPointer)return;retiredPointer=null;suppressClick=performance.now()+450;e.preventDefault();e.stopImmediatePropagation();}
 function suppressTrailingClick(e){if(e.detail!==0&&performance.now()<suppressClick&&trailingNodes.has(e.target.closest('button'))){e.preventDefault();e.stopImmediatePropagation();}}
 document.addEventListener('pointerup',retireRelease,true);document.addEventListener('pointercancel',retireRelease,true);el.addEventListener('click',suppressTrailingClick,true);
 function bindSnack(node,id=null){node.addEventListener('pointerdown',e=>{if(!available()||e.button!==0||drag)return;if(id!==null&&s.items.find(i=>i.id===id)?.place==='floor')return;e.preventDefault();clearHover();inputMode='pointer';node.dataset.pointerfocus='true';node.focus({preventScroll:true});const p=scenePoint(e),r=node.getBoundingClientRect(),sr=scene.getBoundingClientRect(),center=[(r.left+r.width/2-sr.left)*768/sr.width,(r.top+r.height/2-sr.top)*512/sr.height];drag={id:e.pointerId,node,from:id,start:[e.clientX,e.clientY],point:center,offset:[center[0]-p[0],center[1]-p[1]],moved:false,mouthSince:null,floorSince:null,floorAnchor:null,fired:false};hold(s,id,true);touch(s);try{node.setPointerCapture(e.pointerId);}catch{}node.classList.add('is-held');el.dataset.dragging='true';});node.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;e.preventDefault();touch(s);drag.point=dragPoint(e);drag.moved=drag.moved||Math.hypot(e.clientX-drag.start[0],e.clientY-drag.start[1])>5;pos(node,...drag.point);el.dataset.near=targetFor(drag.point);checkDwell();});node.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.id)return;e.preventDefault();const d=drag,p=dragPoint(e),where=targetFor(p),itemId=typeof id==='number'?id:s.nextId;cancelDrag();if(!d.moved){s.selected=id;say('selected');}else chooseTarget(where,p,id);armTrailingClick(d.node,itemId);update();});node.addEventListener('pointercancel',()=>{cancelDrag();update();});node.addEventListener('lostpointercapture',()=>{if(drag){cancelDrag();update();}});node.addEventListener('click',e=>{if(id!==null){const item=s.items.find(i=>i.id===id);if(item?.place==='floor'){if(cleanItem(s,id)){say('cleaned');log('floor-clean');}}else{s.selected=id;say('selected');}}else{s.selected=null;say('selected');}update();});}
 bindSnack(leaf);
 function startPet(e,pressed=false){clearHover();touch(s);if(!available()||drag||(!pressed&&e.pointerType==='touch'))return;petIntent={start:performance.now(),x:e.clientX,y:e.clientY,distance:0,pressed};hover=setTimeout(tryPet,M.PET_DWELL);}
 function tryPet(){if(petIntent){const r=scene.getBoundingClientRect();petSide=petIntent.x<r.left+r.width*geom().head[0]/768?-1:1;}if(petIntent&&available()&&!drag&&M.petReady(performance.now()-petIntent.start,petIntent.distance,petIntent.pressed))care('pet');}
 head.addEventListener('pointerenter',e=>startPet(e));head.addEventListener('pointerleave',clearHover);head.addEventListener('pointermove',e=>{if(!petIntent)return;petIntent.distance+=Math.min(24,Math.hypot(e.clientX-petIntent.x,e.clientY-petIntent.y));petIntent.x=e.clientX;petIntent.y=e.clientY;tryPet();});head.addEventListener('pointerdown',e=>{if(e.button===0&&s.nap&&active()){e.preventDefault();setNap(s,false,Date.now());suppressClick=performance.now()+350;log('nap-wake');say('woke');wake();return;}if(e.button===0&&available()){e.preventDefault();startPet(e,true);}});head.addEventListener('pointerup',clearHover);head.addEventListener('pointercancel',clearHover);head.addEventListener('click',e=>{if(e.detail===0){if(s.nap&&active()){setNap(s,false,Date.now());log('nap-wake');say('woke');wake();}else care('pet');}});can.addEventListener('click',()=>care('clean'));
 function lampGeometry(g){
  if(s.theme==='christmas')return g.lamp;
  if(s.theme==='halloween')return g.pumpkin;
 }
 function syncLamp(g){
  const bounds=lampGeometry(g),star=s.theme==='christmas';
  treeLink.hidden=!(star&&(s.phase==='work'||s.phase==='gaming')&&loaded===key()&&active());
  const treeLabel=root.lang.startsWith('zh')?'打开我的圣诞树，可返回房间':"Open my Christmas tree; return to this room anytime";
  stableAttribute(treeLink,'aria-label',treeLabel);
  lamp.hidden=!bounds;
  stableDisabled(lamp,!active()||(star&&loaded!==key()));
  if(!bounds)return;
  const label=tr(star?(s.lamp?'starLampOff':'starLamp'):(s.lamp?'lampOff':'lamp'));
  stableAttribute(lamp,'aria-label',label);
  stableAttribute(lamp,'aria-pressed',String(s.lamp));
  stableText(lamp.querySelector('.kp-lamp-label'),label);
  pos(lamp,bounds[0],bounds[1]);
  lamp.style.width=bounds[2]*2/768*100+'%';
  lamp.style.height=bounds[3]*2/512*100+'%';
 }
 lamp.addEventListener('click',()=>{
  if(!active()||!lampGeometry(geom()))return;
  touch(s);
  s.lamp=!s.lamp;
  const speech=s.theme==='christmas'?'starLit':'trick';
  s.lampNoticeUntil=s.lamp?Date.now()+5000:0;
  if(s.lamp)say(speech,5000);else if(speechKey===speech)clearSpeech();
  log('lamp-'+s.lamp);
  update();schedule();
 });ui.querySelector('.kp-reset').addEventListener('click',reset);ui.querySelectorAll('[data-edition]').forEach(b=>b.addEventListener('click',()=>{if(s.theme===b.dataset.edition)return;s.theme=b.dataset.edition;reset();log('theme');}));
 toolbar.addEventListener('click',e=>{const b=e.target.closest('[data-care]');if(!b)return;if(s.theme==='daily'){cloud?.care(b.dataset.care);return;}touch(s);const k=b.dataset.care,g=geom();if(k==='clean'){s.items=s.items.filter(i=>i.place!=='floor');s.care.clean=true;say('cleaned');update();return;}chooseTarget(k==='feed'?'mouth':k,k==='head'?g.hat.slice(0,2):k==='floor'?(g.floorDrop||[570,450]):g.leaf);});
 el.addEventListener('pointerdown',e=>{retiredPointer=null;trailingNodes.clear();suppressClick=0;inputMode='pointer';e.target.closest('button')?.setAttribute('data-pointerfocus','true');touch(s);},true);el.addEventListener('keydown',e=>{inputMode='keyboard';el.querySelectorAll('[data-pointerfocus]').forEach(n=>n.removeAttribute('data-pointerfocus'));touch(s);},true);
 function syncItems(){for(const [id,node]of nodes)if(!s.items.some(i=>i.id===id)){node.remove();nodes.delete(id);}for(const item of s.items){let node=nodes.get(item.id);if(!node){node=document.createElement('button');node.type='button';node.className='kp-object kp-rest-food';if(COOKIE_FILES[item.kind])setCookieIcon(node,item.kind);else node.innerHTML=(item.kind==='chip'?svgChip:svgLeaf).replace(/id="([^"]+)"/g,(_,id)=>`id="${id}-item${item.id}"`).replace(/url\(#([^\)]+)\)/g,(_,id)=>`url(#${id}-item${item.id})`);scene.append(node);nodes.set(item.id,node);bindSnack(node,item.id);}node.dataset.place=item.place;node.dataset.kind=item.kind;node.setAttribute('aria-label',tr(item.place==='head'?'headLabel':'floorLabel'));node.setAttribute('aria-pressed',String(s.selected===item.id));node.disabled=!active()||!!s.action||s.phase==='sleep'||s.nap;node.style.opacity=item.place==='head'&&item.id!==s.heldId?String(Math.min(1,item.remainingMs/650)):'1';if(drag?.node!==node){const p=item.place==='head'?geom().hat:[item.x,item.y];pos(node,p[0],p[1]);} }
 selectedMark.hidden=inputMode!=='keyboard'||s.selected===null;const selected=s.items.find(i=>i.id===s.selected);if(selected)pos(selectedMark,...geom().hat.slice(0,2));}
 function mixPoint(from,to,mix){return from.map((value,index)=>value+(to[index]-value)*mix);}
 function renderFeed(now,g){
  const elapsed=now-s.actionStart,origin=s.feedOrigin||g.leaf;
  const cookie=Boolean(COOKIE_FILES[s.feedKind]);
  const frame=cookie?M.christmasFeedFrame(elapsed,g,origin,reduced()):M.feedProgress(elapsed);
  const point=cookie?frame.point:mixPoint(origin,[g.grip[0],g.grip[1]-7],M.smooth((elapsed-300)/600));
  const scale=cookie?frame.scale:.57*frame.scale;
  pos(food,...point);
  food.style.opacity=String(frame.opacity);
  food.style.transform=`translate(-50%,-50%) rotate(-12deg) scale(${scale})`;
  el.dataset.feedStage=frame.stage;
  el.dataset.feedBites=frame.bites.toFixed(2);
  return cookie?frame:null;
 }
 function render(now){if(loaded!==key())return;const g=geom(),goal=drag?[(drag.point[0]-g.head[0])/60,(drag.point[1]-g.head[1]-30)/65]:[0,0];tracking=tracking.map((v,i)=>v+(Math.max(-3,Math.min(3,goal[i]))-v)*.15);const p=M.pose(s.phase,performance.now()/1000,s.action,now-s.actionStart,s.happyUntil>now,!!drag,reduced(),{tracking,petSide,headFood:s.items.some(i=>i.place==='head'),napBlend:napMix(s,now),napping:s.nap,workHappyMs:s.theme==='christmas'&&s.phase==='work'&&s.happyUntil>now?2000-(s.happyUntil-now):-1});const feeding=s.action==='feed'?renderFeed(now,g):null;const start=performance.now();renderer.render(p,feeding);cost=cost*.95+(performance.now()-start)*.05;frames++;

 for(const item of s.items)if(item.place==='head'&&nodes.get(item.id)!==drag?.node){const factor=s.theme==='christmas'?.65:1;pos(nodes.get(item.id),g.hat[0]+p.headX*factor,g.hat[1]+p.headY*factor);}
 if(frames%30===0){canvas.dataset.frames=String(frames);canvas.dataset.renderMs=cost.toFixed(2);}}
 function update(){if(disposed||treeOpen)return;syncCloud();if(s.theme==='daily')return;const now=Date.now(),prior=s.phase,previousAction=s.action,previousNap=s.nap,previousHappy=s.happyUntil;advance(s,now,active()&&loaded===key(),override);if(prior!==s.phase){clearSpeech();s.feedKind=snackKind(s.phase,s.theme);if(s.phase==='sleep')say('sleep');}else if(!previousNap&&s.nap)say('nap');if(!previousHappy&&s.happyUntil>now)say('good');if(previousAction==='clean'&&!s.action&&s.can==='removed'&&active()&&prior===s.phase)say('cleaned');if(prior!==s.phase||!active()||s.phase==='sleep'){cancelDrag();clearHover();}if(active())load();const sleeping=s.phase==='sleep',ready=available(),g=geom();el.dataset.phase=s.phase;el.dataset.nap=String(s.nap);el.dataset.happy=String(s.happyUntil>now);el.dataset.idleMs=String(Math.floor(s.idleMs));el.dataset.theme=s.theme;el.dataset.action=s.action||'';el.dataset.paused=String(!active());el.dataset.reduced=String(reduced());el.dataset.care=JSON.stringify(s.care);el.dataset.can=s.can;el.dataset.lamp=String(s.lamp);el.dataset.snack=s.feedKind;clock.textContent=tr('beijing')+' '+beijing(now).label+' / '+tr(sleeping?'sleeping':s.nap?'napping':s.phase);status.textContent=tr('status');displaySpeech(now);
 stableText(ui.querySelector('.kp-collection-title'),tr('collection'));stableText(ui.querySelector('.kp-reset'),tr('reset'));ui.querySelectorAll('[data-edition]').forEach(b=>{renderControl(b,tr(b.dataset.edition),String(b.dataset.edition===s.theme));});toolbar.querySelectorAll('[data-care]').forEach(b=>{const k=b.dataset.care;renderControl(b,tr(k==='head'&&s.theme==='daily'?'headDaily':k),undefined,k==='clean'?!active()||!s.items.some(i=>i.place==='floor'):!ready||(k==='feed'&&interactiveLoaded!==key()));});toolbar.querySelector('.kp-hint').textContent=instructionUntil>now?tr(instruction):tr('hint');stableDisabled(leaf,!ready);leaf.hidden=sleeping||s.nap;head.hidden=sleeping;stableDisabled(head,!(s.nap?active():ready));stableAttribute(head,'aria-label',tr(s.nap?'wakeLabel':'petLabel'));stableText(head.querySelector('.kp-focus-label'),s.nap?'ENTER / WAKE':'ENTER / PET');leaf.setAttribute('aria-label',tr('pick'));can.setAttribute('aria-label',tr('canLabel'));can.hidden=sleeping||s.can!=='present';stableDisabled(can,!ready);snackSource.hidden=s.phase!=='gaming'||s.theme==='christmas';leaf.dataset.kind=snackKind(s.phase,s.theme);setCookieIcon(leaf,leaf.dataset.kind);if(!drag||drag.node!==leaf)pos(leaf,...g.leaf);pos(head,...(s.nap?(g.napHead||[410,185]):g.head.slice(0,2)));pos(can,...g.can);pos(target,...g.mouth.slice(0,2));pos(snackSource,g.leaf[0],g.leaf[1]+16);syncLamp(g);food.hidden=s.action!=='feed';food.dataset.kind=s.feedKind;setCookieIcon(food,s.feedKind);leaf.style.visibility=s.action==='feed'?'hidden':'';if(s.action!=='feed')el.dataset.feedStage='';syncItems();scene.setAttribute('aria-label','Kora / '+tr(sleeping?'sleeping':s.nap?'napping':s.phase));el.querySelector('.kp-fallback').textContent=tr(el.dataset.asset==='failed'?'failed':'loading');retry.hidden=el.dataset.asset!=='failed'&&el.dataset.interactions!=='failed';retry.textContent=tr('retry');if(active())render(now);}
 function loop(ts){raf=0;if(!active()||reduced()){schedule();return;}if(ts-lastFrame>=1000/30){lastFrame=ts;if(ts-lastModel>=100){lastModel=ts;update();}else render(Date.now());}raf=requestAnimationFrame(loop);}
 function schedule(){clearTimeout(timer);cancelAnimationFrame(raf);raf=0;if(disposed||s.theme==='daily')return;if(active()&&!reduced())raf=requestAnimationFrame(loop);else if(active()){const remaining=speechTimer.remaining;timer=setTimeout(wake,Math.min(s.action?100:1000,remaining>0?remaining:1000));}}
 function wake(){update();schedule();}function scrollCancel(){if(drag){cancelDrag();update();}}
 const io=new IntersectionObserver(entries=>{seen=entries[0].intersectionRatio>.1;wake();},{threshold:[0,.1,.5]});io.observe(el);const mo=new MutationObserver(wake);mo.observe(el,{attributes:true,attributeFilter:['inert','aria-hidden']});const work=el.closest('.work');if(work)mo.observe(work,{attributes:true,attributeFilter:['inert','aria-hidden','data-active']});mo.observe(root,{attributes:true,attributeFilter:['class','lang']});const ro=new ResizeObserver(entries=>{const b=entries[0].contentRect,scale=Math.max(.1,Math.min(b.width/768,b.height/512));scene.style.width=768*scale+'px';scene.style.height=512*scale+'px';canvas.width=Math.min(1152,Math.round(768*scale*Math.min(devicePixelRatio,1.5)));canvas.height=Math.round(canvas.width/1.5);cancelDrag();wake();});ro.observe(stage);document.addEventListener('visibilitychange',wake);document.addEventListener('cora:languagechange',wake);host.addEventListener('pageshow',wake);host.addEventListener('scroll',scrollCancel,{passive:true});motionQuery.addEventListener('change',wake);
 host.KoraPet={snapshot:()=>JSON.parse(JSON.stringify({...s,...(s.theme==='daily'?{cloud:cloudState,phase:el.dataset.phase,nap:el.dataset.nap==='true',action:el.dataset.action||null,active:active()}:{}),frame:s.theme==='daily'?cloudState?.phase:loaded,interactions:s.theme==='daily'?el.dataset.interactions:interactiveLoaded,speech:{key:speechTimer.key,remaining:speechTimer.remaining,visible:speechTimer.visible},events,frames,renderCost:cost})),refresh:wake,dispose(){disposed=true;clearTimeout(cloudTimer);host.removeEventListener('scroll',approachCloud);cloud?.dispose();cancelDrag();clearHover();clearTimeout(timer);cancelAnimationFrame(raf);io.disconnect();mo.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',wake);document.removeEventListener('cora:languagechange',wake);host.removeEventListener('pageshow',wake);host.removeEventListener('scroll',scrollCancel);motionQuery.removeEventListener('change',wake);document.removeEventListener('pointerup',retireRelease,true);document.removeEventListener('pointercancel',retireRelease,true);el.removeEventListener('click',suppressTrailingClick,true);speechTween?.kill();speechContext?.revert();}};
 if(isReview)host.KoraReview={phase(next){override=next==='nap'?'work':['work','gaming','sleep'].includes(next)?next:null;reset();if(next==='nap'){setNap(s,true,Date.now());say('nap');wake();}},theme(next){if(['daily','halloween','christmas'].includes(next)){s.theme=next;reset();}},language(lang){root.lang=lang==='en'?'en':'zh-CN';wake();},reduce(value){root.classList.toggle('kp-reduce',value);wake();}};
 wake();
})(typeof globalThis==='object'?globalThis:this);
