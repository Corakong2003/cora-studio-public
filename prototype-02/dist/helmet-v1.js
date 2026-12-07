import * as T from './vendor/three.module.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { createVisorReflectionTracker } from './visor-reflection.js?v=p032';
import { bindHelmetV1 } from './helmet-v1-binding.js?v=p02d2';
import {loadHelmetStickers,attachHelmetStickers} from './helmet-stickers.js';
import {createStickerProjection} from './helmet-sticker-projection.js?v=perf-v12-r2';

export function createHelmetPicker(canvas, scene, camera, meshes, visor) {
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),hits=[];
  return function pick(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    pointer.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2);
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer,camera);hits.length=0;
    raycaster.intersectObjects(meshes,false,hits);
    const hit=hits[0];
    return hit ? (hit.object===visor?'visor':'shell') : null;
  };
}

// A render target's pixels must be rebaked after WebGL context restoration.
function createStudioEnvironment(renderer) {
  const studio = new T.Scene();
  studio.background = new T.Color(.75,.75,.75);
  const gradient = document.createElement('canvas');
  gradient.width=256; gradient.height=16;
  const ctx=gradient.getContext('2d'), ramp=ctx.createLinearGradient(0,0,256,0);
  for(const [p,v] of [[0,0],[.16,.22],[.40,.90],[.5,1],[.65,.78],[.86,.18],[1,0]])ramp.addColorStop(p,`rgb(${v*255},${v*255},${v*255})`);
  ctx.fillStyle=ramp;ctx.fillRect(0,0,256,16);
  const texture=new T.CanvasTexture(gradient);texture.colorSpace=T.SRGBColorSpace;
  function card(x,y,z,w,h,k,soft=true,cool=false){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(k*(cool?.88:1),k*(cool?.94:1),k),side:T.DoubleSide,map:soft?texture:null}));
    mesh.position.set(x,y,z);mesh.lookAt(0,0,0);studio.add(mesh);
  }
  // Approved V1 lookdev environment, baked once rather than rebuilt per frame.
  card(-1.5,2,2.3,1.10,4,5.4,true,true);card(-1.5,3,-2.3,.65,5,5.8,true,true);
  card(1.8,1,-1,.50,3,2.3);card(1.7,.7,1.4,1.5,3,.7,false);card(0,-2,0,5,5,.22,false);
  const clipping=renderer.clippingPlanes;renderer.clippingPlanes=[];
  const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromScene(studio,.04);
  renderer.clippingPlanes=clipping;
  pmrem.dispose();studio.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});texture.dispose();
  return environment;
}

