import * as T from 'three';
import {GLTFLoader} from 'gltf';
import {mergeGeometries} from 'geometry';
const TAU=Math.PI*2,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),polar=(r,a,y)=>V(r*Math.sin(a),y,r*Math.cos(a));
let seed=202612;function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>a+(b-a)*random(),assets={fir:'./assets/8425b1066edfc846863c.webp',helm:'./assets/99798e72321c0e35161e.glb'};
function material(color,metalness=0,roughness=.58){return new T.MeshStandardMaterial({color,metalness,roughness})}
function group(parent){const g=new T.Group();parent.add(g);return g}
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
function tube(parent,pts,width,mat,steps=36){return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts),steps,width,5,false),mat)}
function ring(parent,rad,thick,y,mat){const m=mesh(parent,new T.TorusGeometry(rad,thick,7,110),mat,0,y);m.rotation.x=Math.PI/2;return m}
function cylinder(parent,top,bottom,h,mat,y=0,n=72){return mesh(parent,new T.CylinderGeometry(top,bottom,h,n),mat,0,y)}
function sphere(parent,r,mat,pos,sx=1,sy=1,sz=1){const m=mesh(parent,new T.SphereGeometry(r,20,14),mat);m.position.copy(pos);m.scale.set(sx,sy,sz);return m}
function plate(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex}
// Bake built components into one draw per finish while preserving moving joints.
function batch(parent,skip=new Set()){parent.updateWorldMatrix(true,true);const inv=parent.matrixWorld.clone().invert(),sets=new Map();
 function visit(o){if(skip.has(o))return;if(o.isMesh&&!o.isInstancedMesh&&!Array.isArray(o.material)){const material=o.material;if(!sets.has(material))sets.set(material,[]);sets.get(material).push(o)}else for(const c of o.children.slice())visit(c)}
 parent.children.slice().forEach(visit);for(const [mat,nodes] of sets){if(nodes.length<2)continue;const gs=nodes.map(n=>{let geo=n.geometry.index?n.geometry.toNonIndexed():n.geometry.clone();geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,n.matrixWorld));for(const k of Object.keys(geo.attributes))if(!['normal','position','uv'].includes(k))geo.deleteAttribute(k);return geo});const result=mergeGeometries(gs);if(result){mesh(parent,result,mat);nodes.forEach(n=>n.removeFromParent())}gs.forEach(g=>g.dispose())}}
function studio(renderer){const w=256,h=128,data=new Float32Array(w*h*4);for(let y=0;y<h;y++){for(let x=0;x<w;x++){const u=x/w,v=y/h,i=4*(y*w+x);let rr=.13,gg=.075,bb=.064;for(const [a,b,s,t,col] of [[.22,.66,.055,.23,[5.8,4.9,3.7]],[.68,.6,.035,.19,[2.9,3.4,4.0]],[.91,.80,.16,.045,[2.8,1.7,.8]],[.43,.36,.15,.04,[1.8,1.1,.65]]]){let d=Math.min(Math.abs(u-a),1-Math.abs(u-a));const k=Math.exp(-((d/s)**4+((v-b)/t)**4));rr+=k*col[0];gg+=k*col[1];bb+=k*col[2]}data[i]=rr;data[i+1]=gg;data[i+2]=bb;data[i+3]=1}}
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;const pm=new T.PMREMGenerator(renderer),target=pm.fromEquirectangular(tex);pm.dispose();tex.dispose();return target.texture}
async function start(){
const renderer=new T.WebGLRenderer({canvas:$('#view'),alpha:true,antialias:true,powerPreference:'low-power'});renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
const scene=new T.Scene(),cam=new T.OrthographicCamera(-3,3,3,-3,.1,55);scene.environment=studio(renderer);
const hemi=new T.HemisphereLight(0xfff4dc,0x70535e,1.25);scene.add(hemi);
for(const [c,p,n] of [[0xffe8c2,[-4,7,5],2.55],[0xcee1fc,[3,5,-2],1.7],[0xffcd86,[-2,2,-4],1.75]]){const l=new T.DirectionalLight(c,n);l.position.set(...p);scene.add(l)}
const [firTex,petTextures,model]=await Promise.all([new T.TextureLoader().loadAsync(assets.fir),Promise.all(Object.values(koraArt).map(url=>new T.TextureLoader().loadAsync(url))),new GLTFLoader().loadAsync(assets.helm)]);
for(const t of [firTex,...petTextures]){t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())}
const carousel=group(scene),tree=group(carousel),stand=group(carousel);
const gold=material('#e3b962',.86,.23),oldGold=material('#aa7840',.76,.32),enamel=material('#681b25',.52,.26),blue=material('#254e95',.62,.25),red=material('#8e1f2e',.47,.22),pearl=material('#e8dcc1',.25,.23),thread=material('#a98547',.55,.37),trunk=material('#483724',.02,.84);
const bandMap=plate(2048,192,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#270d14');g.addColorStop(.18,'#7f3340');g.addColorStop(.55,'#551b25');g.addColorStop(.83,'#411520');g.addColorStop(1,'#270e15');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let i=0;i<9500;i++){c.fillStyle=random()>.5?'#ffc7a309':'#220d131a';c.fillRect(random()*w,random()*h,between(1,6),1)}
 c.strokeStyle='#d6af68';c.lineWidth=2;for(let x=0;x<w;x+=64){c.beginPath();c.moveTo(x-32,75);c.bezierCurveTo(x-10,76,x-8,108,x,123);c.bezierCurveTo(x+8,108,x+10,76,x+32,75);c.moveTo(x,48);c.lineTo(x+5,62);c.lineTo(x,74);c.lineTo(x-5,62);c.closePath();c.stroke();c.fillStyle='#e4bf82';c.beginPath();c.arc(x,140,2.4,0,TAU);c.fill()}for(let y of [13,20,162,170])c.fillRect(0,y,w,1.6)});
