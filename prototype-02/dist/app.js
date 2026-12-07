(() => {
  'use strict';
  const beforeMode=new URLSearchParams(location.search).has('before');

  const T = key => window.CoraI18n?.t(key) ?? key;
  const root = document.documentElement;
  const surface = document.querySelector('#surface');
  const head = document.querySelector('#head');
  const helmet = document.querySelector('#helmet');
  const motionToggle = document.querySelector('.motion-toggle');
  const phase = document.querySelector('.phase');
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const x = clamp((v - a) / (b - a));
    return x * x * (3 - 2 * x);
  };

  let reduced = prefersReduced.matches;
  let progress = 0;
  let targetProgress = 0;
  let obsessionProgress = 0;
  let targetObsession = 0;
  let workProgress = 0, targetWork = 0;
  const workState = {}, ruleState = {}, work = document.querySelector('.work');
  let workAccessible = false;
  let lastScrollY = scrollY;
  let velocity = 0;
  let lastTime = performance.now();
  const INTRO_RANGE_VH = 2.9;
  const PORTAL_RELEASE_PROGRESS = .985;
  const OBSESSION_START_VH = 3.55;
  const OBSESSION_RANGE_VH = 1.55;
  const pointer = { x: .5, y: .5, px: .5, py: .5, active: 0, speed: 0 };

  function setReduced(next) {
    reduced = next;
    root.classList.toggle('reduced', reduced);
    motionToggle.setAttribute('aria-pressed', String(reduced));
    motionToggle.textContent = T(reduced ? 'ENABLE MOTION' : 'REDUCE MOTION');
    if (reduced) root.style.setProperty('--about-p', '1');
  }

  document.addEventListener('cora:languagechange', () => { motionToggle.textContent = T(reduced ? 'ENABLE MOTION' : 'REDUCE MOTION'); });
  setReduced(reduced);
  motionToggle.addEventListener('click', () => setReduced(!reduced));
  prefersReduced.addEventListener?.('change', event => setReduced(event.matches));

  addEventListener('pointermove', event => {
    pointer.x = event.clientX / innerWidth;
    pointer.y = 1 - event.clientY / innerHeight;
    const dx = pointer.x - pointer.px;
    const dy = pointer.y - pointer.py;
    pointer.speed = Math.min(.045, Math.hypot(dx, dy));
    pointer.active = 1;
    pointer.px = pointer.x;
    pointer.py = pointer.y;
  }, { passive: true });

  addEventListener('pointerdown', event => {
    pointer.x = event.clientX / innerWidth;
    pointer.y = 1 - event.clientY / innerHeight;
    pointer.speed = .055;
    pointer.active = 1.6;
  }, { passive: true });

  function updateScroll() {
    const introRange = Math.max(1, innerHeight * INTRO_RANGE_VH);
    targetProgress = clamp(scrollY / introRange);
    targetObsession = clamp((scrollY - innerHeight * OBSESSION_START_VH) / (innerHeight * OBSESSION_RANGE_VH));
    targetWork = clamp((scrollY / innerHeight - CoraWork.start) / CoraWork.range);
    const scrollDelta = scrollY - lastScrollY;
    velocity = velocity * .78 + scrollDelta * .22;
    lastScrollY = scrollY;
  }
  addEventListener('scroll', updateScroll, { passive: true });
  addEventListener('resize', updateScroll, { passive: true });
  updateScroll();
  progress = targetProgress;
  obsessionProgress = targetObsession;
  workProgress = targetWork;

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  function program(gl, vertex, fragment) {
    const out = gl.createProgram();
    gl.attachShader(out, compile(gl, gl.VERTEX_SHADER, vertex));
    gl.attachShader(out, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(out);
    if (!gl.getProgramParameter(out, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(out));
    return out;
  }

  const quadVS = `#version 300 es
    in vec2 a_position;
    out vec2 v_uv;
    void main(){ v_uv=a_position*.5+.5; gl_Position=vec4(a_position,0.,1.); }
  `;

  function createPressureSurface(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    if(window.CoraPerf){const dbg=gl.getExtension("WEBGL_debug_renderer_info");document.documentElement.dataset.perfGpu=JSON.stringify({vendor:gl.getParameter(dbg?dbg.UNMASKED_VENDOR_WEBGL:gl.VENDOR),renderer:gl.getParameter(dbg?dbg.UNMASKED_RENDERER_WEBGL:gl.RENDERER)})}

    const simFS = `#version 300 es
      precision highp float;
      uniform sampler2D u_state;
      uniform vec2 u_texel;
      uniform vec2 u_pointer;
      uniform float u_impulse;
      uniform float u_aspect;
      in vec2 v_uv;
      out vec4 outColor;
      void main(){
        vec4 s=texture(u_state,v_uv);
        float current=s.r*2.-1.;
        float previous=s.g*2.-1.;
        float l=texture(u_state,v_uv-vec2(u_texel.x,0.)).r*2.-1.;
        float r=texture(u_state,v_uv+vec2(u_texel.x,0.)).r*2.-1.;
        float d=texture(u_state,v_uv-vec2(0.,u_texel.y)).r*2.-1.;
        float u=texture(u_state,v_uv+vec2(0.,u_texel.y)).r*2.-1.;
        float next=(l+r+d+u)*.5-previous;
        next*=.982;
        vec2 delta=v_uv-u_pointer;
        delta.x*=u_aspect;
        float pressure=exp(-dot(delta,delta)*1350.)*u_impulse;
        next+=pressure;
        outColor=vec4(next*.5+.5,current*.5+.5,0.,1.);
      }
    `;

    const renderFS = `#version 300 es
      precision highp float;
      uniform sampler2D u_state;
      uniform vec2 u_texel;
      uniform float u_time;
      uniform float u_scrollVelocity;
      uniform float u_portal;
      in vec2 v_uv;
      out vec4 outColor;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
      void main(){
        float c=texture(u_state,v_uv).r*2.-1.;
        float x=texture(u_state,v_uv+vec2(u_texel.x*2.,0.)).r-texture(u_state,v_uv-vec2(u_texel.x*2.,0.)).r;
        float y=texture(u_state,v_uv+vec2(0.,u_texel.y*2.)).r-texture(u_state,v_uv-vec2(0.,u_texel.y*2.)).r;
        vec3 base=vec3(.0784,.2157,1.0);
        vec3 deep=vec3(.025,.09,.68);
        vec3 crest=vec3(.28,.39,1.0);
        float ridge=clamp(length(vec2(x,y))*5.+max(0.,c)*.72,0.,1.);
        float hollow=clamp(max(0.,-c)*.55,0.,1.);
        vec3 color=mix(base,deep,hollow);
        color=mix(color,crest,ridge*.65);
        float spec=pow(max(0.,x*.55-y*.82),3.)*1.8;
        color+=spec;
        float grain=(hash(gl_FragCoord.xy+u_time)-.5)*.010;
        color+=grain;
        color=mix(color,base,u_portal*.16);
        outColor=vec4(color,1.);
      }
    `;

    const simProgram = program(gl, quadVS, simFS);
    const renderProgram = program(gl, quadVS, renderFS);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);

    const simW = 288;
    let simH = 180;
    const textures = [];
    const framebuffers = [];
    for (let i=0;i<2;i++) {
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const initial=new Uint8Array(simW*simH*4);
      for(let j=0;j<initial.length;j+=4){ initial[j]=128; initial[j+1]=128; initial[j+3]=255; }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,simW,simH,0,gl.RGBA,gl.UNSIGNED_BYTE,initial);
      const fb=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      textures.push(tex); framebuffers.push(fb);
    }

    let read=0;
    const simUniforms = {
      state: gl.getUniformLocation(simProgram,'u_state'),
      texel: gl.getUniformLocation(simProgram,'u_texel'),
      pointer: gl.getUniformLocation(simProgram,'u_pointer'),
      impulse: gl.getUniformLocation(simProgram,'u_impulse'),
      aspect: gl.getUniformLocation(simProgram,'u_aspect')
    };
    const renderUniforms = {
      state: gl.getUniformLocation(renderProgram,'u_state'),
      texel: gl.getUniformLocation(renderProgram,'u_texel'),
      time: gl.getUniformLocation(renderProgram,'u_time'),
      scrollVelocity: gl.getUniformLocation(renderProgram,'u_scrollVelocity'),
      portal: gl.getUniformLocation(renderProgram,'u_portal')
    };
    const simPosition = gl.getAttribLocation(simProgram,'a_position');
    const renderPosition = gl.getAttribLocation(renderProgram,'a_position');
    function bindQuad(p) {
      const loc=p===simProgram?simPosition:renderPosition;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    }
    function resize() {
      const dpr=Math.min(devicePixelRatio,1.65);
      const w=Math.round(innerWidth*dpr), h=Math.round(innerHeight*dpr);
      if(canvas.width!==w||canvas.height!==h){ canvas.width=w; canvas.height=h; }
    }
    function frame(time, impulse, portal) {
      const perfStart=performance.now();resize();window.CoraPerf?.record("waterResize",performance.now()-perfStart);
      const write=1-read;
      gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffers[write]);
      gl.viewport(0,0,simW,simH);
      gl.useProgram(simProgram); bindQuad(simProgram);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,textures[read]);
      gl.uniform1i(simUniforms.state,0);
      gl.uniform2f(simUniforms.texel,1/simW,1/simH);
      gl.uniform2f(simUniforms.pointer,pointer.x,pointer.y);
      gl.uniform1f(simUniforms.impulse,impulse);
      gl.uniform1f(simUniforms.aspect,innerWidth/innerHeight);
      gl.drawArrays(gl.TRIANGLES,0,3);
      read=write;window.CoraPerf?.record("waterSim",performance.now()-perfStart);

      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.useProgram(renderProgram); bindQuad(renderProgram);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,textures[read]);
      gl.uniform1i(renderUniforms.state,0);
      gl.uniform2f(renderUniforms.texel,1/simW,1/simH);
      gl.uniform1f(renderUniforms.time,time*.001);
      gl.uniform1f(renderUniforms.scrollVelocity,velocity);
      gl.uniform1f(renderUniforms.portal,portal);
      gl.drawArrays(gl.TRIANGLES,0,3);window.CoraPerf?.record("waterTotal",performance.now()-perfStart);
    }
    return { frame };
  }

  function createHead(canvas) {
    // P02C: isolated 2.5D character; existing Portal ownership/RAF stay authoritative.
    return CoraKoalaPortal.create(canvas, {
      front: document.querySelector('#koala-front'),
      getPointer: () => pointer,
      isReduced: () => reduced
    });
  }

  const helmetMotion=new HelmetInteraction();
  let helmetYaw=-.52,helmetPitch=-.04,helmetReduced=reduced;
  const obsession=document.querySelector('.obsession');
  const helmetAnnotations=globalThis.CoraHelmetAnnotations?.create({scene:obsession,canvas:helmet});
  // Nearest visible GLB surface owns picking; no proxy hit geometry.
  function pickHelmet(clientX,clientY){
    return helmetRenderer?.pick(clientX,clientY) ?? null;
  }
  const endHelmetDrag=(cancelled=false,event=null)=>{
    if(cancelled)helmetAnnotations?.cancel();
    const id=helmetMotion.pointerId;if(id===null)return;
    helmetMotion.end(id,performance.now(),cancelled,reduced,event?.clientX,event?.clientY);
    helmet.classList.remove('dragging');
    if(helmet.hasPointerCapture(id))helmet.releasePointerCapture(id);
  };
  helmet.addEventListener('pointerdown',event=>{
    if(!helmetMotion.active || event.button!==0 || helmetMotion.pointerId!==null)return;
    const hit=pickHelmet(event.clientX,event.clientY);if(!hit)return;
    const annotationTap=helmetAnnotations?.begin(event);
    if(!helmetMotion.begin(event.pointerId,event.clientX,event.clientY,performance.now(),hit==='visor'&&!annotationTap))return;
    helmet.classList.remove('keyboard-input');
    helmet.setPointerCapture(event.pointerId);helmet.focus({preventScroll:true});
  });
  helmet.addEventListener('pointermove',event=>{
    helmetAnnotations?.move(event);
    const rect=helmet.getBoundingClientRect();
    helmetMotion.move(event.pointerId,event.clientX,event.clientY,performance.now(),rect.width,rect.height,reduced);
    helmet.classList.toggle('dragging',helmetMotion.dragging);
  });
  helmet.addEventListener('pointerup',event=>{if(event.pointerId===helmetMotion.pointerId){helmetAnnotations?.end(event);endHelmetDrag(false,event);}});
  helmet.addEventListener('pointercancel',event=>{if(event.pointerId===helmetMotion.pointerId)endHelmetDrag(true);});
  helmet.addEventListener('lostpointercapture',event=>{if(event.pointerId===helmetMotion.pointerId)endHelmetDrag(true);});
  addEventListener('blur',()=>endHelmetDrag(true));
  addEventListener('resize',()=>endHelmetDrag(true));
  addEventListener('scroll',()=>{if(helmetMotion.pointerId!==null)endHelmetDrag(true);},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endHelmetDrag(true);});
  obsession.addEventListener('pointermove',event=>{
    if(!helmetMotion.active || event.pointerType==='touch')return;
    const rect=obsession.getBoundingClientRect();
    helmetMotion.lightTargetX=clamp((event.clientX-rect.left)/rect.width*2-1,-1,1);
    helmetMotion.lightTargetY=clamp(1-(event.clientY-rect.top)/rect.height*2,-1,1);
  },{passive:true});
  obsession.addEventListener('pointerleave',()=>{helmetMotion.lightTargetX=0;helmetMotion.lightTargetY=0;});
  helmet.addEventListener('keydown',event=>{
    if(!helmetMotion.active)return;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','Escape','Enter',' '].includes(event.key))return;
    event.preventDefault();helmet.classList.add('keyboard-input');endHelmetDrag(true);helmetMotion.vy=helmetMotion.vp=0;
    if(event.key==='Enter' || event.key===' '){if(!event.repeat)helmetMotion.toggleVisor(reduced);}
    else if(event.key==='Home' || event.key==='Escape'){helmetMotion.targetYaw=helmetMotion.targetPitch=0;}
    else{
      helmetMotion.targetYaw=clamp(helmetMotion.targetYaw+(event.key==='ArrowLeft'?-.10:event.key==='ArrowRight'?.10:0),-.58,.58);
      helmetMotion.targetPitch=clamp(helmetMotion.targetPitch+(event.key==='ArrowUp'?-.05:event.key==='ArrowDown'?.05:0),-.18,.16);
    }
  });


  let pressure;
  let headRenderer;
  let helmetRenderer;
  let helmetWarmJob=null,helmetWarmAttempted=false,helmetWasRelevant=false;
  function cancelHelmetWarmJob(){if(helmetWarmJob!==null){if(typeof cancelIdleCallback==='function')cancelIdleCallback(helmetWarmJob);helmetWarmJob=null;}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelHelmetWarmJob();});
  addEventListener('pagehide',cancelHelmetWarmJob);
  try {
    pressure = !beforeMode&&!root.classList.contains("site-integrated")&&root.classList.contains("pool-demo")&&getComputedStyle(surface).display==="none"?null:createPressureSurface(surface);window.CoraPerf?.wrapNamed(pressure,"frame","water");
  } catch (error) {
    console.warn('WebGL enhancement unavailable', error);
    root.classList.add('no-webgl');
  }

  let secondaryRenderersReady = false;
  function warmSecondaryRenderers() {
    if (secondaryRenderersReady || root.classList.contains('no-webgl')) return;
    secondaryRenderersReady = true;
    try {
      headRenderer = !beforeMode&&!root.classList.contains("site-integrated")&&root.classList.contains("pool-demo")&&getComputedStyle(head).display==="none"?null:createHead(head);
      // File previews cannot import ES modules or fetch a local GLB. The classic
      // bundle contains the same renderer and exact GLB bytes; HTTP stays native.
      const helmetModule = location.protocol === 'file:' ? new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='./helmet-file.js?v=annotations-1';
        script.onload=()=>resolve(CoraHelmetFile);script.onerror=()=>reject(new Error('Helmet file bundle unavailable'));
        document.head.appendChild(script);
      }) : import('./helmet-v1.js?v=perf-v12-r9');
      helmetModule
        .then(({createHelmetV1}) => createHelmetV1(helmet))
        .then(renderer => { helmetRenderer = renderer;if(helmetWasRelevant&&!beforeMode)renderer.prepareFirstFrame();window.CoraPerf?.wrapNamed(renderer,"frame","helmet");window.CoraPerf?.wrapNamed(renderer,"projectStickers","projection"); })
        .catch(error => {
          helmet.dataset.asset = 'error';
          console.error('Helmet V1 asset unavailable', error);
        });
    } catch (error) {
      console.warn('Secondary WebGL enhancement unavailable', error);
    }
  }

  requestAnimationFrame(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(warmSecondaryRenderers, { timeout: 700 });
    else setTimeout(warmSecondaryRenderers, 80);
  });

  // AP027 r4: avoid observable no-op mutations; compare inline values, not computed style.
  let tickStyleWrites=0,tickStyleSkips=0,lastHeadActive=null,lastHeadReduced=null,lastActiveRenderer=null,lastTickStamp=0;
  function tickStyle(name,value){value=String(value);if(root.style.getPropertyValue(name)!==value){root.style.setProperty(name,value);tickStyleWrites++;}else tickStyleSkips++;}
  function tickClass(name,on){if(root.classList.contains(name)!==on)root.classList.toggle(name,on);}
  document.addEventListener('visibilitychange',()=>{lastTickStamp=0;});
  function tick(now) {
    const frameMetrics=beforeMode?null:{scrollY,innerHeight,innerWidth};
    const perfTickStart=performance.now();
    const tickCpuStart=performance.now(),tickInterval=lastTickStamp&&!document.hidden?now-lastTickStamp:0;lastTickStamp=document.hidden?0:now;
    const dt=Math.min(32,now-lastTime); lastTime=now;
    if(document.hidden){requestAnimationFrame(tick);return;}
    if(!reduced) progress += (targetProgress-progress)*Math.min(1,dt*.0068);
    if(!reduced) obsessionProgress += (targetObsession-obsessionProgress)*Math.min(1,dt*.0064);
    if(reduced) obsessionProgress=1;
    if(!reduced) workProgress += (targetWork-workProgress)*Math.min(1,dt*.0064);
    if(Math.abs(targetWork-workProgress)<.00001)workProgress=targetWork;
    CoraWork.sample(reduced?0:workProgress,workState,{...frameMetrics,dt});
    tickStyle('--work-anchor',workState.anchor.toFixed(5));
    tickStyle('--work-stretch',workState.stretch.toFixed(5));
    tickStyle('--work-flat',workState.flat.toFixed(5));
    tickStyle('--work-exit',workState.exit.toFixed(5));
    tickStyle('--work-copy',workState.copy.toFixed(5));
    tickStyle('--work-title',workState.title.toFixed(5));
    tickStyle('--work-row1',workState.row1.toFixed(5));
    tickStyle('--work-row2',workState.row2.toFixed(5));
    tickStyle('--work-row3',workState.row3.toFixed(5));
    tickStyle('--work-row4',workState.row4.toFixed(5));
    tickClass('work-hold',workState.exit===1&&!reduced);
    tickStyle('--obsession-visibility',workState.exit===1&&!reduced?'hidden':'visible');
    tickStyle('--work-visibility',workState.title>0||reduced?'visible':'hidden');
    const accessible=reduced||workState.row4===1;
    if(accessible!==workAccessible){workAccessible=accessible;work.inert=!accessible;work.setAttribute('aria-hidden',String(!accessible));}
    const portal=smooth(.26,.72,progress);
    const koalaState=CoraKoalaPortal.sequence(progress);
    const portalClip=smooth(.015,.11,koalaState.portal);
    const portalGrowth=smooth(.48,1,koalaState.portal);
    const about=reduced?1:koalaState.ice;
    const aboutText=reduced?1:koalaState.aboutText;
    const prompt=smooth(.72,.96,aboutText);
    const aboutExit=smooth(.08,.50,obsessionProgress);
    const bridge=smooth(.04,.62,obsessionProgress);
    const scene=smooth(.18,.40,obsessionProgress);
    const helmetReveal=smooth(.12,.50,obsessionProgress);
    const settled=smooth(.50,.62,obsessionProgress);
    const headReveal=koalaState.reveal;
    const portalExit=koalaState.exit;
    // Visibility and head drawing share the same geometry-derived owner in both directions.
    const portalOwned = progress < PORTAL_RELEASE_PROGRESS;
    tickClass('portal-done', !portalOwned);
    tickStyle('--p',koalaState.geometryProgress.toFixed(4));
    tickStyle('--portal-p',koalaState.portal.toFixed(4));
    tickStyle('--portal-clip',portalClip.toFixed(4));
    tickStyle('--portal-grow',portalGrowth.toFixed(4));
    tickStyle('--about-p',about.toFixed(4));
    tickStyle('--about-text-p',aboutText.toFixed(4));
    tickStyle('--portal-rim',koalaState.rim.toFixed(4));
    tickStyle('--prompt-p',prompt.toFixed(4));
    tickStyle('--about-exit',aboutExit.toFixed(4));
    tickStyle('--bridge-p',bridge.toFixed(4));
    tickStyle('--helmet-p',helmetReveal.toFixed(4));
    tickStyle('--settled-p',settled.toFixed(4));
    tickStyle('--scene-p',scene.toFixed(4));
    tickStyle('--head-p',headReveal.toFixed(4));
    tickStyle('--koala-visibility',!reduced && headReveal>0 && aboutExit<1?'visible':'hidden');
    tickStyle('--portal-exit',portalExit.toFixed(4));
    const nextPhase=globalThis.CoraPoolSchedule?.phaseText??T(workState.title>.3 ? 'WORK / SELECTED PROJECTS' : scene>.2 ? 'CURRENT OBSESSION / 01' : aboutText>.45 ? 'QUIET / ABOUT' : portal>.22 ? 'O / PORTAL' : 'PORTFOLIO 2026');
    if(phase.textContent!==nextPhase)phase.textContent=nextPhase;

    pointer.active*=.93;
    pointer.speed*=.88;
    velocity*=.88;
    const inputGate=1-smooth(.18,.38,Math.abs(velocity)/40);
    const sceneGate=1-smooth(.62,.83,progress);
    const impulse=(pointer.speed*2.6+.004*pointer.active)*inputGate*sceneGate;
    if(pressure && !reduced && progress<.98 && !document.hidden) pressure.frame(now,impulse,portal);
    const headActive=!reduced && headReveal>0 && aboutExit<1 && !document.hidden;
    if(headRenderer&&(headRenderer!==lastActiveRenderer||headActive!==lastHeadActive||reduced!==lastHeadReduced)){headRenderer.setActive(headActive);lastActiveRenderer=headRenderer;lastHeadActive=headActive;lastHeadReduced=reduced;}
    if(headRenderer && !reduced && headReveal>0 && aboutExit<1 && !document.hidden) headRenderer.frame(now,koalaState,aboutExit);

    const helmetRect=reduced?helmet.getBoundingClientRect():null;
    const helmetRelevant=(globalThis.CoraPoolSchedule?.helmetVisible??true)&&(reduced?(helmetRect.bottom>0 && helmetRect.top<innerHeight):obsessionProgress>.12 && workState.exit<1);
    if(helmetRelevant){helmetWasRelevant=true;cancelHelmetWarmJob();}
    else if(!beforeMode&&!helmetWasRelevant&&!helmetWarmAttempted&&helmetWarmJob===null&&helmetRenderer&&progress>=.985&&obsessionProgress<=.08&&!document.hidden&&typeof requestIdleCallback==='function'){
      helmetWarmJob=requestIdleCallback(deadline=>{
        helmetWarmJob=null;
        if(helmetWasRelevant||document.hidden||progress<.985||obsessionProgress>.08||deadline.timeRemaining()<6)return;
        helmetWarmAttempted=true;helmetRenderer.precompile();
      });
    }
    const helmetActive=!!helmetRenderer && (beforeMode||helmetRenderer.hasSubmittedFrame) && helmetRelevant && (reduced || obsessionProgress>.62) && (reduced || workProgress===0);
    if(helmetReduced!==reduced){endHelmetDrag(true);helmetReduced=reduced;}
    if(!helmetActive){endHelmetDrag(true);if(document.activeElement===helmet)helmet.blur();helmet.classList.remove('keyboard-input');}
    // Suspend, rather than reset, interaction state across WORK. Scroll blends
    // out the saved drag while adding one scroll orbit; reverse restores both.
    if(reduced || workProgress===0)helmetMotion.update(dt,helmetActive,reduced);
    const interactionBlend=smooth(.50,.62,obsessionProgress)*workState.pose;
    helmetYaw=-.52+helmetReveal*.38+helmetMotion.yaw*interactionBlend+workState.orbit*(22*Math.PI/180);
    helmetPitch=-.04+helmetMotion.pitch*interactionBlend-workState.orbit*(5*Math.PI/180);
    if(helmet.classList.contains('ready')!==helmetActive)helmet.classList.toggle('ready',helmetActive);
    const nextHelmetTabIndex=helmetActive?0:-1;if(helmet.tabIndex!==nextHelmetTabIndex)helmet.tabIndex=nextHelmetTabIndex;
    if(helmetRenderer && helmetRelevant && !document.hidden){const submitted=helmetRenderer.frame(now,helmetReveal,helmetYaw,helmetPitch,helmetMotion.visor*interactionBlend,helmetMotion.lightX*interactionBlend,helmetMotion.lightY*interactionBlend,workState.scale);if(submitted!==false)globalThis.CoraPoolSchedule?.didDrawHelmet();}
    helmetAnnotations?.update(helmetActive&&!document.hidden?helmetRenderer?.projectStickers(now):null,now,helmetActive&&!document.hidden,reduced,helmetMotion.dragging);
    CoraWork.render?.(reduced,workState);
    // P04.2: optional WORK note, followed directly by the original poster.
    globalThis.CoraFold?.render(reduced,workState,frameMetrics);
    globalThis.CoraEnding?.render(reduced,workState,frameMetrics);
    globalThis.CoraPoolSchedule?.frame(now);
    globalThis.CoraPoolSchedule?.recordMainTick(performance.now()-tickCpuStart,tickInterval,tickStyleWrites,tickStyleSkips);
    window.CoraPerf?.record("mainTick",performance.now()-perfTickStart);requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
