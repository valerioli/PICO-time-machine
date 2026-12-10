import * as T from 'three';
const sheet=new Image();sheet.src='/relic-atlas.png';
const ready=sheet.decode();
const surfaces=new Map();
function surface(index){
  if(surfaces.has(index))return surfaces.get(index);
  const result=ready.then(()=>{
    const c=document.createElement('canvas');c.width=sheet.width/2;c.height=sheet.height/2;
    const ctx=c.getContext('2d');ctx.drawImage(sheet,index%2*c.width,Math.floor(index/2)*c.height,c.width,c.height,0,0,c.width,c.height);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=12;
    const r=document.createElement('canvas');r.width=c.width;r.height=c.height;const rc=r.getContext('2d');
    const pixels=ctx.getImageData(0,0,c.width,c.height);
    for(let i=0;i<pixels.data.length;i+=4){const v=220-.47*(pixels.data[i]*.3+pixels.data[i+1]*.6+pixels.data[i+2]*.1);pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v}
    rc.putImageData(pixels,0,0);return {map,roughnessMap:new T.CanvasTexture(r)};
  });surfaces.set(index,result);return result;
}
export function finish(material,index){
  surface(index).then(maps=>{Object.assign(material,maps);material.needsUpdate=true}).catch(console.warn);
  return material;
}