const engraved=material('#ffffff',.38,.34);engraved.map=bandMap;
const profile=[[0,.09],[1.52,.09],[1.62,.12],[1.66,.16],[1.63,.20],[1.56,.22],[1.55,.43],[1.63,.46],[1.69,.50],[1.67,.55],[1.59,.59],[0,.59]];
mesh(stand,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),128),enamel);
mesh(stand,new T.CylinderGeometry(1.562,1.562,.235,128,1,true),engraved,0,.328);
for(const [r,t,y,m] of [[1.60,.032,.115,oldGold],[1.65,.022,.173,gold],[1.58,.016,.214,gold],[1.57,.015,.451,gold],[1.66,.031,.481,oldGold],[1.69,.021,.523,gold],[1.63,.016,.566,gold]])ring(stand,r,t,y,m);
const tapestry=plate(512,512,(c,w,h)=>{c.fillStyle='#26312c';c.fillRect(0,0,w,h);
 for(let i=0;i<65000;i++){const x=random()*w,y=random()*h;c.strokeStyle=random()>.5?'#99a28c24':'#020e0b34';c.beginPath();c.moveTo(x,y);c.lineTo(x+between(-1,2),y+between(-1,2));c.stroke()}
 for(let i=0;i<4;i++){c.strokeStyle=i%2?'#795f3b':'#a68f60';c.lineWidth=i%2?1:1.6;c.beginPath();c.arc(256,256,243-i*3,0,TAU);c.stroke()}
 for(let i=0;i<72;i++){let a=i*TAU/72;c.save();c.translate(256,256);c.rotate(a);c.fillStyle='#a59065';c.fillRect(-1,223,2,4);c.restore()}});
 const textile=new T.MeshBasicMaterial({map:tapestry,toneMapped:false});
 const stageTop=mesh(stand,new T.CircleGeometry(1.603,120),textile,0,.601);stageTop.rotation.x=-Math.PI/2;
