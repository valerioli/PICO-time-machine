import * as T from 'three';
// One negative per playthrough. No camera access, file or network calls.
let negative=null;
export const printNow=()=>negative;
export function emptyRoll(){negative=null}
function pass(g){
 g.fillStyle='#fdf0ce';g.fillRect(-92,0,184,212);g.shadowBlur=g.shadowOffsetY=0;
 g.fillStyle='#b63530';g.fillRect(-88,5,176,48);
 g.fillStyle='#fff5d9';g.textAlign='center';g.font='bold 24px sans-serif';g.fillText('BEIJING 08',0,38);
 g.fillStyle='#a82b23';g.font='bold 48px sans-serif';g.fillText('志愿者',0,113);
 g.fillStyle='#233946';g.font='bold 26px serif';g.fillText('慕田峪',0,157);
 g.fillStyle='#b63530';g.fillRect(-80,179,160,12);
}
export function lanyard(seat){
 const arm=new T.Group();seat.add(arm);arm.position.set(-.345,.26,.028);
 const canvas=document.createElement('canvas');canvas.width=184;canvas.height=212;
 const ctx=canvas.getContext('2d');ctx.translate(92,0);pass(ctx);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const paper=new T.MeshStandardMaterial({map,roughness:.77,side:T.DoubleSide});
 const badge=new T.Mesh(new T.PlaneGeometry(.127,.146),paper);
 badge.position.y=-.211;arm.add(badge);
 const red=new T.MeshStandardMaterial({color:0xad1621,roughness:.76,side:T.DoubleSide});
 const ribbon=new T.PlaneGeometry(.016,.151);
 for(const side of [-1,1]){
   const band=new T.Mesh(ribbon,red);arm.add(band);band.position.set(.024*side,-.069,.001);
   band.rotation.z=-side*.32;
 }
 return {stow(){arm.visible=false},get angle(){return arm.rotation.z},step(t){arm.rotation.z=.115*Math.sin(2.2*t)+.038*Math.sin(3.7*t);arm.rotation.y=.12*Math.sin(t*1.5)},
 dispose(){arm.removeFromParent();map.dispose();paper.dispose();red.dispose();ribbon.dispose();badge.geometry.dispose()}};
}
export function expose(sky,eye,time,angle=0){
 if(negative||!sky?.width)return;
 try{
 const gaze=eye.getWorldDirection(new T.Vector3()),x=T.MathUtils.clamp(gaze.x,-.5,.5),y=T.MathUtils.clamp(gaze.y,-.8,.25);
 const n=(Math.floor(time*7)+Math.round((x+1)*431+(y+1)*907))%10000,roll=String(n).padStart(4,'0');
 const c=document.createElement('canvas');c.width=768;c.height=576;
 const g=c.getContext('2d');g.fillStyle='#fff2d5';g.fillRect(0,0,768,576);
 g.save();g.beginPath();g.rect(22,22,724,456);g.clip();
 g.filter='sepia(15%) contrast(135%) saturate(132%) brightness(85%)';
 g.drawImage(sky,sky.width*(.532+x*.042),sky.height*(.35-y*.052),sky.width*.157,sky.height*.25,22,22,724,456);
 g.filter='none';
 const glow=g.createLinearGradient(0,0,755,200);glow.addColorStop(0,'#d5592782');glow.addColorStop(.32,'#e5852212');glow.addColorStop(1,'#18152150');g.fillStyle=glow;g.fillRect(0,0,768,480);
 g.save();g.translate(206-x*100+330*Math.sin(angle),243+y*51);g.rotate(-angle);
 g.shadowColor='#29120cac';g.shadowBlur=14;g.shadowOffsetY=8;
 for(const side of [-1,1]){
 g.beginPath();g.moveTo(0,0);g.lineTo(side*116,-383);g.strokeStyle='#962429';g.lineWidth=23;g.stroke();
 g.lineWidth=2;g.strokeStyle='#ff9c6d';g.stroke()}
 g.fillStyle='#bfb398';g.fillRect(-15,-26,30,46);
 pass(g);g.restore();
 let seed=n;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<96;i++){g.fillStyle='rgba(255,249,227,'+(.18+rnd()*.7)+')';g.beginPath();g.arc(rnd()*768,rnd()*478,1+Math.pow(rnd(),4)*7,0,Math.PI*2);g.fill()}
 g.restore();
 g.fillStyle='#573c2d';g.font='bold 39px serif';g.fillText('慕田峪   2008',36,541);
 g.fillStyle='#a4392a';g.font='bold 44px monospace';g.fillText('A·'+roll,550,542);
 for(let i=0;i<4300;i++){g.fillStyle=i%2?'#381c1014':'#ffffff19';g.fillRect(rnd()*768,rnd()*576,2,2)}
 negative={canvas:c,roll,angle};
 }catch{negative=null}
}
export function mountPrint(parent,width){
 if(!negative)return null;
 const texture=new T.CanvasTexture(negative.canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const mat=new T.MeshStandardMaterial({map:texture,roughness:.82,side:T.DoubleSide,emissive:0xffe4bb,emissiveMap:texture,emissiveIntensity:.07,color:0xc6bda9});
 const geo=new T.PlaneGeometry(width,width*.75,12,2),p=geo.attributes.position;
 for(let i=0;i<p.count;i++)p.setZ(i,.018*width*(p.getX(i)/width)**2);
 geo.computeVertexNormals();
 const print=new T.Mesh(geo,mat);print.name='Mutianyu A'+negative.roll;
 print.userData.moving=true;print.receiveShadow=true;parent.add(print);
 print.dispose=()=>{print.removeFromParent();mat.dispose();geo.dispose();texture.dispose()};
 return print;
}
