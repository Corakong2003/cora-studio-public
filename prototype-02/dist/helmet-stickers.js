import * as T from './vendor/three.module.js';
import {STICKER_LAYOUT} from './helmet-sticker-layout.js';

export const stickerURLs=()=>({
  geometry:new URL('./assets/p02d/stickers/refined-b.bin',import.meta.url).href,
  textures:Object.fromEntries(STICKER_LAYOUT.map(s=>[s.id,new URL(`./assets/p02d/stickers/${s.id}.svg`,import.meta.url).href]))
});

// Load before allocating the renderer. A failed image load releases its siblings.
export async function loadHelmetStickers(urls=stickerURLs()){
  const textures={},results=await Promise.allSettled([
    fetch(urls.geometry).then(r=>{if(!r.ok)throw new Error(`Helmet decals: ${r.status}`);return r.arrayBuffer();}),
    ...STICKER_LAYOUT.map(async s=>{
      const texture=await new T.TextureLoader().loadAsync(urls.textures[s.id]);
      texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;textures[s.id]=texture;
    })
  ]);
  const failure=results.find(r=>r.status==='rejected');
  if(failure){Object.values(textures).forEach(t=>t.dispose());throw failure.reason;}
  return {buffer:results[0].value,textures};
}

// One mesh per approved graphic. Positions are already in root/pivot local space.
// Ownership is explicit: no projection, clocks, input handlers or RAF at runtime.
export function attachHelmetStickers(binding,environment,{buffer,textures}){
  const meshes=[],materials=[];
  for(const spec of STICKER_LAYOUT){
    const geometry=new T.BufferGeometry(),a=spec.attributes;
    for(const [name,source,size] of [['position','positions',3],['normal','normals',3],['uv','uv',2]]){
      geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(buffer,a[source].offset,a[source].count),size));
    }
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(buffer,a.indices.offset,a.indices.count),1));
    geometry.computeBoundingSphere();
    const visor=spec.target==='VISOR';
    const material=new T.MeshStandardMaterial({
      name:`REFINED_B_${spec.id}_SILVER`,map:textures[spec.id],
      color:visor?'#c5ced8':'#d5dce5',metalness:visor?.86:.9,roughness:visor?.29:.32,
      envMap:environment,envMapIntensity:visor?.95:.8,
      emissive:'#344151',emissiveIntensity:.07,
      transparent:visor,opacity:spec.opacity??1,alphaTest:visor?.025:.25,
      alphaToCoverage:!visor,depthWrite:false,polygonOffset:true,
      polygonOffsetFactor:-1,polygonOffsetUnits:-1
    });
    const mesh=new T.Mesh(geometry,material);mesh.name=`REFINED_B_${spec.id}_DECAL`;
    mesh.renderOrder=3;
    (visor?binding.pivot:binding.root).add(mesh);meshes.push(mesh);materials.push(material);
  }
  let disposed=false;
  return {meshes,materials,dispose(){
    if(disposed)return;disposed=true;
    for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}
    Object.values(textures).forEach(t=>t.dispose());
  }};
}