for(let i=0;i<6;i++){const a=i*TAU/6+.3;sphere(stand,.10,oldGold,polar(1.32,a,.091),1.17,.8,1.17)}
for(let i=0;i<128;i++){const a=i*TAU/128;const bead=sphere(stand,.018,gold,polar(1.653,a,.487));bead.scale.y=.9}
const key=group(stand);key.position.set(1.66,.32,.17);let shaft=cylinder(key,.027,.027,.25,oldGold);shaft.rotation.z=Math.PI/2;shaft.position.x=.08;const keyBow=group(key);keyBow.position.x=.23;
for(let s of [-1,1]){const hoop=mesh(keyBow,new T.TorusGeometry(.09,.024,8,24),gold,0,s*.078,0);hoop.scale.x=.85}sphere(keyBow,.043,gold,V());
batch(stand,new Set([key]));batch(keyBow);
const badge=plate(640,144,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#a2783b');g.addColorStop(.35,'#e7c88c');g.addColorStop(.7,'#cba768');g.addColorStop(1,'#916437');c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='#73512a';c.lineWidth=2;c.strokeRect(8,8,w-16,h-16);c.fillStyle='#4d351e';c.font='italic 76px Baskerville, Georgia, serif';c.textAlign='center';c.fillText('Cora',w/2,96);for(let x of [29,w-29]){c.beginPath();c.arc(x,h/2,5,0,TAU);c.fill()}});
const nameplate=mesh(stand,new T.BoxGeometry(.66,.142,.022),[oldGold,oldGold,oldGold,oldGold,new T.MeshBasicMaterial({map:badge}),oldGold],0,.328,1.572);
cylinder(tree,.035,.13,4.35,trunk,2.93,11);
const yBase=.98,high=4.98;
const radius=y=>.075+1.43*Math.pow(clamp((high-y)/(high-yBase),0,1),.76);
const leafMat=new T.MeshBasicMaterial({map:firTex,alphaTest:.39,side:T.DoubleSide,color:'#e1f2e4'});leafMat.alphaToCoverage=true;
const leaf= new T.PlaneGeometry(1,1,3,6);leaf.translate(0,.5,0);const leafPos=leaf.attributes.position;
for(let i=0;i<leafPos.count;i++){const x=leafPos.getX(i),y=leafPos.getY(i);leafPos.setZ(i,-.22*y*(1-y)+.12*Math.abs(x)*Math.sin(y*Math.PI))}leaf.computeVertexNormals();
let needles=[];function branch(r,a,y,width,length,rise,roll,color){const obj=new T.Object3D();obj.position.copy(polar(r,a,y));obj.rotation.order='YXZ';obj.rotation.set(Math.PI/2-rise,a,0,'YXZ');obj.rotateY(roll);obj.scale.set(width,length,length);obj.updateMatrix();needles.push([obj.matrix,color])}
for(let layer=0;layer<21;layer++){const u=layer/20,y=1.03+u*3.83,r=radius(y),count=Math.round(16-8*u),offset=layer*2.399;
 for(let j=0;j<count;j++){const a=j*TAU/count+offset+between(-.09,.09),reach=r*between(.97,1.09),baseY=y+between(-.055,.055);
 const shade=between(.60,1.02)*(.94+.07*Math.cos(a+.8));const color=new T.Color().setRGB(shade*.69,shade*.93,shade*1.03);
 branch(reach*.11,a,baseY,reach*between(.57,.78),reach*.94,between(-.38,.13)+u*.22,between(-.97,.97),color);
 // Secondary tips lean toward the viewer and break the regular tier spacing.
 for(let s of [-1,1]){const yaw=a+s*between(.23,.48);branch(reach*.45,yaw,baseY-.04,reach*.44,reach*.63,between(.20,.87),s*between(.55,1.28),color)}
 }}
for(let i=0;i<19;i++)branch(.02,i*2.4,4.51+i*.020,.24,.40,between(.65,1.38),between(-.8,.8),new T.Color('#bfceb9'));
const foliage=new T.InstancedMesh(leaf,leafMat,needles.length);needles.forEach(([m,c],i)=>{foliage.setMatrixAt(i,m);foliage.setColorAt(i,c)});tree.add(foliage);
const topper=group(tree);topper.position.y=5.17;
function foldedStar(parent,R){const positions=[],colors=[],front=new T.Color(),tints=['#fff3b9','#e4aa46','#ffe091','#bc812e'];for(let face of [1,-1]){for(let i=0;i<10;i++){let a=Math.PI*.5+i*Math.PI/5,b=a+Math.PI/5,r=i%2?R*.43:R,r2=i%2?R:R*.43;positions.push(0,0,face*R*.34,r*Math.cos(a),r*Math.sin(a),0,r2*Math.cos(b),r2*Math.sin(b),0);front.set(tints[(i+(face<0?1:0))%4]);for(let j=0;j<3;j++)colors.push(front.r,front.g,front.b)}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();const mat=material('#ffffff',.50,.28);mat.side=T.DoubleSide;mat.vertexColors=true;return mesh(parent,geo,mat)}
foldedStar(topper,.34);cylinder(tree,.026,.047,.21,oldGold,4.91,14);
const glowTex=plate(128,128,(c,w)=>{const g=c.createRadialGradient(64,64,0,64,64,63);for(const [v,col] of [[0,'#fffff5'],[.06,'#fff1bf'],[.16,'#ffc965cc'],[.40,'#ffaf4946'],[.72,'#ffa24710'],[1,'#ff9f3400']])g.addColorStop(v,col);c.fillStyle=g;c.fillRect(0,0,w,w)});
function halo(parent,pos,size,opacity){const m=new T.SpriteMaterial({map:glowTex,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});const s=new T.Sprite(m);s.position.copy(pos);s.scale.set(size,size,1);parent.add(s);return s}
const starGlow=halo(topper,V(0,0,.075),.97,.34);
function strand(t,shift=0){const a=t*TAU*3.95+.75+shift,y=1.28+3.37*t-.125*Math.cos(a*2.7+.7)*(1-t*.4);return polar(radius(y)*(.98+.028*Math.sin(3*a))+.03,a,y)}
const wirePts=Array.from({length:330},(_,i)=>strand(i/329));tube(tree,wirePts,.009,thread,330);
const lampPos=[],cores=[],beads=[];
for(let i=0;i<148;i++){const q=i/147,P=strand(q);P.y-=.016;lampPos.push(P);cores.push([P,.015+random()*.007])}
const strand2=t=>{const p=strand(t,.65);p.y-=.12*Math.abs(Math.sin(t*Math.PI*12));p.multiply(new T.Vector3(1.025,1,1.025));return p};
tube(tree,Array.from({length:230},(_,i)=>strand2(i/229)),.005,oldGold,230);
for(let i=0;i<275;i++)beads.push([strand2(i/274),i%4?.012:.025]);
function instances(parent,geo,mat,points){let m=new T.InstancedMesh(geo,mat,points.length),tmp=new T.Object3D();points.forEach(([p,s],i)=>{tmp.position.copy(p);tmp.scale.setScalar(s);tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix)});parent.add(m);return m}
instances(tree,new T.SphereGeometry(1,8,6),gold,beads);const coreMat=new T.MeshBasicMaterial({color:'#ffe7a4',toneMapped:false});instances(tree,new T.SphereGeometry(1,8,6),coreMat,cores);
const glGeo=new T.BufferGeometry();glGeo.setAttribute('position',new T.Float32BufferAttribute(lampPos.flatMap(v=>v.toArray()),3));
const lightMat=new T.ShaderMaterial({uniforms:{px:{value:30},t:{value:0},lit:{value:0},wave:{value:0},map:{value:glowTex}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`uniform float px,t,lit,wave; varying float intensity;void main(){float v=.5+.5*sin(position.y*23.+position.x*9.+t*2.);float burst=exp(-pow((position.y-wave)*2.3,2.));float on=wave<0.?lit:lit*(1.-smoothstep(wave-.18,wave+.18,position.y));intensity=.33+on*.64+v*.10+burst*.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=px*(.75+lit*.40+burst*.4+v*.17);}`,fragmentShader:`uniform sampler2D map;varying float intensity;void main(){vec4 s=texture2D(map,gl_PointCoord);gl_FragColor=vec4(s.rgb,s.a*intensity);}`});tree.add(new T.Points(glGeo,lightMat));
// Fluted mouth-blown baubles, wound suspension loops, and enamel ribbon folds.
function bauble(parent,pos,r,mat,variant){const g=group(parent);g.position.copy(pos);const geo=new T.SphereGeometry(r,24,16),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=variant===0?1+.062*Math.cos(Math.atan2(z,x)*12)*Math.sqrt(Math.max(0,1-(y/r)**2)):1;p.setXYZ(i,x*k,y*(variant===0?1.19:1),z*k)}geo.computeVertexNormals();mesh(g,geo,mat);const top=r*(variant===0?1.19:1);cylinder(g,r*.24,r*.31,r*.24,oldGold,top+.005,12);const lp=mesh(g,new T.TorusGeometry(r*.16,.009,4,12),gold,0,top+r*.22);tube(g,[V(0,top+r*.3,0),V(.012,top+.13,-.025)],.006,thread,2);if(variant===2){for(const yy of [-.17,0,.17])ring(g,Math.sqrt(1-yy*yy)*r+.002,.006,yy*r,gold)}}
const locations=[[-1.05,3.62,.12,0],[.82,3.45,.135,2],[-.33,2.82,.17,0],[1.25,2.51,.16,0],[-1.19,1.93,.17,2],[.34,1.65,.18,0],[-.22,4.1,.095,0],[2.2,3.93,.09,2],[2.6,3.06,.14,0],[-2.5,2.15,.17,2],[-1.64,2.85,.13,0],[1.72,1.49,.18,2],[3.05,1.64,.15,0],[.18,3.66,.09,0],[-.60,2.34,.10,0],[2.08,2.28,.12,0],[-2.03,3.49,.10,2],[-2.9,4.25,.08,0],[1.34,4.17,.084,0]];
locations.forEach(([a,y,r,v],i)=>bauble(tree,polar(radius(y)*.985+.05,a,y),r,[gold,red,oldGold,blue,pearl][i%5],v));
const satin=material('#244c99',.31,.39);satin.side=T.DoubleSide;const piping=material('#c3a46a',.54,.35);
function ribbon(parent,points,width,twist=0){const path=new T.CatmullRomCurve3(points),pos=[],uv=[],ix=[],left=[],right=[];for(let i=0;i<=28;i++){const t=i/28,pt=path.getPoint(t),tan=path.getTangent(t),side=V(-tan.y,tan.x,0);if(side.length()<.01)side.set(1,0,0);side.normalize().applyAxisAngle(tan,twist*Math.sin(Math.PI*t));const w=width*(.47+.53*Math.sin(Math.PI*t)**.6);for(let j=0;j<=4;j++){let u=j/4,P=pt.clone().addScaledVector(side,(u-.5)*w);P.z+=Math.sin(u*Math.PI)*w*.085;pos.push(...P.toArray());uv.push(u,t);if(j===0)left.push(P);if(j===4)right.push(P);if(i&&j){let a=i*5+j;ix.push(a-6,a-5,a,a-6,a,a-1)}}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();mesh(parent,geo,satin);for(let edge of [left,right])tube(parent,edge,.0035,piping,24)}
function bow(y,a,s,tilt){const g=group(tree);g.position.copy(polar(radius(y)+.10,a,y));g.rotation.set(0,a,tilt,'YXZ');g.scale.setScalar(s);for(let sign of [-1,1]){ribbon(g,[V(),V(.19*sign,.12,.07),V(.38*sign,.13,-.015),V(.39*sign,-.025,.015),V(.22*sign,-.06,.09),V(0,-.027,.025)],.185,sign*.83);ribbon(g,[V(),V(.09*sign,-.13,.04),V(.15*sign,-.32,.08),V((sign<0?.13:.29)*sign,-.49,0)],.15,sign*1.3)}sphere(g,.07,blue,V(0,0,.052),.9,1,.8)}
bow(4.30,-.46,.69,-.23);bow(3.17,.90,.85,-.19);bow(2.50,-1.02,1.02,.23);bow(1.65,.94,1.0,-.13);bow(2.86,-2.68,.9,.22);bow(1.90,2.68,.93,-.28);bow(3.82,2.15,.68,.19);
const moving=new Set([foliage,topper]);tree.children.filter(o=>o.isInstancedMesh||o.isPoints).forEach(o=>moving.add(o));batch(tree,moving);
function ornament(y,a,r,drop){const g=group(tree);g.position.copy(polar(r,a,y));g.rotation.y=a*.36;const hook=mesh(g,new T.TorusGeometry(.032,.008,6,16),gold,0,drop);tube(g,[V(0,drop+.03,0),V(-.015,drop+.17,-.06)],.006,thread,3);return g}
const helmet=ornament(3.02,-.84,radius(3.02)+.17,.22),helSpin=group(helmet);const helmModel=model.scene;const box=new T.Box3().setFromObject(helmModel),center=box.getCenter(V()),dim=box.getSize(V()),fit=.52/Math.max(dim.x,dim.y,dim.z);helmModel.position.copy(center.multiplyScalar(-fit));helmModel.scale.setScalar(fit);helmModel.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(m?.name?.includes('BLUE')){m.color.set('#244f9b');m.metalness=.72;m.roughness=.22}if(m?.name?.includes('CHROME')){m.metalness=.95;m.roughness=.16}});helSpin.add(helmModel);helSpin.rotation.y=-.65;
const bun=ornament(1.98,.80,radius(1.98)+.15,.20),bamboo=material('#bf8648',.06,.52),bambooHi=material('#e2b978',.11,.41),dough=material('#ffe4bd',.015,.69);
const wicker=plate(384,96,(c,w,h)=>{c.fillStyle='#c3955f';c.fillRect(0,0,w,h);for(let row=0;row<6;row++)for(let col=-1;col<29;col++){let x=(col*16+row%2*8);c.fillStyle=(col+row)%2?'#ba8e61':'#caa375';c.fillRect(x,row*16+1,15,13);c.fillStyle='#a17b50';c.fillRect(x,row*16+14,16,1)}});const weave=material('#fff8df',.08,.55);weave.map=wicker;
cylinder(bun,.226,.211,.143,weave,-.032,40);cylinder(bun,.214,.215,.018,bamboo,.043,40);for(const y of [-.102,-.071,.035,.05])ring(bun,.216,.014,y,bambooHi);
const doughGeo=new T.SphereGeometry(.147,48,24),dp=doughGeo.attributes.position;for(let i=0;i<dp.count;i++){let x=dp.getX(i),y=dp.getY(i),z=dp.getZ(i),u=(y/.147+1)/2,a=Math.atan2(z,x),k=1-.30*Math.pow((1+Math.cos(12*a+u*3.8))/2,2)*u;dp.setXYZ(i,x*k,y*.79+.032*u**4,z*k)}doughGeo.computeVertexNormals();mesh(bun,doughGeo,dough,0,.08,0);
const lid=group(bun);cylinder(lid,.191,.229,.051,weave,.0,40);ring(lid,.221,.012,-.018,bambooHi);ring(lid,.194,.014,.024,bambooHi);sphere(lid,.041,bamboo,V(0,.04,0),1,.65,.72);lid.position.y=.116;batch(bun,new Set([lid]));batch(lid);
const steamMat=new T.SpriteMaterial({map:glowTex,color:0xffeed1,transparent:true,opacity:0,depthWrite:false});const steams=[];for(let i=0;i<9;i++){const sprite=new T.Sprite(steamMat.clone());bun.add(sprite);steams.push(sprite)}
const note=ornament(2.48,.14,radius(2.48)+.19,.185);
const paper=material('#f2d7a5',.04,.60);mesh(note,new T.BoxGeometry(.43,.27,.032),paper);const edge=material('#a78151',.13,.54);
for(const pts of [[[-.204,.12,.021],[0,-.032,.025],[.204,.12,.021]],[[-.2,-.118,.021],[-.06,-.016,.023]],[[.2,-.118,.021],[.06,-.016,.023]]])tube(note,pts.map(p=>V(...p)),.005,edge,10);
const wax=material('#a13539',.25,.30);sphere(note,.040,wax,V(0,-.032,.031),1,.92,.34);const monogram=mesh(note,new T.TorusGeometry(.023,.003,4,16),gold,0,-.032,.048);note.rotation.z=-.13;batch(note);
// Layered relief of the existing portrait; the bell, cap and soft body have separate surfaces.
const pet=group(carousel);pet.position.set(-.96,1.135,1.26);
const portrait=group(pet),layers=[];
portrait.scale.setScalar(1.31);portrait.position.y=.14;
const handLight=group(portrait);handLight.position.set(.071,-.115,.15);
const glassBulb=sphere(handLight,.034,new T.MeshBasicMaterial({color:0xffe4a1,toneMapped:false,transparent:true,depthWrite:false}),V(),.87,1.16,.87);
glassBulb.renderOrder=20;
const bulbHalo=halo(handLight,V(),.26,.61);bulbHalo.renderOrder=21;
const vertex=`
 uniform float breath,lag,look,pitch,layer;
 varying vec2 coord;
 float mound(vec2 q,vec2 c,vec2 r){vec2 d=(q-c)/r;return exp(-dot(d,d)*1.6);}
 void main(){
  coord=uv;vec2 q=vec2(uv.x,1.-uv.y);vec3 p=position;
  float face=mound(q,vec2(.44,.39),vec2(.29,.25));
  float nose=mound(q,vec2(.43,.43),vec2(.11,.125));
  float torso=mound(q,vec2(.398,.69),vec2(.225,.18));
  float head=(1.-smoothstep(.51,.63,q.y));
  float depth=.09*face+.066*nose+.055*torso;
  if(layer>1.5)depth+=.021;
  if(layer>2.5)depth+=.022*mound(q,vec2(.61,.13),vec2(.16,.14));
  p.z+=depth;
  p.x+=depth*look*.15;
  p.y-=depth*pitch*.1;
  p.y+=breath*(.011*torso+.003*head);
  p.x+=breath*torso*(q.x-.40)*.042;
  if(layer>1.5&&layer<2.5){p.y+=.005*lag*torso;p.x+=.002*(lag-breath);}
  if(layer>2.5){float tip=mound(q,vec2(.68,.18),vec2(.10,.11));p.x+=tip*.011*(lag-breath+.20*look);p.y+=tip*.003*lag;}
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
const fragment=`
 uniform sampler2D art;uniform float layer,blink,lamp;
 varying vec2 coord;
 void main(){
  vec4 c=texture2D(art,coord);
  if(layer>.5&&layer<1.5){
   vec2 px=vec2(coord.x*1000.+159.,(1.-coord.y)*1120.+48.);
   vec2 delta=px-(px.x<602.?vec2(492.,459.):vec2(722.,548.));
   float h=(-.342*delta.x+.940*delta.y)/36.;
   c.a*=step(.001,blink)*(1.-smoothstep(blink*2.5-1.30,blink*2.5-1.1,h));
  }
  if(c.a<.003)discard;
  vec2 q=vec2(coord.x,1.-coord.y);
  float warmth=exp(-dot((q-vec2(.61,.54))*vec2(2.8,3.2),(q-vec2(.61,.54))*vec2(2.8,3.2)));
  c.rgb*=mix(vec3(.94,.92,.94),vec3(1.45,1.10,.76),warmth*(.42+.58*lamp));
  gl_FragColor=c;
  #include <colorspace_fragment>
 }`;
['body','eyes','cape','cap'].forEach((name,index)=>{
 const geo=new T.PlaneGeometry(.95,1.065,32,36);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{lamp:{value:0},art:{value:petTextures[index]},layer:{value:index},breath:{value:0},lag:{value:0},blink:{value:0},look:{value:0},pitch:{value:0}},vertexShader:vertex,fragmentShader:fragment,toneMapped:false});
 const part=mesh(portrait,geo,mat);part.renderOrder=15+index;layers.push(part)
});
const carouselQ=new T.Quaternion();
function movePet(t,front){
 if(!pet.visible)return;
 bulbHalo.material.opacity=.53+light*.40;
 const pose=koraPose(t);portrait.quaternion.copy(carousel.getWorldQuaternion(carouselQ).invert()).multiply(cam.quaternion);
 portrait.rotateY(pose.look*.11);portrait.rotateX(pose.pitch*.045);
 for(const part of layers){part.material.depthTest=!front;const u=part.material.uniforms;u.lamp.value=light;u.breath.value=pose.breath;u.lag.value=pose.lag;u.blink.value=pose.blink;u.look.value=pose.look;u.pitch.value=pose.pitch}
}
const petStar=group(carousel);foldedStar(petStar,.082);petStar.position.set(-.60,.88,1.39);
const gifts=group(stand);
 function gift(x,z,w,h,d,a,color){const g=group(gifts);g.position.set(x,.607,z);g.rotation.y=a;
 const wrapping=material(color,.08,.68);const box=mesh(g,new T.BoxGeometry(w,h,d),wrapping,0,h/2);mesh(g,new T.BoxGeometry(w+.014,.034,d+.014),wrapping,0,h-.014);
 mesh(g,new T.BoxGeometry(w*.105,h+.008,d+.012),oldGold,0,h/2);mesh(g,new T.BoxGeometry(w+.012,h+.012,d*.1),gold,0,h/2);
 for(const side of [-1,1])tube(g,[V(0,h+.008,0),V(side*.08,h+.076,.022),V(side*.104,h+.046,-.012),V(0,h+.013,0)],.009,gold,12);
 }
 gift(.63,1.16,.39,.21,.31,-.21,'#6a2433');gift(.95,.90,.25,.29,.24,.17,'#293c52');gift(.35,1.28,.21,.13,.19,.4,'#b6976b');batch(gifts);
 const anchors={helmet,bun,note,pet,star:topper,key};const focusPos={helmet,bun,note,pet};
const motes=210,powder=new Float32Array(motes*3),size=new Float32Array(motes),fall=Array.from({length:motes},(_,i)=>{size[i]=between(.6,2.0);return {a:between(0,TAU),h:between(.8,5.3),r:between(.25,2.5),v:between(.22,1.55),d:between(-.7,.7)}});const powderGeo=new T.BufferGeometry();powderGeo.setAttribute('position',new T.BufferAttribute(powder,3));powderGeo.setAttribute('sz',new T.BufferAttribute(size,1));
const powderMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{px:{value:1},opacity:{value:0},gold:{value:0}},vertexShader:'attribute float sz; uniform float px;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=sz*px;}',fragmentShader:'uniform float opacity,gold;void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.04,1.,d);gl_FragColor=vec4(mix(vec3(1.,.95,.84),vec3(1.,.73,.38),gold),a*opacity);}'});
const dust=new T.Points(powderGeo,powderMat);dust.frustumCulled=false;scene.add(dust);
let width,height,aspect,ratio,last=0,zoom=1,light=0;const centerLook=V(0,2.70,0),temp=V(),world=V();const sizeById={star:.6,pet:.8,bun:.55,helmet:.54,note:.47,key:.4};
function resize(){width=stage.clientWidth;height=stage.clientHeight;if(!width||!height)return;aspect=width/height;ratio=Math.min(devicePixelRatio||1,1.8);renderer.setPixelRatio(ratio);renderer.setSize(width,height,false)}
new ResizeObserver(resize).observe(stage);resize();
const damp=(dt,k)=>motion.matches?1:1-Math.exp(-dt*k);
function render(ms){if(renderer.getContext().isContextLost())return;const t=ms/1000,dt=Math.min(.45,Math.max(0,t-last));last=t;if(document.hidden){requestAnimationFrame(render);return}
 if(state.music&&!state.focus&&!state.dragged&&!motion.matches)state.goal+=dt*.105;
 state.angle+=(state.goal-state.angle)*damp(dt,8);carousel.rotation.y=state.angle;
 const isolated=state.focus;stand.visible=!isolated;
 for(const o of tree.children)o.visible=!isolated||o===focusPos[isolated];
 pet.visible=!isolated||isolated==='pet';petStar.visible=pet.visible;

 const shakeAge=t-state.snowAt,shake=shakeAge>=0&&shakeAge<2&&!motion.matches?Math.sin(shakeAge*17)*Math.exp(-shakeAge*2.8):0;tree.rotation.z=.065*shake;tree.rotation.x=.023*shake;
 keyBow.rotation.x=state.music&&!motion.matches?t*2.1:0;
 const action=t-state.actionAt,phase=clamp(action/2.5,0,1);helSpin.rotation.y=-.65+(state.focus==='helmet'&&!motion.matches?TAU*(1-(1-phase)**3):0);
 const bunOpen=state.focus==='bun'?(motion.matches?1:Math.sin(Math.min(1,action/.78)*Math.PI/2)) : 0;
 const bob=motion.matches?0:Math.sin(t*1.8)*.015;lid.position.set(.13*bunOpen,.116+(.32+bob)*bunOpen,-.035*bunOpen);lid.rotation.z=-.30*bunOpen;
 for(let i=0;i<steams.length;i++){const u=(t*.53+i/steams.length)%1,s=steams[i];s.visible=bunOpen>.25&&!motion.matches;if(s.visible){s.position.set(Math.sin(u*8+i)*.05,.18+u*.33,.047);s.scale.set(.07+u*.12,.10+u*.18,1);s.material.opacity=.20*Math.sin(u*Math.PI)}}
 petStar.position.y=.88+(state.focus==='pet'?(motion.matches?.36:.50*Math.sin(Math.min(action/2.2,1)*Math.PI)) : 0);petStar.rotation.y=state.focus==='pet'&&!motion.matches?t*1.4:0;
 light+=((state.lit?1:0)-light)*damp(dt,2.9);const lightAge=t-state.lightAt;lightMat.uniforms.t.value=motion.matches?0:t;lightMat.uniforms.lit.value=light;lightMat.uniforms.wave.value=state.lit&&lightAge<1.55&&!motion.matches?.65+lightAge*3.3:-9;
 const starLevel=light*(state.lit&&!motion.matches?clamp((lightAge-1.18)/.34,0,1):1);
 starGlow.material.opacity=.22+starLevel*.64;starGlow.scale.setScalar(.78+starLevel*.5);
 const snow=shakeAge<4.3,burst=state.lit&&lightAge<3.1;dust.visible=(snow||burst)&&!motion.matches;
 if(dust.visible){let age=snow?shakeAge:lightAge;powderMat.uniforms.opacity.value=(snow?.85:.92)*(1-clamp((age-(snow?2.5:1.7))/(snow?1.8:1.4),0,1));powderMat.uniforms.gold.value=snow?0:1;for(let i=0;i<motes;i++){const f=fall[i],a=snow?f.a+age*.12:f.a+age*(.69+f.v*.3);const r=snow?f.r:radius(f.h)+.10+age*.14;powder[i*3]=Math.sin(a)*r+Math.sin(age*2+f.a)*.1;powder[i*3+1]=snow?f.h-age*f.v+.07*Math.sin(age+f.a):f.h+age*.36;powder[i*3+2]=Math.cos(a)*r+.12}powderGeo.attributes.position.needsUpdate=true}
 carousel.updateMatrixWorld(true);let targetZoom=1;temp.set(0,2.70,0);if(state.focus){focusPos[state.focus].getWorldPosition(temp);targetZoom=state.focus==='pet'?3.35:6.45;temp.y+=state.focus==='bun'?.10:0}
 const half=Math.max(2.96,2.14/aspect);zoom+=(targetZoom-zoom)*damp(dt,4);centerLook.lerp(temp,damp(dt,4));cam.left=-half*aspect/zoom;cam.right=-cam.left;cam.top=half/zoom;cam.bottom=-cam.top;cam.position.copy(centerLook).add(V(0,2.05,12));cam.lookAt(centerLook);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 windowSet.draw(t,height/(half*2),state.angle);
 const worldPx=height/(half*2)*zoom;lightMat.uniforms.px.value=Math.min(95,.23*worldPx*ratio);powderMat.uniforms.px.value=ratio*(1+zoom*.3);
 for(const [id,obj] of Object.entries(anchors)){obj.getWorldPosition(world);if(id==='key')world.x+=.07;let front=world.z>-.04||id==='star'||id==='key';world.project(cam);const x=(world.x+1)*width/2,y=(1-world.y)*height/2;placeHit(id,x,y,Math.max(34,worldPx*sizeById[id]),front&&(!state.focus||state.focus===id)&&x>8&&x<width-8&&y>8&&y<height-8)}
 movePet(t,isolated==='pet'||pet.getWorldPosition(world).z>=.68);
 renderer.render(scene,cam);
 if(flat){
  flat=false;state.ready=true;$('#view').hidden=false;backCanvas.hidden=true;
  document.body.dataset.render='webgl';
 }
 requestAnimationFrame(render)}
requestAnimationFrame(render);
}
start().catch(err=>{console.warn('Miniature renderer:',err.message);window.startFallback()});
