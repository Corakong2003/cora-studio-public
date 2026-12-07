import * as T from './vendor/three.module.js';

// Screen-space metadata only: never changes mesh, material, pivot or pose.
export function createStickerProjection(stickers,occluders,camera,{originalOnly=false}={}){
  const query=new URLSearchParams(location.search),beforeMode=originalOnly||query.has('before');
  const audit=!originalOnly&&query.has('projection-audit')?createStickerProjection(stickers,occluders,camera,{originalOnly:true}):null;
  const metrics={samples:0,fullSamples:0,cacheHits:0,rays:0,virtualChecks:0,maxAuditError:0,auditVisibilityErrors:0};
  const v=new T.Vector3(),normal=new T.Vector3(),eye=new T.Vector3(),direction=new T.Vector3();
  const ray=new T.Raycaster(),normalMatrix=new T.Matrix3();
  const records=stickers.meshes.map(mesh=>{
    const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal,uv=mesh.geometry.attributes.uv;
    const valid=[...new Set(mesh.geometry.index.array)];let center=valid[0],distance=Infinity;
    for(const i of valid){const d=(uv.getX(i)-.5)**2+(uv.getY(i)-.5)**2;if(d<distance){distance=d;center=i;}}
    const samples=valid.filter((_,i)=>i%Math.max(1,Math.floor(valid.length/96))===0).map(i=>new T.Vector3().fromBufferAttribute(p,i));
    return {mesh,samples,point:new T.Vector3().fromBufferAttribute(p,center),normal:new T.Vector3().fromBufferAttribute(n,center),occluded:false,lastCheck:-Infinity,facing:false,checkedGeneration:-1,
      screen:{id:mesh.name.split('_')[2],x:0,y:0,left:0,top:0,right:0,bottom:0,visible:false}};
  });
  const silhouette=occluders.map(mesh=>({mesh,points:Array.from({length:Math.min(128,mesh.geometry.attributes.position.count)},(_,i)=>new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,Math.floor(i*mesh.geometry.attributes.position.count/Math.min(128,mesh.geometry.attributes.position.count))))}));
  const bounds={left:0,top:0,right:0,bottom:0},result={stickers:records.map(r=>r.screen),bounds};
  const tracked=[...new Set([...stickers.meshes,...occluders])];
  let previousSignature=null,generation=0;
  function signature(width,height){const next=[width,height,...camera.matrixWorld.elements,...camera.matrixWorldInverse.elements,...camera.projectionMatrix.elements];for(const mesh of tracked){next.push(...mesh.matrixWorld.elements,mesh.geometry.id,mesh.geometry.attributes.position.version,mesh.geometry.index?.version??0);}return next;}
  function finish(value,width,height,time){
    if(audit){const other=audit.sample(width,height,time);for(let i=0;i<value.stickers.length;i++){const a=value.stickers[i],b=other.stickers[i];if(a.visible!==b.visible)metrics.auditVisibilityErrors++;for(const k of ['x','y','left','top','right','bottom'])metrics.maxAuditError=Math.max(metrics.maxAuditError,Math.abs(a[k]-b[k]));}for(const k of ['left','top','right','bottom'])metrics.maxAuditError=Math.max(metrics.maxAuditError,Math.abs(value.bounds[k]-other.bounds[k]));}
    if(!originalOnly&&query.has('perf'))document.documentElement.dataset.perfProjection=JSON.stringify(metrics);
    return value;
  }
  function project(point,mesh,width,height){v.copy(point).applyMatrix4(mesh.matrixWorld).project(camera);return [(v.x+1)*width/2,(1-v.y)*height/2];}
  return {inspect(){return {...metrics};},sample(width,height,time){
    metrics.samples++;camera.getWorldPosition(eye);
    const nextSignature=signature(width,height),same=previousSignature!==null&&nextSignature.every((v,i)=>v===previousSignature[i]);
    if(!same){generation++;previousSignature=nextSignature;}
    if(!beforeMode&&same){
      const pendingDue=records.some(r=>r.facing&&r.checkedGeneration!==generation&&time-r.lastCheck>=100);
      if(!pendingDue){
        // Preserve the original polling clock even when the identical ray result
        // can be reused. A later pose change must not cause an earlier check.
        for(const r of records)if(r.facing&&r.checkedGeneration===generation&&time-r.lastCheck>=100){r.lastCheck=time;metrics.virtualChecks++;}
        metrics.cacheHits++;return finish(result,width,height,time);
      }
    }
    metrics.fullSamples++;bounds.left=bounds.top=Infinity;bounds.right=bounds.bottom=-Infinity;
    for(const item of silhouette)for(const p of item.points){const [x,y]=project(p,item.mesh,width,height);bounds.left=Math.min(bounds.left,x);bounds.right=Math.max(bounds.right,x);bounds.top=Math.min(bounds.top,y);bounds.bottom=Math.max(bounds.bottom,y);}
    for(const r of records){
      const s=r.screen,world=r.point.clone().applyMatrix4(r.mesh.matrixWorld);
      normalMatrix.getNormalMatrix(r.mesh.matrixWorld);normal.copy(r.normal).applyNormalMatrix(normalMatrix);
      direction.copy(eye).sub(world).normalize();const facing=normal.dot(direction)>.16;r.facing=facing;
      // Low-rate occlusion rays use original surfaces, not transparent decal quads.
      if(facing&&time-r.lastCheck>=100){
        ray.set(eye,direction.clone().negate());ray.far=eye.distanceTo(world)+.002;
        const hit=ray.intersectObjects(occluders,false)[0];
        r.occluded=!!hit&&hit.distance<eye.distanceTo(world)-.001;r.lastCheck=time;r.checkedGeneration=generation;metrics.rays++;
      }
      [s.x,s.y]=project(r.point,r.mesh,width,height);
      s.left=s.top=Infinity;s.right=s.bottom=-Infinity;
      for(const p of r.samples){const [x,y]=project(p,r.mesh,width,height);s.left=Math.min(s.left,x);s.right=Math.max(s.right,x);s.top=Math.min(s.top,y);s.bottom=Math.max(s.bottom,y);}
      s.visible=facing&&!r.occluded&&s.x>=0&&s.x<=width&&s.y>=0&&s.y<=height;
    }
    return finish(result,width,height,time);
  }};
}
