import * as T from './vendor/three.module.js';

// Follow the same studio reflection as the visor turns. Solve in its normal
// field, then project the weighted reflection centre onto the unmodified mesh.
// Geometry and adjacency are prepared once; sample() reuses all scratch space.
export function createVisorReflectionTracker(mesh) {
  const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,index=g.index;
  const adjacent=Array.from({length:p.count},()=>[]);
  for(let f=0;f<index.count;f+=3)for(let j=0;j<3;j++)adjacent[index.getX(f+j)].push(f);
  const tri=new T.Triangle(),point=new T.Vector3(),weights=new T.Vector3();
  const normal=new T.Vector3(),target=new T.Vector3(),light=new T.Vector3();
  const inverse=new T.Matrix3(),env=new T.Matrix4();
  const rest=new T.Matrix4().makeRotationFromEuler(new T.Euler(.11,-.76,0,'YXZ'));
  function triangle(attribute,f){
    tri.a.fromBufferAttribute(attribute,index.getX(f));
    tri.b.fromBufferAttribute(attribute,index.getX(f+1));
    tri.c.fromBufferAttribute(attribute,index.getX(f+2));
  }
  function seed(x,y,z){
    target.set(x,y,z);let best=Infinity,face=0;
    for(let f=0;f<index.count;f+=3){triangle(p,f);tri.closestPointToPoint(target,point);const d=point.distanceToSquared(target);if(d<best){best=d;face=f;}}
    triangle(p,face);tri.closestPointToPoint(target,point);tri.getBarycoord(point,weights);
    normal.set(0,0,0);
    for(let j=0;j<3;j++){point.fromBufferAttribute(n,index.getX(face+j));normal.addScaledVector(point,weights.getComponent(j));}
    normal.normalize().transformDirection(rest);
    // Orthographic viewing vector is +Z. Preserve the environment direction.
    return normal.clone().multiplyScalar(2*normal.z).sub(new T.Vector3(0,0,1)).normalize();
  }
  const sourceB=seed(.128196214,-.010485837,.091279120);
  function surface(source,out){
    light.copy(source).transformDirection(env);
    target.copy(light);target.z+=1;target.normalize().applyMatrix3(inverse).normalize();
    // A narrow normal kernel avoids discontinuities where multiple rows have
    // nearly equal normals. Project its centroid back onto the real surface.
    out.set(0,0,0);let total=0;
    for(let i=0;i<n.count;i++){
      const d=target.x*n.getX(i)+target.y*n.getY(i)+target.z*n.getZ(i);
      if(d<.994)continue;
      const w=Math.exp((d-1)*3000);total+=w;
      out.x+=p.getX(i)*w;out.y+=p.getY(i)*w;out.z+=p.getZ(i)*w;
    }
    if(total>0)out.multiplyScalar(1/total);
    else out.set(.128196214,-.010485837,.091279120);
    target.copy(out);let vertex=0,best=Infinity;
    for(let i=0;i<p.count;i++){
      const dx=p.getX(i)-target.x,dy=p.getY(i)-target.y,dz=p.getZ(i)-target.z,d=dx*dx+dy*dy+dz*dz;
      if(d<best){best=d;vertex=i;}
    }
    best=Infinity;
    for(const f of adjacent[vertex]){
      triangle(p,f);tri.closestPointToPoint(target,point);const d=point.distanceToSquared(target);
      if(d<best){best=d;out.copy(point);}
    }
    return out;
  }
  return {sample(a,b,environmentRotation){
    inverse.getNormalMatrix(mesh.matrixWorld).invert();env.makeRotationFromEuler(environmentRotation);
    surface(sourceB,b);
    // Track the stable bright tip; retain the short glint footprint around it.
    // Solving both ends independently can hop across equal-normal visor bands.
    a.copy(b);a.x-=.002164622;a.y-=.003543853;a.z+=.006306991;
  }};
}
