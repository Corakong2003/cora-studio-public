/* AP-032 v11 isolated adapter. The released scene controllers and assets are copied unchanged. */
(() => {
  'use strict';
  const root=document.documentElement,work=document.querySelector('.work');
  root.classList.add('pool-v10','pool-v11');
  if(!root.classList.contains('pool-demo')||!work)return;
  const story=document.createElement('div');story.className='pool-story';story.setAttribute('role','region');story.tabIndex=-1;
  const titles=work.querySelector('.work-titles'),details=work.querySelector('.work-details'),preview=work.querySelector('.work-preview');
  story.append(titles,preview,details);work.append(story);
  const deck=document.createElement('div');deck.className='pool-deck';
  deck.innerHTML=`<svg class="pool-shell" aria-hidden="true"><g class="pool-tiles"></g></svg><div class="pool-rim"><div class="pool-water"><span class="pool-bottom-word" aria-hidden="true">WORK</span><canvas aria-hidden="true"></canvas></div></div>`;
  // Contact paths follow the lower contours of the immutable source rasters,
  // in source-percent coordinates. Separate short arcs never form a white halo.
  const contactPaths=[
    ['M10 78 Q11 85 25 91 M29 93 Q44 97 59 92 M65 93 Q82 91 90 81','M16 88 Q22 92 27 92 M67 93 Q78 92 84 87'],
    ['M12 71 Q9 81 26 86 M71 86 Q87 83 89 73','M14 80 Q18 85 26 86 M73 86 Q81 84 85 80'],
    ['M4 76 Q13 86 39 95 M43 97 Q51 99 59 96 M66 93 Q86 84 94 78','M8 81 Q18 90 31 93 M69 92 Q82 86 87 82'],
    ['M13 76 Q12 88 31 93 M36 94 Q49 94 59 91 M65 90 Q87 85 96 76','M17 87 Q22 92 32 93 M69 90 Q83 87 89 82']
  ];
  function contactMarkup(i){const [edge,glint]=contactPaths[i];const name=['island','koala','computer','toolbag'][i];return `<span class="pool-submerged" style="--wet-mask:url('./assets/${i===1?'pool-v4':'pool-v3'}/${name}.png');--wet-start:${[79,84,87,84][i]}%"></span><svg class="pool-contact" viewBox="0 0 100 100" aria-hidden="true"><path class="pool-contact-depth" d="${edge}"/><path class="pool-contact-wet" d="${edge}"/><path class="pool-contact-glint" d="${glint}"/></svg>`;}
  const objects=['island','koala','computer','toolbag'].map(name=>`<span class="pool-float"><img class="pool-asset" src="./assets/${name==='koala'?'pool-v4':'pool-v3'}/${name}.png" alt="" draggable="false">${name==='koala'?'<canvas class="pool-blink" aria-hidden="true"></canvas>':''}</span>`);
  const badge=`<span class="pool-float experience-briefcase"><img class="pool-asset" src="./assets/experience/briefcase.png" alt="" decoding="async" loading="lazy" draggable="false"></span>`;
  const names={en:['ZERO-WASTE CITY','KORA','Digital Projects','AI / SKILLS','EXPERIENCE'],'zh-CN':['无废城市','KORA','数字作品','AI / SKILLS','实习经历']};
  const tokens=[];
  let instanceId=0,addType=-1,opener=null,drag=null,suppressClickUntil=0;
  const tokenLimit=()=>innerWidth<=600?8:12;
  const tray=document.createElement('div');tray.className='pool-add-tray';tray.setAttribute('role','group');
  const trayButtons=[...objects,badge].map((shape,i)=>{const b=document.createElement('button');b.type='button';b.dataset.addProject=i;b.className='pool-add-choice';b.innerHTML=shape;b.setAttribute('aria-pressed','false');tray.append(b);b.addEventListener('click',()=>setAddType(addType===i?-1:i));return b;});
  const reset=document.createElement('button');reset.type='button';reset.className='pool-reset';tray.append(reset);
  const status=document.createElement('span');status.className='pool-add-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');tray.append(status);
  function makeToken(i,original=false){
    const b=document.createElement('button');b.type='button';b.className='pool-token';b.dataset.poolProject=i;b.dataset.instance=++instanceId;b.dataset.original=String(original);b.setAttribute('aria-pressed','false');b.setAttribute('aria-controls','pool-project-detail');
    b.style.setProperty('--i',String(instanceId));b.innerHTML=`<span aria-hidden="true">${(i===4?badge:objects[i].replace('</span>',contactMarkup(i)+'</span>'))}</span><span class="pool-token-label"><span class="pool-name"></span></span>`;
    b.addEventListener('click',e=>{if(performance.now()<suppressClickUntil&&e.detail!==0){e.preventDefault();return;}if(poolReady&&selected<0){opener=b;select(i,true);}});
    deck.append(b);tokens.push(b);return b;
  }
  objects.forEach((_,i)=>makeToken(i,true));makeToken(4,true);
  story.id='pool-project-detail';deck.append(story,tray);work.append(deck);
  const caption=document.createElement('div');caption.className='pool-caption';work.append(caption);
  const back=document.createElement('button');back.className='pool-return';back.type='button';story.prepend(back);
  const worlds=[...work.querySelectorAll('.work-world')],h3=[...titles.querySelectorAll('h3')],paras=[...details.querySelectorAll('p')];
  let selected=-1,waterVisible=true,raf=0,waterFrame=0,lastDraw=0,transition=0;
  const START=5.05,SPAN=1.7,HOLD_END=7.3,EXIT_SPAN=1.1;
  let routePosition=scrollY/innerHeight;let departure=0,poolReady=false,helmetOpacity=1,poolOpacity=0,endingOpacity=0;let passage={helmet:1,copy:1,water:0,frame:0,objects:0,helmetScale:1,helmetY:0,exitScale:1,exitY:0,ending:0,header:1,letters:false};const styleValues=new Map();function setStyle(key,value){value=String(value);if(styleValues.get(key)!==value){styleValues.set(key,value);root.style.setProperty(key,value);}}
  const wash=document.createElement('div');wash.className='pool-wash';document.body.append(wash);
  const cue=document.createElement('button');cue.type='button';cue.className='pool-scroll-cue';document.body.append(cue);cue.addEventListener('click',()=>window.scrollTo({top:(START+SPAN)*innerHeight,behavior:reduced()?'instant':'smooth'}));
  const reduced=()=>root.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  function translate(){
    const heading=document.querySelector('#work-title');if(heading?.firstChild)heading.firstChild.nodeValue='WORK ';
    const en=root.lang==='en';tokens.forEach(t=>{const i=+t.dataset.poolProject;t.querySelector('.pool-name').textContent=names[en?'en':'zh-CN'][i];t.setAttribute('aria-label',(en?'View or drag project: ':'查看或拖动项目：')+names[en?'en':'zh-CN'][i]);});
    tray.setAttribute('aria-label',en?'Add a project to the pool':'添加项目到泳池');trayButtons.forEach((b,i)=>b.setAttribute('aria-label',(en?'Add ':'添加 ')+names[en?'en':'zh-CN'][i]));reset.textContent=en?'RESET':'重置';updateStatus();const poolSurface=deck.querySelector('.pool-water');if(poolSurface)poolSurface.setAttribute('aria-label',en?'Pool water. Select an icon, then click to place. Press Enter to place at the center.':'泳池水面：先选图标，再点击投放；按回车投放到水池中央。');
    caption.innerHTML=en?'<strong>A little pool of possibilities.</strong>Pick something floating. See where it takes you.':'<strong>好奇心，正在漂浮。</strong>点一个小物件，看看我最近在做什么。';
    back.textContent=en?'← BACK TO THE POOL':'← 返回作品池';cue.textContent=en?'SCROLL TO WORK ↓':'向下滚动，进入作品池 ↓';story.setAttribute('aria-label',en?'Selected project details':'所选项目详情');
  }
  if(window.CoraI18n){const originalT=CoraI18n.t;CoraI18n.t=(key,...args)=>key==='WORK'||key==='WORK / SELECTED PROJECTS'?'WORK':originalT(key,...args);}
  translate();document.addEventListener('cora:languagechange',translate);
  function syncSelection(){
    work.dataset.poolDetail=String(selected>=0);work.dataset.active=String(selected+1);
    story.inert=selected<0;story.setAttribute('aria-hidden',String(selected<0));
    tokens.forEach(b=>{b.setAttribute('aria-pressed',String(+b.dataset.poolProject===selected));b.inert=selected>=0;});deck.querySelector('.pool-water').inert=selected>=0;tray.inert=selected>=0;deck.dataset.detail=String(selected>=0);
    [worlds,h3,paras].forEach(group=>group.forEach((el,i)=>{el.setAttribute('aria-hidden',String(i!==selected));el.inert=i!==selected;}));
    window.CoraExperience?.show(selected===4,story);
    for(let i=0;i<4;i++)setStyle('--project-'+i,String(i===selected?1:0));
  }
  function select(i,focus=false){
    if(!poolReady)return;setAddType(-1);selected=i;syncSelection();story.scrollTop=0;lastMotion=0;
    if(!poolReady)return;
    if(focus) { const heading=i===4?story.querySelector('.experience-heading'):h3[i];if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});} }
  }
  back.addEventListener('click',()=>{selected=-1;syncSelection();layoutMotion();wake();(opener?.isConnected?opener:tokens[0]).focus({preventScroll:true});});
  work.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||work.querySelector('.work-now').dataset.open==='true'||document.querySelector('dialog[open], [aria-modal="true"]'))return;if(addType>=0){e.preventDefault();setAddType(-1);}else if(selected>=0){e.preventDefault();back.click();}});
  work.querySelector('.work-rail').addEventListener('click',e=>{const b=e.target.closest('[data-project]');if(b)select(+b.dataset.project,true);},true);
  // Keep original annotation behavior while preventing hidden-scene focus in reduced mode.
  if(window.CoraHelmetAnnotations){const create=window.CoraHelmetAnnotations.create;window.CoraHelmetAnnotations.create=(options)=>{const controller=create(options),update=controller.update;controller.update=(projection,time,active,reducedMode,dragging)=>update(projection,time,active&&helmetOpacity>0,reducedMode,dragging);return controller;};}
  // Reversible real-scroll passage. Original Helmet renderer and its GLB stay intact.
  const ending=work.querySelector('.ending');work.append(ending);
  const endingContact=ending.querySelector('.ending-contact'),endingReturn=ending.querySelector('.ending-return');
  endingReturn.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();document.querySelector('.micro-header').inert=false;document.querySelector('.motion-toggle')?.focus({preventScroll:true});window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'});},true);
  const setData=(el,key,value)=>{value=String(value);if(el.dataset[key]!==value)el.dataset[key]=value;};
  const access=(el,on)=>{const diag=window.CoraPerf,inert=diag?diag.call('accessInertRead',()=>el.inert):el.inert;if(diag)diag.call('accessInertAttribute',()=>el.hasAttribute('inert'));if(inert===on){if(diag)diag.call('accessInertWrite',()=>{el.inert=!on});else el.inert=!on;}const value=String(!on);if(el.getAttribute('aria-hidden')!==value)el.setAttribute('aria-hidden',value);};
  if(window.CoraFold){const foldRender=CoraFold.render;CoraFold.render=(r,state,frameMetrics)=>{foldRender(r&&poolReady,state,frameMetrics);if(!poolReady)access(work.querySelector('.work-now'),false);};}
  if(window.CoraEnding)CoraEnding.render=()=>{
    const visible=endingOpacity>0,final=departure>=1;access(document.querySelector('.micro-header'),departure<.5);setStyle('--pool-header',passage.header);access(ending,visible);access(endingContact,final);access(endingReturn,final);
    const visibility=visible?'visible':'hidden',events=final?'auto':'none';if(ending.style.visibility!==visibility)ending.style.visibility=visibility;if(ending.style.pointerEvents!==events)ending.style.pointerEvents=events;
    for(let i=0;i<4;i++)setStyle('--end-line-'+i,smooth(.15+i*.12,.5+i*.12,departure));
    for(const [key,value] of Object.entries({blue:endingOpacity,headline:1,links:smooth(.8,1,departure),signature:smooth(.84,1,departure),koala:smooth(.88,1,departure)}))setStyle('--ending-'+key,value);
    if(root.classList.contains('ending-final')!==(departure===1))root.classList.toggle('ending-final',departure===1);if(root.classList.contains('ending-handoff'))root.classList.remove('ending-handoff');
    if(!visible&&ending.contains(document.activeElement))document.querySelector('.motion-toggle')?.focus({preventScroll:true});
    if(departure>.55){const phase=document.querySelector('.phase');if(phase&&phase.textContent!=='CORA')phase.textContent='CORA';}
  };
  const smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
  // Floating point subtraction may leave exact scroll targets one ULP below 1.
  const scrollProgress=value=>value<=1e-9?0:value>=1-1e-9?1:value;
  const sample=window.CoraWork.sample;
  window.CoraWork.sample=(_p,s,metrics)=>{
    // One time-based sampled route owns both entry and exit. No second scroll driver.
    const targetRoute=(metrics?.scrollY??scrollY)/(metrics?.innerHeight??innerHeight);
    const delta=targetRoute-routePosition;
    routePosition=reduced()||document.hidden||Math.abs(delta)<.001?targetRoute:
      routePosition+delta*(1-Math.exp(-(metrics?.dt??16.67)/85));
    const routeY=routePosition;if(root.classList.contains('site-intro')!==(routeY<START))root.classList.toggle('site-intro',routeY<START);const reducedAbout=reduced()&&routeY<1.5;if(root.classList.contains('site-reduced-about')!==reducedAbout)root.classList.toggle('site-reduced-about',reducedAbout);
    transition=scrollProgress((routeY-START)/SPAN);
    departure=scrollProgress((routeY-HOLD_END)/EXIT_SPAN);if(reduced()||!window.CoraPoolTransition?.available){transition=transition<.5?0:1;departure=departure<.5?0:1;}passage=window.CoraPoolTransition?.evaluate(transition,departure,reduced())||{helmet:transition<.5?1:0,copy:transition<.5?1:0,water:transition>=.5&&departure<.5?1:0,frame:1,objects:1,helmetScale:1,helmetY:0,exitScale:1,exitY:0,ending:departure>=.5?1:0,header:departure<.5?1:0,letters:true};helmetOpacity=passage.helmet;endingOpacity=passage.ending;poolOpacity=passage.water;poolReady=transition===1&&departure===0;
    sample(transition*.3,s);s.active=Math.max(0,selected);s.stop=0;s.scale=1;s.orbit=0;s.exit=transition;s.pose=1-transition;
    s.row1=s.row2=s.row3=s.row4=poolReady?1:0;s.title=transition>.97?1:0;
    for(let i=0;i<4;i++)s['preview'+i]=i===selected?1:0;s.researchAlpha=selected===0?1:0;return s;
  };
  window.CoraWork.render=(_reduced,s)=>{
    const diag=window.CoraPerf;let stamp=diag?performance.now():0;const mark=diag?label=>{const next=performance.now();diag.record(label,next-stamp);stamp=next}:null;const ready=poolReady;setData(work,'poolReady',ready);setData(work,'cameraStage',departure>.55?'ending':departure>0?'pool-exit':transition<1?'helmet-entry':'pool');
    if(mark)mark('workMetadata');access(work,transition>=.5);if(work.style.visibility!=='visible')work.style.visibility='visible';access(deck,ready);access(tray,ready&&selected<0);access(story,ready&&selected>=0);access(back,ready&&selected>=0);
    if(mark)mark('workAccessGroup');for(const [name,value] of Object.entries({'--pool-t':transition,'--pool-helmet':helmetOpacity,'--pool-helmet-copy':passage.copy,'--pool-helmet-scale':passage.helmetScale,'--pool-helmet-y':passage.helmetY+'px','--pool-exit-scale':passage.exitScale,'--pool-exit-y':passage.exitY+'px','--pool-frame-opacity':passage.frame,'--pool-bottom-visible':passage.letters?'visible':'hidden','--helmet-input':transition===0?'auto':'none','--pool-helmet-visibility':helmetOpacity>0?'visible':'hidden','--pool-opacity':poolOpacity,'--pool-scale':1,'--pool-word':1,'--pool-objects':passage.objects,'--pool-cue':root.classList.contains('site-intro')?0:passage.copy,'--pool-exit':departure,'--work-about-visibility':transition===0?'visible':'hidden','--work-replace':1,'--work-research-alpha':selected===0?1:0,'--work-frame':1}))setStyle(name,value);
    if(mark)mark('workStyleLoop');const cueInert=diag?diag.call('cueInertRead',()=>cue.inert):cue.inert;if(diag)diag.call('cueInertAttribute',()=>cue.hasAttribute('inert'));if(cueInert!==(transition>.15)){if(diag)diag.call('cueInertWrite',()=>{cue.inert=transition>.15});else cue.inert=transition>.15;}
    if(mark)mark('workCueInert');window.CoraPoolTransition?.apply(passage);if(mark)mark('workMaskApply');
    const helmetScene=document.querySelector('.obsession'),hidden=helmetOpacity===0||(reduced()&&root.classList.contains('site-reduced-about'));access(helmetScene,!hidden);if(hidden){if(mark)mark('workHelmetAccess');const hiddenHelmet=helmetScene.querySelector('#helmet');if(hiddenHelmet.tabIndex!==-1)hiddenHelmet.tabIndex=-1;if(mark)mark('workHelmetTabIndex');if(helmetScene.contains(document.activeElement))document.querySelector('.motion-toggle')?.focus({preventScroll:true});}
    if(mark)mark('workHelmetFocus');if(!poolReady&&drag)finishDrag(true);
    if(!poolReady&&selected>=0){selected=-1;syncSelection();}
    if(mark)mark('workSelectionCleanup');if(!ready&&(deck.contains(document.activeElement)||story.contains(document.activeElement)||back===document.activeElement))document.querySelector('.motion-toggle')?.focus({preventScroll:true});
    if(mark)mark('workFinalFocus');
  };
  // Full route: no forced Helmet entry or lower scroll boundary.
  syncSelection();
  // Continuous bounded ring buffer. Every drawn frame samples all live wave origins.
  const canvas=deck.querySelector('.pool-water canvas'),water=deck.querySelector('.pool-water'),gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});
  if(window.CoraPerf&&gl){const dbg=gl.getExtension('WEBGL_debug_renderer_info');document.documentElement.dataset.perfGpu=JSON.stringify({vendor:gl.getParameter(dbg?dbg.UNMASKED_VENDOR_WEBGL:gl.VENDOR),renderer:gl.getParameter(dbg?dbg.UNMASKED_RENDERER_WEBGL:gl.RENDERER)})}
  window.CoraPoolTransition?.mount({deck,water,rim:deck.querySelector('.pool-rim')});
  const WAVES=8,waves=new Float32Array(WAVES*4);for(let i=0;i<WAVES;i++)waves[i*4+2]=-100;
  let waveCursor=0,waveInputs=0,draw=null,program,canvasAllocations=0,canvasDirty=true,activeWaveCount=0;
  const activeWaves=new Float32Array(WAVES*4);
  function collectActiveWaves(now){let count=0;for(let i=0;i<WAVES;i++){const offset=i*4,age=now-waves[offset+2];if(age>=0&&age<5.4){const target=count*4;for(let k=0;k<4;k++)activeWaves[target+k]=waves[offset+k];count++;}}return count;}
  function addWave(x,y,now){const o=waveCursor*4;waves.set([x,y,now,1],o);waveCursor=(waveCursor+1)%WAVES;waveInputs++;}
  function updateStatus(message){
    const en=root.lang==='en',count=tokens.length,cap=tokenLimit();
    status.textContent=message||(addType>=0?(en?'Click water to place · Esc to cancel':'点击水面投放 · Esc 取消'):(en?`Drag to float · Click to explore · ${count}/${cap}`:`拖动漂浮 · 轻点查看 · ${count}/${cap}`));
    reset.disabled=count===5;tray.dataset.atCapacity=String(count>=cap);
  }
  function setAddType(type){addType=type;trayButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===type)));deck.dataset.adding=String(type>=0);updateStatus();}
  function placeToken(type,x,y){
    if(tokens.length>=tokenLimit()){updateStatus(root.lang==='en'?'The pool is full. Reset to make room.':'泳池满啦，重置后可以继续添加。');return;}
    const previousCount=tokens.length;const el=makeToken(type),m=makeMotion(el,tokens.length-1);if(previousCount===8)canvasDirty=true;motion.push(m);m.x=x;m.y=y;sizeMotion(m);bound(m);bindToken(m);positionMotion();translate();staticDirty=true;
  }
  water.tabIndex=0;water.setAttribute('role','button');
  water.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key)||!poolReady||selected>=0)return;e.preventDefault();
    if(addType>=0)placeToken(addType,deck.clientWidth*.5,deck.clientHeight*.5);
    if(!reduced())addWave(.5,.5,performance.now()/1000);
  });
  water.addEventListener('click',e=>{if(!poolReady||selected>=0||performance.now()<suppressClickUntil)return;const r=water.getBoundingClientRect(),d=deck.getBoundingClientRect();
    if(addType>=0)placeToken(addType,e.clientX-d.left,e.clientY-d.top);
    if(!reduced())addWave((e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height,performance.now()/1000);
  });
  reset.addEventListener('click',()=>{if(tokens.length>8)canvasDirty=true;if(drag)finishDrag(true);for(let i=motion.length-1;i>=5;i--){motion[i].el.remove();motion.splice(i,1);tokens.splice(i,1);}setAddType(-1);positionMotion();});
  new ResizeObserver(()=>{canvasDirty=true;}).observe(water);addEventListener('resize',()=>{canvasDirty=true;},{passive:true});
  if(gl){
    const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
    try {
      program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
      gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 uv;uniform float time;uniform vec2 resolution;uniform vec4 waves[8];uniform int waveCount;uniform sampler2D letters;
      // Six unequal traveling height waves. Gradient and Hessian are analytic;
      // projected-ray compression creates optical folds, with no cellular graph.
      void heightWave(vec2 p,vec2 k,float amplitude,float speed,float offset,float t,inout vec2 slope,inout vec3 curvature){
        float phase=dot(p,k)+t*speed+offset;
        slope+=amplitude*cos(phase)*k;
        curvature-=amplitude*sin(phase)*vec3(k.x*k.x,k.x*k.y,k.y*k.y);
      }
      void waveField(vec2 p,float t,out vec2 slope,out vec3 curvature){
        slope=vec2(0.);curvature=vec3(0.);
        heightWave(p,vec2(31.,12.),.00068,.74,.7,t,slope,curvature);
        heightWave(p,vec2(-17.,37.),.00052,-.61,2.4,t,slope,curvature);
        heightWave(p,vec2(26.,-29.),.00043,.53,4.1,t,slope,curvature);
        heightWave(p,vec2(13.,46.),.00028,-.47,1.8,t,slope,curvature);
        heightWave(p,vec2(-43.,-9.),.00024,.68,3.2,t,slope,curvature);
        heightWave(p,vec2(8.,-21.),.0011,-.39,5.6,t,slope,curvature);
      }
      void main(){vec2 aspect=vec2(resolution.x/resolution.y,1.);vec2 p=uv*aspect;float t=time*.17;float ripple=0.;float waveZone=0.;vec2 refractWave=vec2(0.);
      // Three decelerating crests: strongest near the click, then continuously lose energy.
      if(waveCount>0){for(int i=0;i<8;i++){if(i>=waveCount)break;float age=time-waves[i].z;vec2 delta=(uv-waves[i].xy)*aspect;float d=length(delta);for(int j=0;j<3;j++){float lag=float(j)*.42;float elapsed=max(0.,age-lag);float radius=.68*(1.-exp(-elapsed/2.));float front=d-radius;float crest=exp(-(front-.027)*(front-.027)*1500.);float trough=exp(-(front+.027)*(front+.027)*1500.);float life=exp(-elapsed*.45)/(1.+radius*.9)*(1.-float(j)*.18)*smoothstep(0.,.16,age-lag)*(1.-smoothstep(3.6,5.4,age))*step(age,5.4);float slope=(crest-trough)*life;ripple+=slope;waveZone=max(waveZone,exp(-front*front*100.)*life);refractWave+=delta/max(d,.001)*slope*.065;}}}
      vec2 bent=p+clamp(refractWave,vec2(-.055),vec2(.055));
      vec2 slope;vec3 curvature;waveField(bent,t,slope,curvature);
      vec2 normalField=slope*15.;
      // J = I - depth * Hessian maps surface ray bundles to the floor.
      // A narrow compression fold and broader low energy shoulder remain bounded.
      float jxx=1.-curvature.x*.88,jxy=-curvature.y*.88,jyy=1.-curvature.z*.88;
      float determinant=jxx*jyy-jxy*jxy;
      float focusing=smoothstep(.25,1.1,curvature.x+curvature.z);
      float uneven=.25+.75*(.5+.5*sin(p.x*7.3-p.y*5.1+t*.31));
      float lightSide=.22+.78*smoothstep(-.025,.025,dot(slope,vec2(.72,-.46)));
      float fold=exp(-determinant*determinant*115.)*focusing*uneven*lightSide;
      float shoulder=exp(-determinant*determinant*7.)*focusing;
      vec3 focused=vec3(fold,shoulder,0.);
      float broad=.5+.5*sin(p.x*3.1+sin(p.y*4.7-t*.27)+t*.21);
      vec3 bottom=mix(vec3(.055,.19,.73),vec3(.11,.31,.88),broad*.65+.18);
      // Clear shallow water absorbs the warm floor, retaining the cobalt family.
      vec3 color=bottom*vec3(.86,.96,1.);
      color+=vec3(.105,.19,.19)*focused.x*(1.-waveZone*.65);
      color+=vec3(.005,.012,.015)*focused.y;
      vec2 halfBox=resolution*.5;float corner=min(38.,min(halfBox.x,halfBox.y)*.16);
      vec2 box=abs((uv-.5)*resolution)-(halfBox-vec2(corner));
      float depth=corner-length(max(box,0.))-min(max(box.x,box.y),0.);
      float wall=1.-smoothstep(15.,21.,depth);
      float foot=exp(-pow((depth-23.)/3.5,2.));
      float facing=smoothstep(.2,.85,uv.x*.25+uv.y*.75);
      vec3 wallColor=mix(vec3(.035,.105,.36),vec3(.13,.35,.73),facing);
      wallColor+=vec3(.025,.08,.10)*focused.x;
      color=mix(color,wallColor,wall*.91);
      color*=1.-foot*.18;
      color+=vec3(.03,.10,.12)*exp(-pow((depth-12.)/2.7,2.))*facing;
      // Slight refraction plus light absorption places the printed word on floor.
      vec2 letterUV=uv+slope*.075+refractWave*.10;
      float ink=texture2D(letters,letterUV).a;color=mix(color,vec3(.48,.66,.95),ink*.36*(1.-wall));
      // Broad sky reflection is evaluated from the 3D water normal rather than
      // a tiny high-power scalar. Low swells distinguish the surface from floor.
      vec2 swell=vec2(sin(p.x*4.4+p.y*2.1+t*.26),cos(p.y*4.9-p.x*1.8-t*.22))*.075;
      vec3 waterNormal=normalize(vec3(-(slope*3.4+swell),1.));
      vec3 reflected=reflect(vec3(0.,0.,-1.),waterNormal);
      float skyBand=exp(-pow((reflected.x+.12)*1.8,2.)-pow((reflected.y-.16)*2.2,2.));
      float fresnel=.025+.12*pow(1.-waterNormal.z,2.);
      float reflection=skyBand*(.055+fresnel);
      color=mix(color,vec3(.51,.73,.96),reflection*(1.-wall*.65));
      color+=vec3(.018,.033,.04)*pow(skyBand,9.)*(1.-wall);
      float normal=ripple/(1.+abs(ripple));color=mix(color,vec3(.63,.81,1.),max(normal,0.)*.88);color=mix(color,vec3(.025,.09,.46),max(-normal,0.)*.75);gl_FragColor=vec4(color,1.);}`));
      gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Pool shader link');gl.useProgram(program);
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
      const lettering=document.createElement('canvas'),letterCtx=lettering.getContext('2d'),texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.uniform1i(gl.getUniformLocation(program,'letters'),0);
      const emptyLetters=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,emptyLetters);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));let boundLetters=null;
      const ut=gl.getUniformLocation(program,'time'),ur=gl.getUniformLocation(program,'resolution'),uw=gl.getUniformLocation(program,'waves[0]'),uc=gl.getUniformLocation(program,'waveCount');
      draw=ts=>{if(canvasDirty){const d=Math.min(devicePixelRatio,tokens.length>8?1:1.35),w=Math.max(1,Math.round(water.clientWidth*d)),h=Math.max(1,Math.round(water.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);lettering.width=w;lettering.height=h;letterCtx.font=`850 ${Math.min(w*.24,h*.4)}px Arial`;letterCtx.textAlign='center';letterCtx.textBaseline='middle';letterCtx.fillStyle='#fff';letterCtx.fillText('WORK',w*.5,h*.52);window.CoraPoolTransition?.setLetters(lettering);gl.bindTexture(gl.TEXTURE_2D,texture);boundLetters=null;gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lettering);canvasAllocations++;}canvasDirty=false;}const targetLetters=passage.letters?texture:emptyLetters;if(boundLetters!==targetLetters){gl.bindTexture(gl.TEXTURE_2D,targetLetters);boundLetters=targetLetters;}gl.uniform1f(ut,ts/1000);gl.uniform2f(ur,canvas.width,canvas.height);activeWaveCount=collectActiveWaves(ts/1000);gl.uniform1i(uc,activeWaveCount);if(activeWaveCount)gl.uniform4fv(uw,activeWaves);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);waterFrame++;};work.dataset.poolRenderer='webgl';
    }catch(error){work.dataset.poolRenderer='css-fallback';console.warn('WORK pool uses static fallback',error.message);}
  }else work.dataset.poolRenderer='css-fallback';
  deck.dataset.poolPushCount='0';
  // One continuous state per token. Geometry is measured only by ResizeObserver.
  const makeMotion=(el,i)=>({el,x:0,y:0,vx:[7,-6,5,-7][i%4],vy:[4,5,-4,-3][i%4],r:58,edge:98,hover:false,focus:false,dock:1,dragging:false,angle:0});
  const motion=tokens.map(makeMotion);
  const wakeCanvas=document.createElement('canvas');wakeCanvas.className='pool-drag-wake';wakeCanvas.setAttribute('aria-hidden','true');deck.insertBefore(wakeCanvas,deck.querySelector('.pool-token'));
  const wakeCtx=wakeCanvas.getContext('2d'),wakeMarks=[];let wakeLastAt=0,wakeLastX=0,wakeLastY=0,wakeWasDrawn=false,wakeWidth=0,wakeHeight=0,contactDirty=[];
  function markWake(m,now){if(reduced()||now-wakeLastAt<60)return;const dx=m.x-wakeLastX,dy=m.y-wakeLastY;if(Math.hypot(dx,dy)<3&&wakeMarks.length)return;const angle=Math.atan2(dy,dx);wakeMarks.push({x:m.x,y:m.y+(m.surfaceOffset||42),angle,born:now});if(wakeMarks.length>12)wakeMarks.shift();wakeLastAt=now;wakeLastX=m.x;wakeLastY=m.y;}
  function paintWakes(ts){if(!wakeCtx)return;if(wakeWidth!==dims[0]||wakeHeight!==dims[1]){wakeWidth=dimAt(dims[0]);wakeHeight=dimAt(dims[1]);wakeCanvas.width=wakeWidth;wakeCanvas.height=wakeHeight;wakeMarks.length=0;wakeWasDrawn=false;contactDirty=[];}
    for(let i=wakeMarks.length-1;i>=0;i--)if(ts-wakeMarks[i].born>1000||reduced()||selected>=0)wakeMarks.splice(i,1);
    // Bounded 2 strokes per float. Contact travels with each object and responds
    // softly to drift speed; there is no persistent full ring or black shadow disk.
    if(!wakeMarks.length&&!wakeWasDrawn&&!motion.length)return;
    if(wakeMarks.length||wakeWasDrawn)wakeCtx.clearRect(0,0,wakeWidth,wakeHeight);
    else contactDirty.forEach(r=>wakeCtx.clearRect(...r));
    contactDirty=[];wakeWasDrawn=wakeMarks.length>0;
    if(selected<0)motion.forEach((m,i)=>{const speed=Math.min(1,Math.hypot(m.vx,m.vy)/38),phase=reduced()?0:ts*.00065+i*1.71;
      const radius=m.r*.66,cy=m.y+(m.surfaceOffset||42)-3;
      contactDirty.push([m.x-radius-16,cy-radius*.4-8,(radius+16)*2,radius*.8+16]);
      wakeCtx.save();wakeCtx.translate(m.x,cy);wakeCtx.rotate((m.angle||0)*Math.PI/180);
      wakeCtx.strokeStyle=`rgba(151,216,255,${(.11+speed*.08).toFixed(3)})`;wakeCtx.lineWidth=2.2;
      wakeCtx.beginPath();wakeCtx.ellipse(0,1,radius+4,Math.max(8,radius*.25),0,.12,2.9);wakeCtx.stroke();
      wakeCtx.strokeStyle=`rgba(222,246,255,${(.16+speed*.13).toFixed(3)})`;wakeCtx.lineWidth=.75;
      wakeCtx.beginPath();wakeCtx.ellipse(Math.sin(phase)*2,2,radius+8+Math.sin(phase)*2,Math.max(9,radius*.28),0,.28+Math.sin(phase)*.1,1.42);wakeCtx.stroke();
      wakeCtx.beginPath();wakeCtx.ellipse(0,0,radius+6,Math.max(8,radius*.26),0,2.1,2.77);wakeCtx.stroke();wakeCtx.restore();});
    wakeMarks.forEach(mark=>{const age=(ts-mark.born)/1000,alpha=(1-age)*(1-age)*.2;wakeCtx.save();wakeCtx.translate(mark.x,mark.y);wakeCtx.rotate(mark.angle);wakeCtx.strokeStyle=`rgba(206,234,255,${alpha})`;wakeCtx.lineWidth=.85;wakeCtx.beginPath();wakeCtx.moveTo(-6-age*15,-11-age*5);wakeCtx.quadraticCurveTo(-18-age*16,0,-6-age*15,11+age*5);wakeCtx.stroke();wakeCtx.restore();});
  }
  function dimAt(n){return Math.max(1,Math.round(n));}
  let dims=[0,0],lastMotion=0,lastPointer=null,pointer=null,motionTime=0,emergencyClamps=0,maxStep=0;
  function tiles(w,h){
    const shell=deck.querySelector('.pool-shell');shell.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const radius=parseFloat(getComputedStyle(deck).borderTopLeftRadius)||(w<500?38:58),inset=9,rr=radius-inset,sideX=w-2*radius,sideY=h-2*radius,arc=Math.PI*rr/2,total=2*(sideX+sideY)+4*arc;
    const count=Math.max(32,Math.round(total/25/4)*4),step=total/count;
    const segments=[['line',radius,inset,sideX,0],['arc',w-radius,radius,-Math.PI/2],['line',w-inset,radius,0,sideY],['arc',w-radius,h-radius,0],['line',w-radius,h-inset,-sideX,0],['arc',radius,h-radius,Math.PI/2],['line',inset,h-radius,0,-sideY],['arc',radius,radius,Math.PI]];
    function point(d){d=(d+total)%total;for(const seg of segments){const len=seg[0]==='arc'?arc:Math.hypot(seg[3],seg[4]);if(d<=len){if(seg[0]==='arc'){const angle=seg[3]+d/rr;return [seg[1]+Math.cos(angle)*rr,seg[2]+Math.sin(angle)*rr,angle+Math.PI/2];}return [seg[1]+seg[3]*d/len,seg[2]+seg[4]*d/len,Math.atan2(seg[4],seg[3])];}d-=len;}return [radius,inset,0];}
    const hash=i=>{let x=Math.imul(i+24029,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0;};
    const blueCount=Math.round(count*.2),blue=new Set([17,18]);
    [...Array(count).keys()].sort((a,b)=>hash(a)-hash(b)).forEach(i=>{if(blue.size<blueCount)blue.add(i);});
    const fmt=p=>p.map(n=>n.toFixed(2)).join(' '),path=pts=>'M'+pts.map(fmt).join('L');
    const edge=(start,end,offset)=>Array.from({length:6},(_,j)=>{const [x,y,a]=point(start+(end-start)*j/5);return [x+Math.sin(a)*offset,y-Math.cos(a)*offset];});
    const defs=`<defs><pattern id="tile-grain" width="17" height="13" patternUnits="userSpaceOnUse"><path d="M2 3l2 .2M12 9l1.7-.3M7 12l1 .1" stroke="#6e8a9a" stroke-width=".3" opacity=".2"/><circle cx="8" cy="4" r=".33" fill="#fff" opacity=".65"/><circle cx="15" cy="1" r=".25" fill="#718294" opacity=".18"/></pattern><linearGradient id="tile-ivory" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="#fbfcf7"/><stop offset=".48" stop-color="#e9eee9"/><stop offset="1" stop-color="#cddbe0"/></linearGradient><linearGradient id="tile-cobalt" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="#4969f7"/><stop offset=".42" stop-color="#244cdb"/><stop offset="1" stop-color="#173db5"/></linearGradient></defs>`;
    const faces=Array.from({length:count},(_,i)=>{const left=(i+.028)*step,right=(i+.972)*step,outer=edge(left,right,7),inner=edge(left,right,-7),face=path([...outer,...inner.slice().reverse()])+'Z',isBlue=blue.has(i);
      const shade=(hash(i+91)%7)/100,shine=.28+(hash(i+217)%28)/100;
      return `<g data-tile="${i}" data-blue="${isBlue}"><path d="${face}" fill="#455b7c" opacity=".25" transform="translate(0 1)"/><path d="${face}" fill="url(#tile-${isBlue?'cobalt':'ivory'})" stroke="${isBlue?'#274ba5':'#91a6af'}" stroke-width=".4" stroke-linejoin="miter"/><path d="${face}" fill="#24517d" opacity="${shade}"/><path d="${face}" fill="url(#tile-grain)"/><path d="${path(outer)}" fill="none" stroke="${isBlue?'#b1c8ff':'#ffffff'}" stroke-opacity="${shine}" stroke-width=".8"/><path d="${path(inner)}" fill="none" stroke="${isBlue?'#142e81':'#7c99ad'}" stroke-opacity=".58" stroke-width=".8"/><path d="${path(edge(left+step*.1,right-step*.13,-5.4))}" fill="none" stroke="${isBlue?'#92b9ff':'#f5fcff'}" stroke-opacity=".22" stroke-width=".45"/></g>`;
    }).join('');
    const roundRect=(x,y,width,height,r)=>`M${x+r} ${y}H${x+width-r}A${r} ${r} 0 0 1 ${x+width} ${y+r}V${y+height-r}A${r} ${r} 0 0 1 ${x+width-r} ${y+height}H${x+r}A${r} ${r} 0 0 1 ${x} ${y+height-r}V${y+r}A${r} ${r} 0 0 1 ${x+r} ${y}Z`;
    const groutRing=roundRect(1,1,w-2,h-2,radius-1)+roundRect(18,18,w-36,h-36,radius-18);
    shell.querySelector('.pool-tiles').innerHTML=defs+`<path d="${groutRing}" fill="#9eafb9" fill-rule="evenodd"/>`+faces;
    deck.dataset.tilePalette=[...blue].sort((a,b)=>a-b).join(',');deck.dataset.tileCount=String(count);deck.dataset.blueTileCount=String(blue.size);
  }
  function sizeMotion(m){const small=dims[0]<500,tiny=dims[0]<320;m.r=tiny?39:small?45:67;m.edge=tiny?61:small?70:98;m.surfaceOffset=tiny?26:small?29:42;}
  function bound(m){m.x=Math.max(m.edge,Math.min(dims[0]-m.edge,m.x));m.y=Math.max(m.edge,Math.min(dims[1]-m.edge,m.y));}
  function layoutMotion(){
    const w=deck.clientWidth,h=deck.clientHeight;if(w<1||h<1)return;const previous=dims;dims=[w,h];tiles(w,h);
    motion.forEach((m,i)=>{sizeMotion(m);if(!previous[0]){m.x=w*(i===4?.5:[.27,.73,.28,.72][i%4]);m.y=h*(i===4?.5:[.29,.29,.72,.72][i%4]);}else if(w!==previous[0]||h!==previous[1]){m.x*=w/previous[0];m.y*=h/previous[1];}bound(m);});lastMotion=0;positionMotion();updateStatus();
  }
  function positionMotion(){motion.forEach(m=>{m.el.style.transform=`translate3d(${m.x.toFixed(3)}px,${(m.y+(reduced()?0:Math.sin(motionTime*.72+(+m.el.dataset.instance)*1.71)*1.65)).toFixed(3)}px,0) translate(-50%,-50%) rotate(${m.dragging?0:(m.angle||0).toFixed(3)}deg)`;});}
  function finishDrag(cancelled=false){
    if(!drag)return;const {m,id,moved}=drag;m.dragging=false;m.el.classList.remove('is-dragging');
    if(moved||cancelled)suppressClickUntil=performance.now()+450;
    if(cancelled||reduced()){m.vx=0;m.vy=0;}else{const speed=Math.hypot(m.vx,m.vy);if(speed>38){m.vx*=38/speed;m.vy*=38/speed;}}
    drag=null;if(m.el.hasPointerCapture(id))m.el.releasePointerCapture(id);staticDirty=true;
  }
  function bindToken(m){
    m.el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')m.hover=true;});m.el.addEventListener('pointerleave',()=>m.hover=false);
    m.el.addEventListener('focus',()=>m.focus=true);m.el.addEventListener('blur',()=>m.focus=false);
    m.el.addEventListener('pointerdown',e=>{if(e.button!==0||!poolReady||selected>=0||drag)return;const r=deck.getBoundingClientRect();drag={m,id:e.pointerId,startX:e.clientX,startY:e.clientY,offsetX:e.clientX-r.left-m.x,offsetY:e.clientY-r.top-m.y,lastX:m.x,lastY:m.y,lastAt:performance.now(),moved:false};m.el.setPointerCapture(e.pointerId);});
    m.el.addEventListener('pointermove',e=>{if(!drag||drag.m!==m||e.pointerId!==drag.id)return;const d=drag;if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<7)return;
      d.moved=true;m.dragging=true;m.el.classList.add('is-dragging');e.preventDefault();const r=deck.getBoundingClientRect(),now=performance.now(),dt=Math.max(.016,(now-d.lastAt)/1000);
      m.x=e.clientX-r.left-d.offsetX;m.y=e.clientY-r.top-d.offsetY;bound(m);m.vx=(m.x-d.lastX)/dt*.22;m.vy=(m.y-d.lastY)/dt*.22;markWake(m,now);d.lastX=m.x;d.lastY=m.y;d.lastAt=now;positionMotion();staticDirty=true;
    });
    m.el.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)finishDrag();});
    m.el.addEventListener('pointercancel',()=>finishDrag(true));m.el.addEventListener('lostpointercapture',()=>{if(drag?.m===m)finishDrag(true);});
    m.el.addEventListener('keydown',e=>{if(!e.shiftKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||selected>=0)return;e.preventDefault();m.x+=e.key==='ArrowLeft'?-14:e.key==='ArrowRight'?14:0;m.y+=e.key==='ArrowUp'?-14:e.key==='ArrowDown'?14:0;bound(m);positionMotion();});
  }
  motion.forEach(bindToken);
  new ResizeObserver(layoutMotion).observe(deck);
  function move(ts){
    if(selected>=0){lastMotion=0;return;}const dt=lastMotion?Math.min(.032,Math.max(0,(ts-lastMotion)/1000)):0;lastMotion=ts;if(!dt)return;motionTime+=dt;
    const forces=motion.map((m,i)=>{let ax=(-((m.y/dims[1])-.5)*32-m.vx)*.65+Math.sin(motionTime*.17+i*2.1)*1.5,ay=(((m.x/dims[0])-.5)*32-m.vy)*.65+Math.cos(motionTime*.13+i*1.7)*1.2;
      const margin=m.edge+(dims[0]<500?26:42);
      ax+=Math.max(0,margin-m.x)*.65-Math.max(0,m.x-(dims[0]-margin))*.65;
      ay+=Math.max(0,margin-m.y)*.65-Math.max(0,m.y-(dims[1]-margin))*.65;
      if(pointer&&ts-pointer.t<130&&pointer.speed>25&&!m.hover&&!m.focus){const dx=m.x-pointer.x,dy=m.y-pointer.y,d=Math.hypot(dx,dy);if(d>1&&d<155){const push=12*(1-d/155)*pointer.speed/400;ax+=dx/d*push;ay+=dy/d*push;deck.dataset.poolPushCount=String(+deck.dataset.poolPushCount+1);}}
      return {ax,ay};
    });
    for(let i=0;i<motion.length;i++)for(let j=i+1;j<motion.length;j++){const a=motion[i],b=motion[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.1,Math.hypot(dx,dy)),safe=(a.r+b.r+26)*Math.max(.76,Math.sqrt(4/motion.length));
      if(d<safe){const push=Math.min(18,(safe-d)*.36),nx=dx/d,ny=dy/d;forces[i].ax-=nx*push;forces[i].ay-=ny*push;forces[j].ax+=nx*push;forces[j].ay+=ny*push;}}
    motion.forEach((m,i)=>{if(m.dragging)return;const f=forces[i],len=Math.hypot(f.ax,f.ay);if(len>32){f.ax*=32/len;f.ay*=32/len;}
      const target=1;m.dock+=(target-m.dock)*(1-Math.exp(-dt*9));
      m.vx=(m.vx+f.ax*dt)*Math.exp(-dt*.08);m.vy=(m.vy+f.ay*dt)*Math.exp(-dt*.08);
      const speed=Math.hypot(m.vx,m.vy),limit=38;if(speed>limit){m.vx*=limit/speed;m.vy*=limit/speed;}
      const dx=m.vx*dt*m.dock,dy=m.vy*dt*m.dock;m.x+=dx;m.y+=dy;maxStep=Math.max(maxStep,Math.hypot(dx,dy));
      // Emergency-only guard, normally avoided by the anticipatory steering field.
      const x=Math.max(m.edge,Math.min(dims[0]-m.edge,m.x)),y=Math.max(m.edge,Math.min(dims[1]-m.edge,m.y));if(x!==m.x||y!==m.y){emergencyClamps++;if(x!==m.x)m.vx*=-.4;if(y!==m.y)m.vy*=-.4;m.x=x;m.y=y;}
      m.angle=Math.sin(motionTime*.28+i*2)*3;
    });positionMotion();
  }
  layoutMotion();
  const frameTimes=[];let metricAt=0,blinkDraw=null;
  const mainCpu=[],poolDrawCpu=[],mainIntervals=[];let mainLongIntervals=0,poolLongIntervals=0,mainStyleWrites=0,mainStyleSkips=0;
  function sampleCost(list,value){list.push(value);if(list.length>120)list.shift();}
  function costStats(list){const sorted=[...list].sort((a,b)=>a-b);return {mean:+(list.reduce((a,b)=>a+b,0)/(list.length||1)).toFixed(3),p95:+(sorted[Math.floor(sorted.length*.95)]||0).toFixed(3),samples:list.length};}
  function recordMainTick(cost,interval,writes,skips){if(document.hidden)return;sampleCost(mainCpu,cost);if(interval>0){sampleCost(mainIntervals,interval);if(interval>50)mainLongIntervals++;}mainStyleWrites=writes;mainStyleSkips=skips;}
  // Only the two eye patches are sampled; the approved open candidate stays underneath unchanged.
  const closed=new Image();
  let blinkAlpha=0,blinkPaints=0,blinkStart=0,nextBlink=performance.now()+2500,blinkCount=0,eyePatches=[];
  closed.onload=()=>{eyePatches=[507,741].map(cx=>{const patch=document.createElement('canvas');patch.width=112;patch.height=100;const c=patch.getContext('2d');c.drawImage(closed,cx-56,394,112,100,0,0,112,100);c.globalCompositeOperation='destination-in';c.save();c.translate(56,50);c.scale(1,.9);const mask=c.createRadialGradient(0,0,32,0,0,54);mask.addColorStop(0,'#fff');mask.addColorStop(1,'#fff0');c.fillStyle=mask;c.fillRect(-56,-56,112,112);c.restore();return {patch,x:cx-56,y:394};});tokens[1].dataset.blinkAsset='loaded';};closed.src='./assets/pool-v4/koala-closed.png';
  blinkDraw=(ts,paused)=>{blinkAlpha=0;if(paused||!eyePatches.length||selected>=0){blinkStart=0;nextBlink=Math.max(nextBlink,ts+1400);tokens[1].dataset.blinkPhase='open';return;}if(!blinkStart&&ts>=nextBlink){blinkStart=ts;blinkCount++;tokens[1].dataset.blinkCount=String(blinkCount);}if(!blinkStart)return;
    const age=ts-blinkStart,alpha=age<85?smooth(0,85,age):age<145?1:1-smooth(145,280,age);if(age>280){blinkStart=0;nextBlink=ts+3000+Math.random()*2400;tokens[1].dataset.blinkPhase='open';return;}
    blinkAlpha=alpha;tokens[1].dataset.blinkPhase=age<85?'closing':age<145?'closed':'opening';
  };
  // Paint each original eye mask once. Only opacity changes during a blink; the
  // static image owns its silhouette shadow, so no animated filter needs rastering.
  function copyBlinks(){const phase=tokens[1].dataset.blinkPhase||'open',opacity=String(blinkAlpha),hint=phase==='open'?'':'opacity';
    tokens.forEach(el=>{if(+el.dataset.poolProject!==1)return;const c=el.querySelector('.pool-blink');if(eyePatches.length&&!c.dataset.prepainted){c.width=c.height=384;const cx=c.getContext('2d');eyePatches.forEach(p=>cx.drawImage(p.patch,p.x/1254*384,p.y/1254*384,112/1254*384,100/1254*384));c.dataset.prepainted='true';blinkPaints++;}
      if(c.style.opacity!==opacity)c.style.opacity=opacity;if(c.style.willChange!==hint)c.style.willChange=hint;if(el.dataset.blinkPhase!==phase)el.dataset.blinkPhase=phase;
    });
  }
  let helmetFrames=0,staticDirty=true,wasPaused=true;
  function frame(ts){const paused=document.hidden||!waterVisible||poolOpacity<=0||selected>=0;const pauseValue=String(paused||reduced());if(work.dataset.poolPaused!==pauseValue)work.dataset.poolPaused=pauseValue;
    if(!paused&&(!reduced()||staticDirty||canvasDirty)){if(lastDraw&&ts-lastDraw<200){frameTimes.push(ts-lastDraw);if(frameTimes.length>120)frameTimes.shift();}if(lastDraw&&ts-lastDraw>50)poolLongIntervals++;const drawCpuStart=performance.now();if(window.CoraPerf){const perf=window.CoraPerf;perf.call('poolDraw',draw,[ts]);sampleCost(poolDrawCpu,performance.now()-drawCpuStart);if(!reduced())perf.call('poolMove',move,[ts]);perf.call('poolWakes',paintWakes,[ts]);perf.call('poolBlink',blinkDraw,[ts,reduced()]);perf.call('poolCopyBlinks',copyBlinks);}else{draw?.(ts);sampleCost(poolDrawCpu,performance.now()-drawCpuStart);if(!reduced())move(ts);paintWakes(ts);blinkDraw?.(ts,reduced());copyBlinks();}lastDraw=ts;staticDirty=false;}else{lastDraw=0;lastMotion=0;if(!wasPaused){if(window.CoraPerf){window.CoraPerf.call('poolBlink',blinkDraw,[0,true]);window.CoraPerf.call('poolCopyBlinks',copyBlinks);}else{blinkDraw?.(0,true);copyBlinks();}}}wasPaused=paused||reduced();
    if(ts-metricAt>500){const sorted=[...frameTimes].sort((a,b)=>a-b),avg=frameTimes.reduce((a,b)=>a+b,0)/(frameTimes.length||1);Object.assign(deck.dataset,{poolFrameMs:avg.toFixed(2),poolFrameP95Ms:(sorted[Math.floor(sorted.length*.95)]||0).toFixed(2),poolFrames:String(waterFrame),poolWaveCount:String(Array.from({length:WAVES},(_,i)=>ts/1000-waves[i*4+2]).filter(age=>age>=0&&age<5.4).length),poolWaveInputs:String(waveInputs),poolActiveWaveUniforms:String(activeWaveCount),poolCanvasAllocations:String(canvasAllocations),helmetFrames:String(helmetFrames),helmetActive:String(helmetOpacity>0&&!document.hidden),sceneOpacity:JSON.stringify({helmet:+helmetOpacity.toFixed(4),pool:+poolOpacity.toFixed(4),ending:+endingOpacity.toFixed(4)}),poolMainCpuMs:JSON.stringify(costStats(mainCpu)),poolDrawCpuMs:JSON.stringify(costStats(poolDrawCpu)),poolMainIntervalMs:JSON.stringify(costStats(mainIntervals)),poolMainLongIntervals:String(mainLongIntervals),poolDrawLongIntervals:String(poolLongIntervals),poolMainStyleWrites:String(mainStyleWrites),poolMainStyleSkips:String(mainStyleSkips),poolFrameOwner:'app-tick',poolMotionOwner:'transform',poolEmergencyClamps:String(emergencyClamps),poolMaxStep:maxStep.toFixed(3),poolPositions:JSON.stringify(motion.map(m=>[+m.x.toFixed(2),+m.y.toFixed(2)]))});metricAt=ts;}
  }
  function wake(){staticDirty=true;lastDraw=0;lastMotion=0;if(reduced()){layoutMotion();blinkDraw?.(0,true);}}
  window.CoraPoolSchedule={frame,recordMainTick,get phaseText(){return departure>.55?'CORA':transition>=.3?'WORK':null;},get helmetVisible(){return helmetOpacity>0&&!root.classList.contains('site-reduced-about');},didDrawHelmet(){helmetFrames++;}};
  new IntersectionObserver(entries=>{waterVisible=entries[0].isIntersecting;wake();}).observe(water);
  let wasReduced=reduced();new MutationObserver(()=>{const next=reduced();if(next!==wasReduced){wasReduced=next;syncSelection();wake();}}).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finishDrag(true);wake();});matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',wake);
  window.CoraWorkPool={get selected(){return selected;},get frameCount(){return waterFrame;},get paused(){return document.hidden||!waterVisible||reduced()||selected>=0;},get blinkPaints(){return blinkPaints;},get blinkAlpha(){return blinkAlpha;},get renderDpr(){return Math.min(devicePixelRatio,tokens.length>8?1:1.35);},get count(){return tokens.length;},get limit(){return tokenLimit();},get addType(){return addType;},get instances(){return motion.map(m=>({id:m.el.dataset.instance,project:+m.el.dataset.poolProject,x:m.x,y:m.y,dragging:m.dragging}));}};
  wake();
})();