// Rendering adapter only. P02B remains the sole input, inertia and visor clock.
export async function createHelmetV1(canvas, { assetURL = new URL('./assets/p02d/cora-helmet-v1.glb', import.meta.url).href, stickerAssets } = {}) {
  const beforeMode=new URLSearchParams(location.search).has('before'),firstWaitDisabled=new URLSearchParams(location.search).has('legacy-first');
  const gltf = await new GLTFLoader().loadAsync(assetURL);
  const stickerData=await loadHelmetStickers(stickerAssets);
  const resourcesReadyAt=performance.now();
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-.3,.3,.215,-.215,.01,10);
  camera.position.set(0,0,1.2);
  let environment=createStudioEnvironment(renderer);
  scene.environment=environment.texture;
  const binding=bindHelmetV1(gltf,{environmentMap:environment.texture});
  const orientation=new T.Group();orientation.name='HELMET_DRAG_ROOT';
  // Metre-scale camera framing preserves the existing canvas/layout.
  orientation.position.set(.058,.007,0);orientation.scale.setScalar(.94);orientation.add(binding.root);scene.add(orientation);
  const key=new T.DirectionalLight(0xffffff,.10),fill=new T.DirectionalLight(0xffffff,.35);
  const ambient=new T.HemisphereLight(0xffffff,0xaabaff,.38),rim=new T.DirectionalLight(0xbdeaff,.46);
  fill.position.set(1,.25,1);rim.position.set(1.2,.85,-1);scene.add(key,fill,ambient,rim);
  // Grounding is outside the authored GLB and shares this renderer. Two offset
  // soft lobes avoid a hard ellipse; no texture, shadow map or extra pass.
  const shadowMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{strength:{value:0}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float strength;void main(){
      vec2 p=(vUv-.5)*2.;
      float a=exp(-5.*dot(p*vec2(1.,1.3),p*vec2(1.,1.3)));
      vec2 q=(p-vec2(.22,.04))*vec2(1.2,1.8);
      float b=exp(-4.*dot(q,q));
      float edge=1.-smoothstep(.72,1.,max(abs(p.x),abs(p.y)));
      gl_FragColor=vec4(.18,.19,.21,(a*.65+b*.35)*strength*edge);
    }`});
  const shadow=new T.Mesh(new T.PlaneGeometry(.30,.024),shadowMaterial);
  shadow.position.set(.054,-.166,-.3);scene.add(shadow);
  const materials=new Set(),meshes=[];
  binding.root.traverse(o=>{if(o.isMesh){meshes.push(o);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
  const pickMesh=createHelmetPicker(canvas,scene,camera,meshes,binding.visor);
  // Decals share the existing light/context lifecycle, but never intercept picks.
  const stickers=attachHelmetStickers(binding,environment.texture,stickerData);
  for(const material of stickers.materials)materials.add(material);
  const stickerProjection=createStickerProjection(stickers,meshes,camera);
  let width=0,height=0,dpr=0,disposed=false,contextLost=false,environmentNeedsRestore=false,sizeDirty=true;
  const markSize=()=>{sizeDirty=true;};
  const sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(markSize):null;
  sizeObserver?.observe(canvas);addEventListener('resize',markSize,{passive:true});
  const warm={assetReadyAt:resourcesReadyAt,rendererReadyAt:performance.now(),firstRequestAt:null,firstSubmissionAt:null,state:'idle',supported:null,emptyMs:0,compileStartMs:0,readyMs:0,emptyDrawCalls:null,clipCounts:[],programIDs:[],firstFrames:[]};
  let warmTimer=null,warmSettle=null,warmStart=0,realDraws=0,warmTimeout=2000,firstPrepareRequested=false;
  const programIDs=()=>renderer.info.programs.map(p=>p.id);
  const publishWarm=()=>{if(window.CoraPerf)canvas.dataset.helmetWarm=JSON.stringify(warm);};
  function cancelPrecompile(reason='cancelled'){
    if(warmTimer!==null){clearTimeout(warmTimer);warmTimer=null;}
    if(warmSettle){const settle=warmSettle;warmSettle=null;warm.state=reason;settle(false);publishWarm();}
  }
  function precompile(timeoutMs=2000){
    warmTimeout=timeoutMs;
    if(beforeMode||disposed||contextLost||realDraws||warm.state!=='idle')return Promise.resolve(false);
    warm.supported=renderer.extensions.has('KHR_parallel_shader_compile');
    if(!warm.supported){warm.state='unsupported';publishWarm();return Promise.resolve(false);}
    if(renderer.getRenderTarget()!==null){warm.state='nondefault-target';publishWarm();return Promise.resolve(false);}
    warmStart=performance.now();warm.prepStartAt=warmStart;warm.state='starting';
    try{
      // The empty default-target render initializes this installed Three's
      // global clipping count. It does not draw or upload the Helmet model.
      const empty=new T.Scene(),start=performance.now();renderer.render(empty,camera);
      warm.emptyMs=performance.now()-start;warm.emptyDrawCalls=renderer.info.render.calls;
      const compileAt=performance.now(),compiled=renderer.compile(scene,camera);
      warm.compileStartMs=performance.now()-compileAt;
      const programs=[...new Set([...compiled].map(m=>renderer.properties.get(m).currentProgram))];
      warm.clipCounts=[...new Set([...compiled].map(m=>renderer.properties.get(m).numClippingPlanes))];
      warm.programIDs=programIDs();
      if(warm.clipCounts.some(v=>v!==1)||programs.some(p=>!p)){warm.state='variant-mismatch';publishWarm();return Promise.resolve(false);}
      warm.state='compiling';publishWarm();
      return new Promise(resolve=>{
        warmSettle=resolve;
        function poll(){
          warmTimer=null;
          if(disposed||contextLost||realDraws){cancelPrecompile('visible-or-lifecycle-fallback');return;}
          if(performance.now()-warmStart>warmTimeout){cancelPrecompile('timeout-fallback');return;}
          try{
            if(programs.every(p=>p.isReady())){warm.state='ready';warm.readyMs=performance.now()-warmStart;const settle=warmSettle;warmSettle=null;settle(true);publishWarm();return;}
          }catch(error){warm.error=String(error);cancelPrecompile('compile-error-fallback');return;}
          warmTimer=setTimeout(poll,10);
        }
        poll();
      });
    }catch(error){warm.error=String(error);warm.state='start-error-fallback';publishWarm();return Promise.resolve(false);}
  }
  const onLost=()=>{contextLost=true;cancelPrecompile('context-lost-fallback');};
  const onRestored=()=>{contextLost=false;environmentNeedsRestore=true;};
  canvas.addEventListener('webglcontextlost',onLost);
  canvas.addEventListener('webglcontextrestored',onRestored);
  const revealPlane=new T.Plane(new T.Vector3(0,1,0),1);
  renderer.clippingPlanes=[revealPlane];
  function prepareFirstFrame(){
    if(realDraws||beforeMode||firstWaitDisabled||firstPrepareRequested||disposed||contextLost)return;
    firstPrepareRequested=true;warm.firstRequestAt=performance.now();
    if(warm.state==='idle')precompile(80);
    else if(warm.state==='compiling')warmTimeout=Math.min(warmTimeout,performance.now()-warmStart+80);
  }
  function resize(){
    const ratioNow=Math.min(devicePixelRatio,1.35);
    if(!beforeMode&&!sizeDirty&&width&&height&&ratioNow===dpr)return true;
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,1.35);
    if(!w||!h)return false;
    if(w!==width||h!==height||ratio!==dpr){
      width=w;height=h;dpr=ratio;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      // Extend the desktop drawing surface to the stage edge without changing
      // established pixel scale/center. The narrow-screen framing is retained.
      const halfHeight=innerWidth>720?.215/.88:.215;
      camera.top=halfHeight;camera.bottom=-halfHeight;
      camera.left=-halfHeight*w/h;camera.right=-camera.left;camera.updateProjectionMatrix();
    }
    sizeDirty=false;return true;
  }
  function frame(time,reveal,yaw,pitch,visor,lightX,lightY,exitScale=1){
    const warmFrameAt=realDraws<2?performance.now():0;
    if(disposed||contextLost)return false;
    if(!realDraws){
      if(warm.firstRequestAt===null)warm.firstRequestAt=warmFrameAt;
      prepareFirstFrame();
      if(warm.state==='compiling'||warm.state==='starting')return false;
    }
    if(!resize())return false;
    if(environmentNeedsRestore){
      environment.dispose();environment=createStudioEnvironment(renderer);
      scene.environment=environment.texture;
      for(const m of materials)if(m.envMap){m.envMap=environment.texture;m.needsUpdate=true;}
      environmentNeedsRestore=false;
    }
    // The caller composes drag + scroll orbit once. This root applies it once.
    orientation.position.y=.007-(1-reveal)*.42;
    orientation.scale.setScalar(.94*exitScale);
    orientation.rotation.set(pitch+.15,yaw-.62,0,'YXZ');
    binding.setVisorProgress(visor);
    // Derive from current pose/reveal only, so reverse entry has no history.
    shadow.position.x=.054+(yaw+.14)*.014;
    shadow.scale.set((1-Math.abs(yaw+.14)*.10)*exitScale,exitScale,1);
    shadow.position.y=.007+(-.166-.007)*exitScale;
    shadow.rotation.z=(yaw+.14)*.06;
    shadowMaterial.uniforms.strength.value=.085*Math.max(0,Math.min(1,(reveal-.85)/.15));
    // Explicit environment maps need their own rotation; the model stays still.
    scene.environmentRotation.set(lightY*.16,lightX*.38,0);
    for(const m of materials)m.envMapRotation.copy(scene.environmentRotation);
    key.position.set(-1.25+lightX*.8,1.7+lightY*.5,1.25);
    revealPlane.constant=.42;
    if(realDraws===0){if(warm.state==='idle')warm.state='no-idle-window-fallback';cancelPrecompile('first-visible-fallback');}
    renderer.render(scene,camera);realDraws++;if(realDraws===1)warm.firstSubmissionAt=performance.now();
    if(realDraws<=2){const ids=programIDs();warm.firstFrames.push({index:realDraws,at:warmFrameAt,cost:performance.now()-warmFrameAt,programIDs:ids,newProgramIDs:ids.filter(id=>!warm.programIDs.includes(id)),clipCounts:[...new Set([...materials].map(m=>renderer.properties.get(m).numClippingPlanes))]});publishWarm();}return true;
  }
  // P03.2: carry the existing right-side studio glint through the orbit.
  // Follow its reflected environment direction over the real visor normals.
  const anchorA=new T.Vector3(),anchorB=new T.Vector3();
  const reflection=createVisorReflectionTracker(binding.visor);
  const anchorResult={x:0,y:0,width:0,height:0,angle:0};
  function reflectionAnchor(track=true){
    if(!track)return anchorResult;
    if(!width)return null;
    reflection.sample(anchorA,anchorB,scene.environmentRotation);
    binding.visor.localToWorld(anchorA).project(camera);
    binding.visor.localToWorld(anchorB).project(camera);
    const ax=(anchorA.x+1)*width*.5,ay=(1-anchorA.y)*height*.5;
    const bx=(anchorB.x+1)*width*.5,by=(1-anchorB.y)*height*.5;
    anchorResult.x=canvas.offsetLeft+bx;anchorResult.y=canvas.offsetTop+by;
    anchorResult.width=Math.hypot(bx-ax,by-ay);anchorResult.height=5*height/740;
    anchorResult.angle=Math.atan2(by-ay,bx-ax);
    return anchorResult;
  }
  function pick(clientX,clientY){
    if(disposed||!width)return null;
    return pickMesh(clientX,clientY);
  }
  canvas.dataset.asset='helmet-v1';
  return {frame,pick,reflectionAnchor,precompile,prepareFirstFrame,cancelPrecompile,get hasSubmittedFrame(){return realDraws>0;},projectStickers(time){return !disposed&&realDraws>0&&width?stickerProjection.sample(width,height,time):null;},inspect(){return {
    warm:{...warm},triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,
    geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
    pivot:binding.pivot.rotation.x,root:orientation.rotation.toArray(),dpr,
    stickerMeshes:stickers.meshes.length,stickerMaterials:stickers.materials.length,
    helmetMaterials:materials.size,stickerParents:stickers.meshes.map(m=>[m.name,m.parent.name])
  };},dispose(){disposed=true;cancelPrecompile('disposed-fallback');sizeObserver?.disconnect();removeEventListener("resize",markSize);canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);shadow.geometry.dispose();shadowMaterial.dispose();stickers.dispose();binding.dispose();environment.dispose();renderer.dispose();}};
}
