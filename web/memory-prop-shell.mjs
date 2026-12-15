import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const loader=new GLTFLoader();

// Partition one textured source at its mechanical seam. A crossing triangle is
// clipped on both sides using the same interpolation for its UVs and normals.
function splitGeometry(geometry,axis,height){
 const entries=Object.entries(geometry.attributes).filter(([key])=>['position','normal','uv','uv1','color','tangent'].includes(key));
 const position=geometry.attributes.position,extra=[],edgeIndex=new Map();
 const indices=[[],[]],groups=[[],[]],count=geometry.index?.count??position.count;
 const sourceGroups=geometry.groups.length?geometry.groups:[{start:0,count,materialIndex:0}];
 const at=i=>geometry.index?geometry.index.getX(i):i;
 const coordinate=i=>position.getComponent(i,axis);
 function intersection(a,b){
  const ya=coordinate(a),yb=coordinate(b);
  if(Math.abs(height-ya)<1e-8)return a;
  if(Math.abs(height-yb)<1e-8)return b;
  const key=Math.min(a,b)+':'+Math.max(a,b);
  if(edgeIndex.has(key))return edgeIndex.get(key);
  const index=position.count+extra.length;
  extra.push({a,b,t:(height-ya)/(yb-ya)});edgeIndex.set(key,index);return index;
 }
 for(const group of sourceGroups){
  const first=indices.map(a=>a.length);
  for(let i=group.start;i<Math.min(count,group.start+group.count);i+=3){
   const tri=[at(i),at(i+1),at(i+2)];
   const upper=tri.map(v=>coordinate(v)>=height);
   if(upper[0]===upper[1]&&upper[1]===upper[2]){indices[+upper[0]].push(...tri);continue}
   for(let side=0;side<2;side++){
    const polygon=[];
    for(let k=0;k<3;k++){
     const n=(k+1)%3;if(+upper[k]===side)polygon.push(tri[k]);
     if(upper[k]!==upper[n])polygon.push(intersection(tri[k],tri[n]));
    }
    for(let j=1;j<polygon.length-1;j++){
     const a=polygon[0],b=polygon[j],c=polygon[j+1];if(a!==b&&b!==c&&a!==c)indices[side].push(a,b,c);
    }
   }
  }
  for(let side=0;side<2;side++){const n=indices[side].length-first[side];if(n)groups[side].push([first[side],n,group.materialIndex])}
 }
 // Shared indexed vertex buffers avoid expanding high-detail generated shells
 // into triangle soup; only cuts add vertices. Material boundaries are retained.
 const attrs=entries.map(([key,attr])=>{
  if(!extra.length)return [key,attr];
  const size=attr.itemSize,out=new Float32Array((position.count+extra.length)*size);
  for(let i=0;i<position.count;i++)for(let c=0;c<size;c++)out[i*size+c]=attr.getComponent(i,c);
  extra.forEach(({a,b,t},i)=>{for(let c=0;c<size;c++)out[(position.count+i)*size+c]=T.MathUtils.lerp(attr.getComponent(a,c),attr.getComponent(b,c),t)});
  return [key,new T.Float32BufferAttribute(out,size)];
 });
 return indices.map((idx,side)=>{
  if(!idx.length)return null;const g=new T.BufferGeometry();
  for(const [key,attr] of attrs)g.setAttribute(key,attr);
  g.setIndex(idx);for(const args of groups[side])g.addGroup(...args);
  // Derive the bounds from this half's indices. The two sets share attributes.
  const point=new T.Vector3();g.boundingBox=new T.Box3();
  for(const i of idx)g.boundingBox.expandByPoint(point.fromBufferAttribute(g.attributes.position,i));
  g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());return g;
 });
}

export async function fittedProp(url,[width,height,depth],seam=0){
 const {scene}=await loader.loadAsync(url);scene.updateWorldMatrix(true,true);
 const box=new T.Box3().setFromObject(scene),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 if(Math.min(size.x,size.y,size.z)<=0)throw Error('Empty GLB extent: '+url);
 const fit=new T.Matrix4().makeScale(width/size.x,height/size.y,depth/size.z)
  .multiply(new T.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z));
 const base=new T.Group(),top=new T.Group(),originals=new Set(),geometries=new Set(),materials=new Set(),textures=new Set();
 base.name=url+' • body';top.name=url+' • upper shell';base.userData.fittedAsset=top.userData.fittedAsset=url;
 scene.traverse(node=>{
  if(!node.isMesh)return;
  const source=node.geometry.clone().applyMatrix4(fit.clone().multiply(node.matrixWorld));originals.add(node.geometry);
  const parts=seam?splitGeometry(source,...(Array.isArray(seam)?seam:[1,seam])):[source];
  if(seam)source.dispose();
  parts.forEach((geom,i)=>{if(geom){geometries.add(geom);const m=new T.Mesh(geom,node.material);m.castShadow=m.receiveShadow=true;(i?top:base).add(m)}});
  for(const m of [].concat(node.material)){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}
 });
 for(const g of originals)g.dispose();
 return {base,top,dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose()}};
}
