import * as T from 'three';
import {printNow} from './negative.mjs';

// Coordinates are in the desk's local frame. Decorations never enter the pickable shelf hierarchy.
const clamp=t=>Math.max(0,Math.min(t,1));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const tau=Math.PI*2;
function mesh(parent,geo,options){
 const mat=new T.MeshBasicMaterial({...options,side:T.DoubleSide,toneMapped:false});
 const obj=new T.Mesh(geo,mat);obj.raycast=()=>{};parent.add(obj);return obj;
}
function paper(parent,w,h,canvas){
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const leaf=mesh(parent,new T.PlaneGeometry(w,h,1,10),{map:tex});
 const pos=leaf.geometry.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setZ(i,-.02*(pos.getY(i)/h+.5)**2);
 pos.needsUpdate=true;
 return leaf;
}
function date(){
 const c=document.createElement('canvas');c.width=224;c.height=248;
 const g=c.getContext('2d');g.fillStyle='#f8efd3';g.fillRect(0,0,224,248);
 g.strokeStyle='#cb9c64';g.lineWidth=3;g.strokeRect(6,6,212,236);
 g.fillStyle='#a82016';g.fillRect(10,10,204,46);
 g.fillStyle='#ffedc4';g.textAlign='center';g.font='bold 28px serif';g.fillText('1999 · 12',112,44);
 g.fillStyle='#b2281b';g.font='bold 144px Georgia';g.fillText('31',112,176);
 g.font='bold 27px serif';g.fillText('星期五',112,220);return c;
}
function photo(root){
 const roll=printNow();
 if(!roll)return;
 const print=paper(root,.46,.345,roll.canvas);print.name='Winter print '+roll.roll;
 const slot=mesh(root,new T.BoxGeometry(.465,.037,.067),{color:0x42322b});
 slot.position.set(0,.248,-.055);
 return (t,u)=>{
   const a=ease(t/.43)*(1-ease((t-1.19)/.47));
   print.position.set(-.012*a,.188+.207*a,-.051-.016*a);
   print.rotation.set(-.36*a,0,.034*a);
   print.scale.y=.12+.88*a;print.visible=a>.01;
   print.material.color.setScalar(.51+.49*ease(t/.38));
 };
}
function calendar(root){
 const page=paper(root,.294,.326,date());
 return t=>{
   const a=ease(t/.5)*(1-ease((t-1.1)/.5));
   const angle=-.05-1.35*a;
   page.position.set(.005,.444-.163*Math.cos(angle),.046-.163*Math.sin(angle));
   page.rotation.set(angle,0,-.018);page.visible=a>.01;
 };
}
function lake(root){
 const rings=[];
 for(let i=0;i<2;i++){
   const band=mesh(root,new T.RingGeometry(.931,1,48),{color:i===0?0xffdb7b:0x95e5d1,transparent:true,depthWrite:false});
   band.rotation.x=-Math.PI/2;rings.push(band);
 }
 const metal=mesh(root,new T.TorusGeometry(.183,.006,5,32),{color:0xffdb85,transparent:true,depthWrite:false});
 metal.rotation.x=Math.PI/2;metal.position.y=.245;
 const water=mesh(root,new T.CircleGeometry(.284,48),{color:0x1a7186,transparent:true,depthWrite:false});
 water.rotation.x=-Math.PI/2;water.position.y=.005;water.scale.y=.56;water.renderOrder=1;
 for(const r of rings)r.renderOrder=2;
 const pos=[],col=[];
 function facet(a,b,c,tint){
   pos.push(...a,...b,...c);const rgb=new T.Color(tint);for(let i=0;i<3;i++)col.push(rgb.r,rgb.g,rgb.b)
 }
 const tail=[-.089,0,0],bow=[.099,.006,0],keel=[0,-.019,0];
 for(let side of [-1,1]){
   const p=[-.045,.001,side*.032],q=[.049,.003,side*.031];
   facet(tail,p,keel,0x984327);facet(p,q,keel,0x723026);facet(keel,q,bow,0x963f2b);
   facet(tail,p,bow,0xcca46a);facet(bow,p,q,0xf4d5aa);
 }
 facet([-.066,.013,0],[-.006,.015,.014],[-.014,.13,.002],0xffdbab);
 facet([.004,.015,.012],[.071,.017,-.006],[-.009,.112,.005],0xff7351);
 facet([-.015,0,.001],[-.008,0,.001],[-.014,.149,0],0xf5d5a9);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
 const dinghy=mesh(root,geo,{vertexColors:true});
 return (t,u)=>{
   const decay=1-ease((t-.22)/1.19);
   for(let i=0;i<2;i++){
     const f=clamp((t-i*.127)/1.22),r=.055+.235*Math.pow(f,.66);
     const band=rings[i];band.visible=f>0&&f<1;
     band.scale.set(r,.57*r,r);band.position.y=.009+i*.004;
     band.material.opacity=Math.sin(f*Math.PI)**.67;
   }
   metal.position.y=.269+.064*Math.sin(22*t)*decay;
   metal.material.opacity=decay*(.58+.32*Math.sin(22*t));
   const s=ease(t/.22)*(1-ease((t-1.28)/.37));
   water.material.opacity=.86*s;
   dinghy.scale.setScalar(.91*s);
   dinghy.position.set(-.189+.12*ease(t/1.58),.024+.006*Math.sin(t*11),.065+.03*Math.sin(1.7*t));
   dinghy.rotation.set(0,.18,.078*Math.sin(t*9));
 };
}
function blossom(root){
 const petals=[];
 for(let j=0;j<5;j++){
   const geo=new T.CircleGeometry(.040,9);
   const petal=mesh(root,geo,{color:[0xffc6ce,0xf497a5,0xffd7d4,0xffb4bd,0xffdfda][j]});
   petal.scale.x=.61;petals.push(petal);
 }
 const pollen=mesh(root,new T.IcosahedronGeometry(.012,0),{color:0xffce68});
 return t=>{
   const keep=1-ease((t-1.23)/.36);
   for(let j=0;j<5;j++){
     const a=tau*j/5,f=clamp((t-.055*j)/.77),d=1-ease(f);
     const petal=petals[j];
     petal.position.set(.075+.036*Math.sin(a)-.145*d+.061*Math.sin(a+f*4.1)*d,.025+.26*d+.004*j,.052+.036*Math.cos(a)-.064*d);
     petal.rotation.set(-1.57+2.9*d,.4*d,a+3.42*d);
     petal.scale.set(.68*keep,keep,keep);
     petal.visible=t>.055*j&&keep>0;
   }
   pollen.position.set(.075,.049,.052);pollen.scale.setScalar(ease((t-.72)/.25)*keep);
 };
}
export function deskEcho(room){
 const makers={beijing:photo,bled:lake,shanghai:calendar,kamakura:blossom};
 const root=new T.Group();root.name='Keepsake response';root.visible=false;room.group.add(root);
 const parts=new Map();
 let live=null;
 function stop(){if(live)live.group.visible=false;live=null;root.visible=false}
 function clear(){
  stop();root.traverse(o=>{if(o.isMesh){o.material.map?.dispose();o.geometry.dispose();o.material.dispose()}});
  root.clear();parts.clear();
 }
 function play(id,now,quiet){
  stop();if(!makers[id]||!room.pads.has(id))return;
  try{
   let piece=parts.get(id);
   if(!piece){
    const group=new T.Group(),animate=makers[id](group);
    if(!animate)return;
    group.position.copy(room.pads.get(id).home);group.name=id;root.add(group);
    piece={group,animate};parts.set(id,piece);
   }
   live=piece;live.start=now;live.quiet=quiet;
   root.visible=live.group.visible=true;
   live.animate(quiet?.74:0);
  }catch{stop()}
 }
 function step(now,blocked){
  if(!live)return;
  const t=(now-live.start)/1000;
  if(t>=1.68||blocked){stop();return}
  if(!live.quiet)live.animate(Math.max(0,t));
 }
 return {step,play,stop,clear};
}
