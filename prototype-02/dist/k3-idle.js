/* AP-017 v1: 1x / 1.4x displacement comparison; immutable K3 plus generated eyelids, confined to two eye regions. */
window.createK3Idle=function(image,closed){
 const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
 if(!gl)throw Error('K3 idle requires local WebGL');
 const vs='attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.0)*.5,(1.0-p.y)*.5);gl_Position=vec4(p,0.,1.);}';
 const fs=`precision highp float;varying vec2 uv;uniform sampler2D source;uniform sampler2D closedEyes;uniform vec4 motion;uniform float amplitudeGain;
 float bell(vec2 q,vec2 c,vec2 r){float d=length((q-c)/r);return 1.-smoothstep(.28,1.,d);}
 vec2 rot(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
 vec4 eyelid(vec4 base,vec2 q,vec2 center,vec2 radius,float angle,float blink){
  vec2 pos=rot(q*vec2(1278.,1230.)-center,-angle)/radius;
  float feather=1.-smoothstep(.72,1.,length(pos));
  float edge=mix(-1.15,1.15,blink);
  float cover=(1.-smoothstep(edge-.08,edge+.08,pos.y))*feather*step(.001,blink);
  // Only sample the aligned generated eyelid inside this finite oval.
  vec4 candidate=texture2D(closedEyes,q);
  candidate.a=base.a; // retain original transparency, including engineering limitations
  return mix(base,candidate,cover);
 }
 void main(){vec2 q=uv;
  // Chest-only respiration. Face/contact and feet remain outside its support.
  float b=bell(q,vec2(.425,.725),vec2(.18,.16))*smoothstep(.55,.64,q.y)*(1.-smoothstep(.78,.82,q.y));
  float contact=1.-bell(q,vec2(.565,.59),vec2(.12,.16));b*=contact;
  vec2 rest=q;
  q.x=.44+(q.x-.44)/(1.+.03*b*motion.x);
  q.y+=.0024*b*motion.x;
  if(amplitudeGain>1.)q=rest+(q-rest)*amplitudeGain;
  // Compact smooth ear support, zero at root/face; never independent cut-out layers.
  float le=bell(q,vec2(.285,.205),vec2(.19,.185))*(1.-smoothstep(.30,.34,q.x));
  float re=bell(q,vec2(.81,.388),vec2(.16,.19))*smoothstep(.66,.74,q.x);
  vec2 lp=vec2(.38,.325),rp=vec2(.685,.435);
  q+=vec2(-.002,.0105)*le*motion.z*amplitudeGain;
  q+=vec2(.002,.0105)*re*motion.w*amplitudeGain;
  vec4 color=texture2D(source,q);
  color=eyelid(color,q,vec2(492.,459.),vec2(49.,39.),.35,motion.y);
  color=eyelid(color,q,vec2(722.,548.),vec2(50.,39.),.35,motion.y);
  gl_FragColor=color;
 }`;
 function shader(type,s){const v=gl.createShader(type);gl.shaderSource(v,s);gl.compileShader(v);if(!gl.getShaderParameter(v,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(v));return v}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
 [image,closed].forEach((img,i)=>{const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.uniform1i(gl.getUniformLocation(program,i?'closedEyes':'source'),i)});
 const uniform=gl.getUniformLocation(program,'motion'),amplitudeUniform=gl.getUniformLocation(program,'amplitudeGain');let amplitudeGain=1.4;
 const values={breath:0,blink:0,earL:0,earR:0,gain:1},enabled={breath:true,blink:true,ear:true};let paused=false,reduced=false,staticMode=false,moving=false,lastMoving=-1,test=null,lastOutput=null;const events=[];
 const master=gsap.timeline({repeat:-1,defaults:{ease:'sine.inOut'}}).to(values,{breath:1,duration:2.8}).to(values,{breath:0,duration:3.2});
 function addBlink(tl,at){return tl.call(()=>events.push({type:'blink',at:performance.now(),duration:.345}),null,at).to(values,{blink:1,duration:.10,ease:'power1.in'},at).to(values,{blink:1,duration:.075}).to(values,{blink:0,duration:.17,ease:'power1.out'})}
 function addEar(tl,key,at){return tl.call(()=>events.push({type:key,at:performance.now(),duration:.8}),null,at).to(values,{[key]:1,duration:.28,ease:'power2.out'},at).to(values,{[key]:-.08,duration:.18,ease:'sine.inOut'}).to(values,{[key]:0,duration:.34,ease:'sine.out'})}
 const blinkLoop=gsap.timeline({repeat:-1});[1.35,5.6,9.8,10.35].forEach(at=>addBlink(blinkLoop,at));blinkLoop.to(values,{blink:0,duration:2.4});
 const earLoop=gsap.timeline({repeat:-1});addEar(earLoop,'earL',12);addEar(earLoop,'earR',32);earLoop.to(values,{earR:0,duration:11.2});
 let blinkTL=null,earTL=null,gainTween=null;
 function blink(){if(paused||reduced||staticMode||!enabled.blink)return;blinkTL?.kill();blinkLoop.pause();values.blink=0;blinkTL=addBlink(gsap.timeline({onComplete(){blinkTL=null;blinkLoop.restart();syncPause()}}),0)}
 function ear(){if(paused||reduced||staticMode||!enabled.ear)return;earTL?.kill();earLoop.pause();values.earL=values.earR=0;earTL=addEar(gsap.timeline({onComplete(){earTL=null;earLoop.restart();syncPause()}}),'earL',0)}
 function syncPause(){const freeze=paused||reduced||staticMode||document.hidden;for(const x of[master,blinkTL,earTL,gainTween])x?.paused(freeze);blinkLoop.paused(freeze||!enabled.blink||!!blinkTL||!!test);earLoop.paused(freeze||!enabled.ear||!!earTL||!!test)}
 function render(options={}){reduced=!!options.reduced;moving=!!options.moving;if(lastMoving!==moving){gainTween?.kill();gainTween=gsap.to(values,{gain:moving?0:1,duration:moving?.2:.65,ease:'sine.inOut'});lastMoving=moving;syncPause()}
  if(reduced||staticMode){lastOutput={breath:0,blink:0,earL:0,earR:0};return image}
  const m=test||{breath:enabled.breath?values.breath*values.gain:0,blink:enabled.blink?values.blink:0,earL:enabled.ear?values.earL*values.gain:0,earR:enabled.ear?values.earR*values.gain:0};lastOutput={...m};
  if(Object.values(m).every(v=>Math.abs(v)<1e-7))return image;
  gl.viewport(0,0,canvas.width,canvas.height);gl.uniform4f(uniform,m.breath||0,m.blink||0,m.earL||0,m.earR||0);gl.uniform1f(amplitudeUniform,amplitudeGain);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,6);return canvas;
 }
 addEventListener('visibilitychange',syncPause);
 const api={render,blink,ear,intensity(v){amplitudeGain=v===1?1:1.4},breathOnce(){if(paused||reduced||staticMode)return;master.restart()},toggle(name,v){enabled[name]=v;if(name==='blink'&&!v){blinkTL?.kill();blinkTL=null;values.blink=0}if(name==='ear'&&!v){earTL?.kill();earTL=null;values.earL=values.earR=0}syncPause()},pause(v){paused=v;syncPause()},static(v){staticMode=v;syncPause()},reduce(v){reduced=v;syncPause()},test(m){test=m;syncPause()},get state(){return{gsap:gsap.version,displacementMultiplier:amplitudeGain,paused,reduced,staticMode,moving,values:{breath:values.breath,blink:values.blink,earL:values.earL,earR:values.earR,gain:values.gain},output:lastOutput,enabled:{...enabled},clock:master.totalTime(),events:[...events],eyeCenters:[[492,459],[722,548]],angle:.35,eyeRadii:[[49,39],[50,39]],timing:{breath:[2.8,3.2],blink:[.10,.075,.17],blinkOnsets:[1.35,5.6,9.8,10.35],earOnsets:[12,32],earCycle:44},amplitude:{chest:.03,ear:.0105}}},get canvas(){return canvas}};return api;
};
