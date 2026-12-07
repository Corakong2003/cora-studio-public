/* AP-053/AP-054: local scene atlas renderer. Original artwork remains immutable. */
(function(host){'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
 const bump=(x,y,cx,cy,rx,ry)=>{const d=((x-cx)/rx)**2+((y-cy)/ry)**2;return d>=1?0:(1-d)**2;};
 const FEED_MS=4200,PET_DWELL=450,PET_STROKE=8;
 function feedProgress(ms){const lift=smooth((ms-250)/450),bites=[1300,1800,2300].reduce((n,a)=>n+smooth((ms-a)/280),0);return {stage:ms<250?'notice':ms<700?'receive':ms<1100?'lift':ms<2900?'chew':ms<3600?'pleased':'return',lift,bites,scale:Math.max(.06,1-bites*.31),opacity:1-smooth((ms-2700)/200),chew:ms>=1100&&ms<2900?Math.sin((ms-1100)/1800*Math.PI*3)**2:0,blend:1,handY:0,returning:ms>=3600};}
 function christmasFeedFrame(ms,g,origin,reduced=false){
  const progress=feedProgress(ms);
  const approach=reduced?Number(ms>=300):smooth((ms-300)/600);
  const point=origin.map((value,i)=>value+(g.grip[i]-value)*approach);
  return {...progress,point,approach,eyeOpen:reduced?1:smooth(ms/340),glance:smooth((ms-90)/220)*(1-smooth((ms-1460)/300)),scale:reduced?1-Math.floor(progress.bites)*.31:progress.scale};
 }
 function napFrame(mix){mix=clamp(mix);return {frame:mix<.5?'awake':'nap',opacity:smooth(Math.abs(2*mix-1))};}
 // Coordinates come from the approved 1536×1024 stills, at half scale.
 // The gaming source already contains the 44px move. The 22 scene units are applied here only.
 const gamingShift=22;
 const christmasGeometry={
  work:{
   chewPoint:[400,188],head:[400,133,87,82],hat:[397,52,58,42],mouth:[402,188,16,7],mouthReach:[15,8,8],grip:[394,216],foodRadius:26,leaf:[265,276],
   can:[676,431],napHead:[383,204],floorDrop:[673,463],lamp:[578,250,26,31],
   eyes:[[359,150,12,9],[438,152,11,8]],hands:[[330,262],[460,260]],
   floorContour:[[0,324],[144,324],[144,309],[622,309],[622,320],[768,320],[768,512],[0,512]],
   floorObstacles:[
    [[151,267],[618,267],[618,319],[151,337]],
    [[161,318],[219,318],[219,476],[196,476],[196,448],[161,448]],
    [[530,317],[606,317],[605,473],[579,473],[579,436],[530,436]],
    [[250,321],[476,321],[462,367],[385,388],[386,405],[470,418],[471,452],[449,456],[374,432],[376,461],[351,465],[343,433],[284,448],[263,456],[258,433],[274,415],[347,402],[347,380],[258,367]]
   ]
  },
  gaming:{
   chewPoint:[394,202],head:[391,128+gamingShift,89,77],hat:[397,58,61,41],
   mouth:[394,201,16,7],mouthReach:[15,8,8],grip:[393,235],foodRadius:25,leaf:[230,331],
   can:[683,430],floorDrop:[681,463],lamp:[78,25,20,20],
   eyes:[[358,150+gamingShift,12,10],[428,152+gamingShift,11,10]],hands:[[351,292],[433,292]],
   floorContour:[[0,324],[143,324],[143,429],[155,429],[155,461],[174,461],[183,429],[601,429],[610,462],[626,462],[626,425],[645,425],[645,320],[768,320],[768,512],[0,512]],
   floorObstacles:[
    [[136,294],[172,261],[186,212],[580,212],[587,257],[639,281],[646,345],[641,423],[619,428],[626,461],[609,463],[601,429],[184,429],[173,461],[153,463],[158,427],[141,423]]
   ]
  },
  sleep:{
   head:[311,235,98,82],hat:[124,316,55,36],mouth:[331,279,16,7],
   grip:[320,312],leaf:[127,333],can:[680,485],floorDrop:[685,491],lamp:[46,285,29,34],
   floorContour:[],floorObstacles:[]
  }
 };
 function geometry(phase,theme='daily'){if(theme==='christmas')return christmasGeometry[phase];const seasonal=theme==='halloween';return {floorContour:phase==='work'?[[0,341],[181,341],[181,300],[689,300],[689,341],[768,341],[768,513],[0,513]]:[[0,341],[78,341],[78,453],[698,453],[698,397],[768,397],[768,513],[0,513]],floorObstacles:phase==='work'?[[[183,281],[219,281],[219,481],[197,481]],[[646,281],[685,281],[685,470],[655,470]],[[280,297],[481,297],[497,360],[458,385],[421,393],[421,433],[494,447],[495,465],[459,468],[414,451],[414,471],[390,477],[376,450],[275,471],[255,462],[265,446],[366,428],[366,393],[273,380],[262,345]]]:[[[103,424],[129,424],[117,473],[96,473]],[[641,424],[663,424],[675,473],[651,473]]],chewPoint:phase==='work'?(seasonal?[397,189]:[395,188]):(seasonal?[393,191]:[394,184]),head:[393,119,91,66],hat:seasonal?[431,58,90,52]:[393,48,100,43],mouth:phase==='work'?(seasonal?[395,194,25,12]:[397,201,25,12]):(seasonal?[394,196,25,12]:[395,197,25,12]),grip:[393,211],left:phase==='work'?333:351,right:phase==='work'?460:438,leaf:phase==='work'?[210,274]:[205,318],can:[618,447],pumpkin:phase==='work'?[621,243,46,44]:phase==='sleep'?[734,391,32,38]:[731,374,36,47]};}
 function pose(phase,t,action,elapsed,happy,noticing,reduced,options={}){const p={petTilt:0,petAmount:0,headX:0,headY:0,body:0,left:0,right:0,ear:0,jaw:0,eyes:0,handY:0,feedBlend:0,feeding:action==='feed',napBlend:reduced?(options.napping?1:0):(options.napBlend||0),smile:0,happy:!!happy};if(phase==='sleep'){if(!reduced)p.body=Math.sin(t*Math.PI*2/4.2)*3;return p;}
 if(action==='feed'){const f=feedProgress(elapsed);p.feedBlend=f.blend;p.handY=f.handY;if(!reduced){p.jaw=f.chew*2.8;}return p;}
 if(happy){
  p.eyes=1;p.smile=1;
  if(options.workHappyMs>=0){
   const ms=options.workHappyMs;
   // Ease into the relaxed smile along the same lid path used for its blink.
   const relaxed=(reduced?1:smooth(ms/180))/12;
   const blink=reduced?0:smooth((ms-760)/95)*(1-smooth((ms-885)/135));
   p.eyes=relaxed+(1-relaxed)*blink;
  }
  return p;
 }if(action==='pet'){const e=smooth(elapsed/320)*smooth((1900-elapsed)/500),direction=options.petSide||1;p.petAmount=e*(reduced?.18:1);p.petTilt=direction*.045*p.petAmount;p.headX=direction*6*p.petAmount;p.headY=2*p.petAmount;p.body=1.8*p.petAmount;return p;}if(reduced)return p;p.body=Math.sin(t*1.65)*1.2;p.headY=p.body*.35;const blink=t%6.3;if(!happy)p.eyes=blink<.24?Math.sin(blink/.24*Math.PI):0;
 if(!action&&!happy){p.left=phase==='work'?-(.5+.5*Math.sin(t*7.2))*4.4:Math.sin(t*5.1)*2;p.right=phase==='work'?-(.5+.5*Math.sin(t*7.2+Math.PI))*4.2:Math.sin(t*5.8+1)*2;}
  if(options.headFood){p.headX+=Math.sin(t*1.3)*1.3;p.headY-=1.5;}
 if(noticing&&options.tracking){p.headX+=options.tracking[0];p.headY+=options.tracking[1];}return p;}
 function deform(phase,x,y,p,g=geometry(phase)){let dx=0,dy=0;if(p.happy)return [x,y];if(p.feeding){const [cx,cy]=g.chewPoint;return [x,y+p.jaw*bump(x,y,cx,cy+2,14,6)*smooth((y-cy+1)/2)];}if(phase==='sleep'){dy=-p.body*bump(x,y,445,275,215,128);return [x,y+dy];}
 if(p.petAmount){const cx=g.head[0],cy=g.head[1]+16,d=Math.sqrt(((x-cx)/170)**2+((y-cy)/130)**2),w=1-smooth((d-.7)/.3),a=p.petTilt,xx=cx+(x-cx)*Math.cos(a)-(y-cy)*Math.sin(a)+p.headX,yy=cy+(x-cx)*Math.sin(a)+(y-cy)*Math.cos(a)+p.headY;return [x+(xx-x)*w,y+(yy-y)*w-p.body*bump(x,y,393,246,100,40)*(1-w)];}
 const h=bump(x,y,g.head[0],g.head[1],180,145),b=bump(x,y,393,235,102,70);dx=p.headX*h;dy=p.headY*h-p.body*b;
 dy+=p.ear*(bump(x,y,277,95,65,90)+bump(x,y,502,92,65,90))+p.jaw*bump(x,y,g.mouth[0],g.mouth[1],58,28);
 dy+=p.left*bump(x,y,g.left,261,37,31)+p.right*bump(x,y,g.right,261,37,31);
 return [x+dx,y+dy];}
 function inside(p,e){return ((p[0]-e[0])/e[2])**2+((p[1]-e[1])/e[3])**2<=1;}
 const api={smooth,napFrame,christmasFeedFrame,FEED_MS,feedProgress,geometry,pose,deform,inside,PET_DWELL,PET_STROKE,petReady:(e,d,p)=>e>=PET_DWELL&&(p||d>=PET_STROKE)};
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 function create(canvas){const ctx=canvas.getContext('2d',{alpha:false});const make=()=>{const c=document.createElement('canvas');c.width=768;c.height=512;return c;};const base=make(),nap=make(),feed=make(),happyFrame=make(),frame=make(),bc=base.getContext('2d'),fc=frame.getContext('2d');let phase='',g,ready=false,triangles=[],feedReady=false,eyePatches=[],mouthTriangles=[],sceneBackdrop='#35232f';
 function crop(q,img,cell){q.clearRect(0,0,768,512);q.drawImage(img,img.width/2*cell[0],img.height/2*cell[1],img.width/2,img.height/2,0,0,768,512);}
 function eyePatch(img,sx,sy,dx,dy){const c=document.createElement('canvas');c.width=44;c.height=34;const q=c.getContext('2d');q.drawImage(img,sx-22,sy-17,44,34,0,0,44,34);q.globalCompositeOperation='destination-in';const m=q.createRadialGradient(22,17,7,22,17,22);m.addColorStop(0,'#fff');m.addColorStop(.55,'#fff');m.addColorStop(1,'#fff0');q.fillStyle=m;q.fillRect(0,0,44,34);return {c,x:dx-22,y:dy-17};}
 // Composite each pose once. No per-frame translation of rectangles containing furniture.
 // Face interior is fully opaque; only the outside fur contour is feathered.
 function ellipsePath(q,cx,cy,rx,ry){q.beginPath();q.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);}
 function faceMask(q,happy=false){q.save();q.translate(397,153);q.scale(87,66);const edge=q.createRadialGradient(0,0,0,0,0,1);edge.addColorStop(0,'#fff');edge.addColorStop(.96,'#fff');edge.addColorStop(1,'#fff0');q.fillStyle=edge;ellipsePath(q,0,0,1,1);q.fill();q.restore();}
 function bodyMask(q,next,daily=false){q.beginPath();q.moveTo(324,190);if(daily&&next==='gaming'){q.bezierCurveTo(313,207,292,240,294,280);q.lineTo(294,294);}else q.bezierCurveTo(298,198,281,228,278,next==='work'?281:294);if(next==='work')q.lineTo(490,281);else{q.bezierCurveTo(281,310,290,330,313,339);q.bezierCurveTo(333,347,355,344,375,337);q.bezierCurveTo(392,342,406,343,422,340);q.bezierCurveTo(454,348,481,334,489,309);q.lineTo(490,294);}if(daily&&next==='gaming'){q.lineTo(498,279);q.bezierCurveTo(501,243,478,207,454,190);}else q.bezierCurveTo(491,235,480,202,454,190);q.closePath();q.fill();}
 function applyLayer(destination,raw,maskPainter){const layer=make(),q=layer.getContext('2d'),mask=make(),mq=mask.getContext('2d');q.drawImage(raw,0,0);mq.fillStyle='#fff';maskPainter(mq);q.globalCompositeOperation='destination-in';q.drawImage(mask,0,0);q.globalCompositeOperation='source-over';destination.drawImage(layer,0,0);}
 function matchFaceLight(raw){const q=raw.getContext('2d'),src=q.getImageData(0,0,768,512),ref=bc.getImageData(0,0,768,512),anchors=[[337,121],[456,121],[337,181],[456,181]],d=anchors.map(([cx,cy])=>{const sums=[0,0,0];let n=0;for(let y=cy-5;y<=cy+5;y++)for(let x=cx-5;x<=cx+5;x++){const i=(y*768+x)*4;for(let c=0;c<3;c++)sums[c]+=ref.data[i+c]-src.data[i+c];n++;}return sums.map(v=>clamp(v/n,-28,28));});for(let y=83;y<222;y++)for(let x=308;x<488;x++){const u=clamp((x-337)/119),v=clamp((y-121)/60),i=(y*768+x)*4;for(let c=0;c<3;c++){const top=d[0][c]*(1-u)+d[1][c]*u,bottom=d[2][c]*(1-u)+d[3][c]*u;src.data[i+c]=clamp(src.data[i+c]+top*(1-v)+bottom*v,0,255);}}q.putImageData(src,0,0);return raw;}
 function restoreDesk(q){q.drawImage(base,0,281,768,231,0,281,768,231);for(const r of [[356,268,74,15],[486,268,36,15],[312,278,210,5]])q.drawImage(base,...r,...r);}
 // Seasonal action layers sample only the same approved scene and feather into the still.
 let christmas=null;
 function patch(cx,cy,rx,ry,sourceY=cy){
  const c=document.createElement('canvas');
  c.width=rx*2;c.height=ry*2;
  const q=c.getContext('2d');
  q.drawImage(base,cx-rx,sourceY-ry,c.width,c.height,0,0,c.width,c.height);
  q.globalCompositeOperation='destination-in';
  q.scale(rx,ry);
  const fade=q.createRadialGradient(1,1,0,1,1,1);
  fade.addColorStop(0,'#fff');
  fade.addColorStop(.63,'#fff');
  fade.addColorStop(1,'#fff0');
  q.fillStyle=fade;
  q.fillRect(0,0,2,2);
  return {c,cx,cy,rx,ry};
 }
 function paintPatch(part,dx=0,dy=0,angle=0,opacity=1){
  ctx.save();
  ctx.translate(part.cx+dx,part.cy+dy);
  if(angle)ctx.rotate(angle);
  ctx.globalAlpha=opacity;
  ctx.drawImage(part.c,-part.rx,-part.ry);
  ctx.restore();
 }
 // Bake small, vertically displaced patches once, keeping surrounding fur and key edges fixed.
 function verticalFrames(source,cx,cy,rx,ry,levels,offset){
  const w=2*rx,h=2*ry,x0=cx-rx,y0=cy-ry;
  const data=source.getContext('2d').getImageData(x0,y0,w,h).data;
  const images=[];
  for(let level=0;level<levels;level++){
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const q=c.getContext('2d'),out=q.createImageData(w,h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sy=clamp(y+offset(x-rx,y-ry,level/(levels-1)),0,h-1);
    const row=Math.floor(sy),mix=sy-row,a=(row*w+x)*4,b=(Math.min(h-1,row+1)*w+x)*4,d=(y*w+x)*4;
    for(let k=0;k<3;k++)out.data[d+k]=data[a+k]+mix*(data[b+k]-data[a+k]);
    out.data[d+3]=255;
   }
   q.putImageData(out,0,0);images.push(c);
  }
  return {x:x0,y:y0,images};
 }
 function drawLevel(patch,value){
  ctx.drawImage(patch.images[Math.round(clamp(value)*(patch.images.length-1))],patch.x,patch.y);
 }
 function tappingPaw(cx,cy,rx,ry){
  return verticalFrames(base,cx,cy,rx,ry,11,(x,y,t)=>{
   const horizontal=1-smooth((Math.abs(x)/rx-.55)/.45);
   const vertical=1-smooth((Math.abs(y)/ry-.40)/.60);
   return 5.3*t*horizontal*vertical;
  });
 }
 // Reveal closed-lid fur progressively over the stationary iris. The single
 // lash appears only when the lids meet, never on both moving edges.
 function workBlink(open,closed,cx,cy){
  const w=38,h=36,x=cx-19,y=cy-18;
  const c=make(),q=c.getContext('2d');
  q.drawImage(open,0,0,768,512);
  const rest=q.getImageData(x,y,w,h);
  q.drawImage(closed,0,0,768,512);
  const shut=q.getImageData(x,y,w,h),lid=new Uint8ClampedArray(shut.data);
  for(let col=5;col<w-5;col++){
   let seam=14;
   for(let row=12;row<=23;row++){
    if(shut.data[(row*w+col)*4+1]<shut.data[(seam*w+col)*4+1])seam=row;
   }
   const top=seam-4,bottom=seam+4;
   for(let row=top+1;row<bottom;row++){
    const t=(row-top)/(bottom-top);
    for(let k=0;k<3;k++)lid[(row*w+col)*4+k]=shut.data[(top*w+col)*4+k]*(1-t)+shut.data[(bottom*w+col)*4+k]*t;
   }
  }
  const images=[];
  for(let level=0;level<=12;level++){
   const t=level/12,frame=document.createElement('canvas');frame.width=w;frame.height=h;
   const context=frame.getContext('2d'),out=context.createImageData(w,h);out.data.set(rest.data);
   for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const i=(row*w+col)*4,dx=(col-w/2)/16;
    if(Math.abs(dx)>=1||level===0)continue;
    const seam=h/2+3*dx*dx,half=Math.sqrt(1-dx*dx)*14;
    const upper=seam-(1-t)*half,lower=seam+(1-t)*half*.72;
    const coverage=Math.max(smooth(upper-row+.5),smooth(row-lower+.5));
    const weight=coverage*smooth(t/.22)*(1-smooth((Math.abs(row-seam)/half-.72)/.28));
    const crease=smooth((t-.9)/.10);
    for(let k=0;k<3;k++){
     const colour=lid[i+k]+crease*(shut.data[i+k]-lid[i+k]);
     out.data[i+k]+=weight*(colour-out.data[i+k]);
    }
   }
   if(level===12)out.data.set(shut.data);
   context.putImageData(out,0,0);images.push(frame);
  }
  return {x,y,images};
 }
 function pupilGlance(cx,cy,radius,dx){
  const side=radius*2+1,x=cx-radius,y=cy-radius;
  const data=feed.getContext('2d').getImageData(x,y,side,side).data;
  const images=[];
  for(let level=0;level<=8;level++){
   const c=document.createElement('canvas');c.width=side;c.height=side;
   const q=c.getContext('2d'),out=q.createImageData(side,side);
   out.data.set(data);
   for(let row=1;row<side-1;row++)for(let col=1;col<side-1;col++){
    const distance=Math.hypot(col-radius,row-radius)/radius;
    if(distance>=1)continue;
    // Interpolate the same iris texture at a single source coordinate.
    // Zero displacement at the iris rim keeps the lids and sockets stationary.
    const weight=level/8*(1-smooth((distance-.6)/.4));
    const sx=clamp(col-dx*weight,0,side-1.001),sy=clamp(row-1.4*weight,0,side-1.001);
    const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;
    const i=(iy*side+ix)*4,d=(row*side+col)*4;
    for(let k=0;k<3;k++){
     const top=data[i+k]*(1-fx)+data[i+4+k]*fx;
     const bottom=data[i+side*4+k]*(1-fx)+data[i+(side+1)*4+k]*fx;
     out.data[d+k]=top*(1-fy)+bottom*fy;
    }
   }
   q.putImageData(out,0,0);images.push(c);
  }
  return {x,y,images};
 }
 function setChristmas(img,options){
  bc.clearRect(0,0,768,512);
  bc.drawImage(img,0,0,768,512);
  christmas={...options};
  if(options.feedImg){
   feed.getContext('2d').drawImage(options.feedImg,0,0,768,512);
   // The lip corners move slightly; the area above the closed mouth, including the nose, stays fixed.
   const mx=phase==='work'?401:394,my=phase==='work'?189:203;
   christmas.lip=verticalFrames(feed,mx,my+2,24,7,10,(x,y,t)=>{
    const lip=bump(x,y,0,0,22,5);
    return -1.45*t*lip;
   });
   if(phase==='gaming')christmas.pupils=[pupilGlance(354,165,9,.7),pupilGlance(431,166,8,-.8)];
  }
  if(phase==='work'){
   christmas.paws=[tappingPaw(331,257,40,22),tappingPaw(458,255,37,18)];
   if(options.blinkImg&&options.happyBlinkImg&&options.happyImg){
    christmas.restBlink=[[359,150],[439,153]].map(([x,y])=>workBlink(base,options.blinkImg,x,y));
    christmas.smileBlink=[[361,145],[440,147]].map(([x,y])=>workBlink(options.happyImg,options.happyBlinkImg,x,y));
   }
  }
  if(phase==='sleep')christmas.blanket=patch(474,302,113,65);
  else buildPoseTriangles();
  const color=bc.getImageData(8,8,1,1).data;
  sceneBackdrop='rgb('+Array.from(color.slice(0,3)).join(',')+')';
 }
 function renderChristmas(p,action){
  ctx.setTransform(canvas.width/768,0,0,canvas.height/512,0,0);
  const {feedImg,happyImg,napImg,cookieImg,blinkImg,heldImg}=christmas;
  if(p.napBlend>0&&napImg){
   const transition=napFrame(p.napBlend);
   ctx.fillStyle=sceneBackdrop;
   ctx.fillRect(0,0,768,512);
   ctx.globalAlpha=transition.opacity;
   ctx.drawImage(transition.frame==='nap'?napImg:base,0,0,768,512);
   ctx.globalAlpha=1;
   return;
  }
  const satisfied=p.happy;
  // Use one registered pose at each action boundary, as in the Halloween edition.
  const art=satisfied&&happyImg?happyImg:action&&feedImg?feedImg:base;
  ctx.drawImage(art,0,0,768,512);
  if(phase==='sleep'){
   if(p.body)paintPatch(christmas.blanket,0,-p.body*.6);
   return;
  }
  if(action&&phase==='gaming'&&action.glance>0){
   for(const pupil of christmas.pupils)drawLevel(pupil,action.glance);
  }
  if(phase==='work'&&!action&&!satisfied&&(p.left||p.right)){
   drawLevel(christmas.paws[0],-p.left/4.4);
   drawLevel(christmas.paws[1],-p.right/4.2);
  }
  if(phase==='work'&&!action&&p.eyes>.01&&christmas.restBlink){
   for(const patch of satisfied?christmas.smileBlink:christmas.restBlink)drawLevel(patch,p.eyes);
  }else if(phase==='gaming'&&!action&&!satisfied&&blinkImg&&p.eyes>.01){
   ctx.globalAlpha=p.eyes;
   ctx.drawImage(blinkImg,0,0,768,512);
   ctx.globalAlpha=1;
  }
  if(p.petAmount>0){
   triangles.forEach(t=>triangle(t,p,base));
  }
  if(action?.stage==='chew'&&feedImg&&p.jaw>.01){
   drawLevel(christmas.lip,p.jaw/2.8);
  }
  if(action&&!satisfied&&cookieImg&&action.opacity>0){
   const size=g.foodRadius*2*action.scale;
   ctx.save();
   ctx.globalAlpha=action.opacity;
   ctx.drawImage(cookieImg,action.point[0]-size/2,action.point[1]-size/2,size,size);
   ctx.restore();
   if(heldImg)ctx.drawImage(heldImg,0,0,768,512);
  }
 }
 function setScene(img,next,options={}){phase=next;g=options.geometry||geometry(next,options.theme);christmas=null;if(options.theme==='christmas'){setChristmas(img,options);ready=true;return;}crop(bc,img,options.cell||[next==='sleep'?1:0,0]);if(next==='work'){crop(nap.getContext('2d'),img,[0,1]);const color=bc.getImageData(8,8,1,1).data;sceneBackdrop=`rgb(${color[0]},${color[1]},${color[2]})`;}feedReady=!!options.feedImg;
 const fq=feed.getContext('2d');fq.clearRect(0,0,768,512);fq.drawImage(base,0,0);
 if(feedReady){const raw=make(),rq=raw.getContext('2d'),cell=make();crop(cell.getContext('2d'),options.feedImg,options.feedCell||[1,1]);const offset=options.feedOffset||[0,0];rq.drawImage(cell,...offset);if(next==='gaming'){const full=make(),q=full.getContext('2d');q.drawImage(raw,0,0);if(options.theme==='daily')q.drawImage(raw,0,190,768,148,0,190,768,155);applyLayer(fq,full,q=>{q.filter='blur(1.7px)';bodyMask(q,next,options.theme==='daily');q.filter='none';faceMask(q);});fq.drawImage(base,0,345,768,167,0,345,768,167);fq.drawImage(base,496,200,272,145,496,200,272,145);}else {applyLayer(fq,raw,q=>bodyMask(q,next));const aligned=make(),aq=aligned.getContext('2d');if(options.theme==='halloween'){aq.translate(399,161);aq.scale(1.06,1.06);aq.translate(-397,-155);}aq.drawImage(raw,0,0);matchFaceLight(aligned);applyLayer(fq,aligned,q=>faceMask(q));}
 // Original foreground is restored exactly. The hands sit above this plane.
 if(next==='work'){restoreDesk(fq);}
 }
 const hq=happyFrame.getContext('2d');hq.clearRect(0,0,768,512);hq.drawImage(base,0,0);
 if(next!=='sleep'){const source=options.happyImg||img,full=make(),q=full.getContext('2d'),seasonal=options.theme==='halloween';
 // One complete face, including all original eye/nose/mouth pixels, never partial eye/mouth patches.
 const cell=next==='work'?(seasonal?[0,0]:[1,1]):[0,1];crop(q,source,cell);const aligned=make();aligned.getContext('2d').drawImage(full,next==='work'&&!seasonal?5:0,next==='work'&&!seasonal?-1:0);matchFaceLight(aligned);applyLayer(hq,aligned,m=>faceMask(m,true));}
 eyePatches=next==='sleep'?[]:options.theme==='daily'?(next==='work'?[eyePatch(img,1116,648,359,152),eyePatch(img,1200,650,440,153)]:[eyePatch(img,353,655,355,154),eyePatch(img,435,658,435,154)]):next==='gaming'?[eyePatch(img,355,662,355,151),eyePatch(img,435,663,435,151)]:[];buildMouthTriangles();ready=true;buildPoseTriangles();}
 function buildPoseTriangles(){triangles=[];const x0=phase==='sleep'?64:192,x1=phase==='sleep'?744:584,y1=phase==='sleep'?448:352,step=32;for(let y=8;y<y1;y+=step)for(let x=x0;x<x1;x+=step){const r=Math.min(x+step,x1),b=Math.min(y+step,y1);triangles.push([[x,y],[r,y],[x,b]],[[r,y],[r,b],[x,b]]);}}

 function buildMouthTriangles(){mouthTriangles=[];const [mx,my]=g.chewPoint;for(let y=my-4;y<my+12;y+=2)for(let x=mx-16;x<mx+16;x+=2)mouthTriangles.push([[x,y],[x+2,y],[x,y+2]],[[x+2,y],[x+2,y+2],[x,y+2]]);}
 function triangle(points,p,source=frame){const [a,b,c]=points,A=deform(phase,...a,p,g),B=deform(phase,...b,p,g),C=deform(phase,...c,p,g),det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const aa=((B[0]-A[0])*(c[1]-a[1])-(C[0]-A[0])*(b[1]-a[1]))/det,cc=((C[0]-A[0])*(b[0]-a[0])-(B[0]-A[0])*(c[0]-a[0]))/det,bb=((B[1]-A[1])*(c[1]-a[1])-(C[1]-A[1])*(b[1]-a[1]))/det,dd=((C[1]-A[1])*(b[0]-a[0])-(B[1]-A[1])*(c[0]-a[0]))/det;ctx.save();ctx.beginPath();const mx=(A[0]+B[0]+C[0])/3,my=(A[1]+B[1]+C[1])/3;[A,B,C].forEach((v,i)=>{const dx=v[0]-mx,dy=v[1]-my,n=Math.hypot(dx,dy),xx=v[0]+dx/n*.4,yy=v[1]+dy/n*.4;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});ctx.closePath();ctx.clip();ctx.transform(aa,bb,cc,dd,A[0]-aa*a[0]-cc*a[1],A[1]-bb*a[0]-dd*a[1]);ctx.drawImage(source,0,0);ctx.restore();}
 function render(p,action){if(!ready)return;if(christmas){renderChristmas(p,action);return;}fc.clearRect(0,0,768,512);fc.drawImage(p.feeding&&feedReady?feed:p.happy?happyFrame:base,0,0);if(!p.feeding&&!p.happy&&p.eyes>.01){fc.globalAlpha=p.eyes;eyePatches.forEach(e=>fc.drawImage(e.c,e.x,e.y));fc.globalAlpha=1;}if(phase==='work'&&p.napBlend){const transition=napFrame(p.napBlend);fc.fillStyle=sceneBackdrop;fc.fillRect(0,0,768,512);fc.globalAlpha=transition.opacity;fc.drawImage(transition.frame==='nap'?nap:base,0,0);fc.globalAlpha=1;}ctx.setTransform(canvas.width/768,0,0,canvas.height/512,0,0);ctx.drawImage(frame,0,0);if(p.feeding&&Math.abs(p.jaw)>.001)mouthTriangles.forEach(t=>triangle(t,p));if(p.napBlend<.01&&!p.feeding&&!p.happy)triangles.forEach(t=>triangle(t,p));if(phase==='work'&&p.napBlend<.01){restoreDesk(ctx);}}

 return {setScene,render};}
 host.KoraMotion={...api,create};
})(typeof globalThis==='object'?globalThis:this);
