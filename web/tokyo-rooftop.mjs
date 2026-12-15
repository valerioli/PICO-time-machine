import * as T from 'three';
import {mountPrint} from './negative.mjs';
import {detailedProps} from '/volunteer-set.mjs';
import {fittedProp} from '/memory-prop-shell.mjs';

const resources=[
 ['post','/tokyo-rail-post-tripo.glb',[.35,.69,.69]],
 ['vent','/tokyo-vent-tripo.glb',[.42,.68,.58]],
 ['relay','/tokyo-relay-tripo.glb',[.312,.211,.286],[0,.140]],
 ['kettle','/tokyo-kettle-tripo.glb',[.134,.191,.174]],
 ['optic','/tokyo-lens-station-tripo.glb',[.266,.182,.151]],
 ['headset','/pico-space-pro-hollow-tripo.glb',[.246,.134,.193]]
];

export async function buildRooftopObjects(parent){
 const loaded=await Promise.allSettled(resources.map(([,url,size,seam])=>fittedProp(url,size,seam)));
 const assets=new Map(resources.map(([name],i)=>[name,loaded[i].status==='fulfilled'?loaded[i].value:null]));
 const headsetAsset=assets.get('headset');
 if(!headsetAsset){
  for(const item of assets.values())item?.dispose();
  throw Error('The PICO Space Pro model could not load');
 }
 const k=detailedProps(parent),{root,mat,group,box,cyl,ball,tube,face,artwork,action}=k;
 const deck=-1.143,ink=mat(0x253438,.63,.42),bronze=mat(0x977854,.39,.69),
  edge=mat(0xa49a80,.33,.66),linen=mat(0xd1c5ac,.82),enamel=mat(0x36565b,.45,.38);
 const paint=artwork(384,128,(c,w,h)=>{
  c.fillStyle='#303c3c';c.fillRect(0,0,w,h);c.strokeStyle='#ac9870';c.lineWidth=5;c.strokeRect(5,5,w-10,h-10);
  c.fillStyle='#e6d4a3';c.font='bold 40px serif';c.fillText('屋上  通信盤',19,62);
  c.font='20px monospace';c.fillText('T  ·  04     点検済',20,104);
 });
 // The original deck is 1.14 m below the fixed eye. These two side consoles
 // leave the banner, tower and elevated train corridor visible between them.
 const near=group(root);const seatedXR=globalThis.document.body.dataset.spatial==='active';
 const patina=artwork(512,288,(c,w,h)=>{
  c.fillStyle='#526360';c.fillRect(0,0,w,h);
  for(let i=1;i<980;i++){const x=((i*2137)%509),y=(i*2011)%283;
   c.fillStyle=i%5?'rgba(37,50,49,.18)':'rgba(189,160,110,.25)';c.fillRect(x,y,1+i%13,1);}
  for(let i=0;i<5;i++){const x=22+i*117;c.fillStyle='rgba(127,98,64,.19)';c.fillRect(x,0,3,24+i*5);}
 });
 patina.roughness=.56;patina.metalness=.34;
 const grain=artwork(512,128,(c,w,h)=>{
  c.fillStyle='#776349';c.fillRect(0,0,w,h);
  for(let i=0;i<115;i++){const y=i*1.14;c.strokeStyle=i%3?'rgba(43,40,34,.36)':'rgba(191,163,109,.47)';c.lineWidth=i%5===0?1.7:.8;
   c.beginPath();c.moveTo(0,y);c.bezierCurveTo(144,y+Math.sin(i)*4,302,y-4,512,y+Math.sin(i*.7)*3);c.stroke();}
  c.fillStyle='rgba(44,54,49,.19)';c.fillRect(0,0,w,h);
 });
 grain.roughness=.49;
 const fast=(base,x,y,z)=>{const screw=cyl(base,x,y,z,.004,.004,.002,edge,12);
  box(base,x,y+.0014,z,.0048,.0007,.0009,ink,.00025);return screw};
 function pedestal(x,z,width,depth,top,service=false){
  const desk=group(near,x,top,z),leg=top-deck-.024;
  box(desk,0,-.017,0,width,.034,depth,ink,.012);
  if(service){
   // A sealed service plinth with a recessed hatch, drip edge and deck shoes.
   box(desk,0,-leg*.50-.023,-.010,width*.83,leg,depth*.79,patina,.012);
   box(desk,0,-leg*.44,depth*.36,width*.72,leg*.61,.014,bronze,.006);
   box(desk,0,-leg*.44,depth*.36+.009,width*.68,leg*.56,.012,ink,.005);
   for(let i=0;i<6;i++)box(desk,-width*.075,-leg*.51+i*.015,depth*.36+.018,width*.39,.004,.010,patina,.0015);
   box(desk,width*.24,-leg*.37,depth*.36+.020,.020,.044,.012,bronze,.003);
   box(desk,0,.0008,0,width-.012,.003,depth-.014,patina,.001);
   for(const sx of [-1,1])for(const sz of [-1,1]){
    const xx=sx*width*.39,zz=sz*depth*.34;box(desk,xx,-leg-.019,zz,.062,.016,.058,bronze);
    fast(desk,xx+sx*.016,-leg-.010,zz);
   }
  }else{
   // A slatted tea shelf on a bolted wet-weather frame, with the family drawer below.
   for(let i=0;i<4;i++)box(desk,0,.001,-depth*.35+i*depth*.23,width-.014,.006,depth*.21,grain,.002);
   box(desk,0,-.081,-.014,width*.90,.096,depth*.75,ink,.007);
   box(desk,0,-.078,depth*.32,width*.86,.076,.015,grain,.004);
   tube(desk,[[-.057,-.072,depth*.36],[-.05,-.080,depth*.40],[.05,-.080,depth*.40],[.057,-.072,depth*.36]],.004,bronze);
   for(const side of [-1,1]){
    const xx=side*width*.38;box(desk,xx,-leg/2-.027,0,.032,leg,depth*.45,ink,.006);
    const brace=box(desk,xx,-.143,-depth*.22,.025,.19,.023,bronze,.004);brace.rotation.x=-.43;
    box(desk,xx,-leg-.021,0,.079,.021,depth*.70,bronze,.005);
    for(const sz of [-1,1])fast(desk,xx,-leg-.009,sz*depth*.24);
    fast(desk,side*width*.455,.005,depth*.365);
   }
  }
  box(desk,0,-.029,depth*.49,width-.028,.007,.008,bronze,.002);
  return desk;
 } const left=pedestal(seatedXR?-.32:-.45,seatedXR?-.50:-.84,seatedXR?.37:.47,.35,seatedXR?-.38:-.48,true);
 const right=pedestal(seatedXR?.46:.42,seatedXR?-.45:-1.06,seatedXR?.48:.60,.30,seatedXR?-.42:-.47);
 const relay=group(left,0,.004,0,.14),cabinet=assets.get('relay');
 relay.name='Rooftop communications cabinet';relay.userData.moving=true;
 const liner=mat(0x7b807b,.72,.13),pad=mat(0x4a4e48,.92,.04),trim=mat(0x718284,.37,.47);
 // The Tripo shell has an open front. A lined cavity and its rails support the pull-out cradle.
 box(relay,0,.107,-.146,.253,.183,.012,liner,.004);
 for(const x of [-.133,.133])box(relay,x,.106,-.003,.012,.190,.285,trim,.004);
 for(const y of [.015,.193])box(relay,0,y,-.002,.268,.016,.286,trim,.004);
 for(const y of [.023,.194])box(relay,0,y,.145,.268,.013,.014,bronze,.003);
 const tray=group(relay,0,.032,0);tray.name='Felt-lined headset cradle';tray.userData.moving=true;
 box(tray,0,-.003,0,.235,.014,.264,trim,.006);
 box(tray,0,.008,.005,.220,.009,.245,pad,.008);
 for(const side of [-1,1]){
  box(tray,side*.120,-.006,0,.011,.010,.274,bronze,.002);
  for(const z of [-.108,.107])fast(tray,side*.119,.005,z);
 }
 const headsetPart=group(tray,0,.013,.004);headsetPart.name='PICO Space Pro';
 const interior=mat(0xd6ab6d,.30,.1);interior.emissive.setHex(0xffca89);interior.emissiveIntensity=.58;
 box(relay,0,.187,.113,.182,.004,.009,interior,.001);
 const cabinetLight=new T.PointLight(0xffd6aa,.34,.53,2);
 cabinetLight.position.set(0,.166,.172);cabinetLight.visible=false;relay.add(cabinetLight);
 const hatch=group(relay,-.139,0,.147);hatch.name='Hinged cabinet door';hatch.userData.moving=true;
 const door=group(hatch,.139,.106,.006);
 box(door,0,0,0,.260,.181,.010,enamel,.005);
 face(door,0,.029,.009,.132,.045,paint);
 for(const y of [.044,.163])cyl(hatch,-.002,y,.009,.006,.006,.027,bronze);
 const latch=group(hatch,.249,.098,.017);box(latch,0,0,0,.032,.040,.018,bronze,.004);
 box(latch,0,.003,.009,.011,.020,.003,edge);
 if(cabinet){
  cabinet.base.rotation.y=cabinet.top.rotation.y=-Math.PI/2;
  cabinet.top.position.set(.139,0,-.147);
  relay.add(cabinet.base);hatch.add(cabinet.top);
 }
 const card=mountPrint(door,.169);
 if(card){card.position.set(-.035,0,-.021);card.rotation.set(0,Math.PI,.026)}
 let panelTarget=0,panelAmount=0,panelFrame=null;
 const relayAction=action('tokyo-relay',latch,{gesture:'press',point:[0,.002,.009],axis:[0,0,-1],radius:.033,travel:.014},[0,-1],a=>{
  latch.position.z=.017-.010*Math.sin(a*Math.PI);
  panelTarget=a===1?1:0;
 });
 function step(now){
  const dt=panelFrame===null?0:Math.min(.055,now-panelFrame);panelFrame=now;
  if(panelAmount===panelTarget)return;
  panelAmount=T.MathUtils.damp(panelAmount,panelTarget,16,dt);
  if(Math.abs(panelAmount-panelTarget)<.0005)panelAmount=panelTarget;
  hatch.rotation.y=-1.86*panelAmount;
  tray.position.z=.091*T.MathUtils.smoothstep(panelAmount,.61,1);
  cabinetLight.visible=panelAmount>.38;
 }
 const headset={
  part:headsetPart,
  hand:{gesture:'grip',point:[0,.064,.113],axis:[0,0,1],radius:.065,travel:.157},
  get exposed(){return panelTarget===1&&panelAmount>.955},
  pull(amount){headsetPart.position.z=.004+.194*amount;headsetPart.position.y=.013+.014*amount**3},
  take(){assets.delete('headset');return {part:headsetPart,dispose:()=>headsetAsset.dispose()}}
 };
 const base=group(right,-.129,.004,.024,-.08),pot=group(base);
 cyl(base,0,.004,0,.085,.086,.008,ink);cyl(base,0,.010,0,.078,.080,.004,bronze);
 if(!assets.get('kettle')){cyl(pot,0,.074,0,.066,.072,.134,linen);cyl(pot,0,.15,0,.046,.058,.021,bronze);}
 // The generated kettle already has a tall bail. Its bronze grip sleeve sits
 // on the crown of that handle and turns with the actual textured kettle.
 const grip=cyl(pot,0,.188,0,.0055,.0055,.042,bronze);grip.rotation.z=Math.PI/2;
 if(!assets.get('kettle'))tube(pot,[[-.056,.117,0],[-.049,.173,0],[0,.188,0],[.049,.173,0],[.056,.117,0]],.004,ink); const cup=group(base,.065,0,.099);cyl(cup,0,.024,0,.029,.024,.044,linen);
 cyl(cup,0,.046,0,.026,.026,.002,mat(0x3f3427,.24));tube(cup,[[.025,.036,0],[.041,.032,0],[.041,.016,0],[.023,.014,0]],.003,bronze);
 const warmer=mat(0x795a38,.48,.42);warmer.emissive.setHex(0xe09436);warmer.emissiveIntensity=.01;
 cyl(base,0,.016,0,.083,.083,.006,warmer,40);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3;box(base,.084*Math.cos(a),.016,.084*Math.sin(a),.007,.007,.007,ink,.001);
 }
 const vaporArt=artwork(96,160,(c,w,h)=>{
  c.lineCap='round';
  for(let i=0;i<6;i++){c.beginPath();c.moveTo(49+i-3,152);c.bezierCurveTo(76-i,115,19+i*2,76,48+i*2,39);
   c.bezierCurveTo(62+i,24,69,18,65+i,8);c.strokeStyle='rgba(236,223,194,'+(.085-i*.008)+')';c.lineWidth=3+i*2;c.stroke();}
 });
 const vaporMat=new T.SpriteMaterial({map:vaporArt.map,transparent:true,opacity:0,depthTest:true,depthWrite:false,toneMapped:false});
 const vapor=new T.Sprite(vaporMat);cup.add(vapor);vapor.scale.set(.053,.091,1);vapor.visible=false;
 let heat=0;
 vapor.onBeforeRender=()=>{const t=performance.now()*.001;vapor.position.set(.004*Math.sin(t*1.6),.090+.006*Math.sin(t*1.35),0);
  vapor.material.opacity=heat*(.58+.14*Math.sin(t*1.75));};
 const kettleAction=action('tokyo-kettle',pot,{gesture:'turn',point:[.015,.188,.004],axis:[0,1,0],radius:.041,travel:.90},[1,0],a=>{
  pot.rotation.y=-a*.90;heat=T.MathUtils.smoothstep(a,.35,.9);warmer.emissiveIntensity=.01+heat*.92;vapor.visible=heat>.01;
 }); const optic=group(right,.143,.004,-.025,-.19);
 if(!assets.get('optic'))box(optic,0,.094,0,.23,.188,.16,ink,.012);
 // Twin saddle cheeks carry the optical barrel at its lower curve, with a
 // lengthwise adjustment rail and four exposed hold-down bolts on the shelf.
 box(optic,0,.006,0,.149,.012,.220,ink,.005);
 for(const side of [-1,1]){
  const xx=side*.050;
  box(optic,xx,.015,0,.017,.015,.196,bronze,.004);
  box(optic,side*.061,.038,-.005,.014,.052,.111,patina,.006);
  const axle=cyl(optic,side*.069,.056,-.004,.011,.011,.014,bronze,20);axle.rotation.z=Math.PI/2;
  for(const sz of [-1,1])fast(optic,side*.062,.014,sz*.090);
 }
 const head=group(optic,0,.077,.136);
 if(!assets.get('optic'))box(head,0,0,0,.117,.103,.012,bronze,.007);
 const lens=mat(0x355b67,.30,.51);
 if(!assets.get('optic'))box(head,0,0,.008,.108,.093,.008,lens,.005);
 const dial=artwork(512,180,(c,w,h)=>{
  c.strokeStyle='#9da98b';c.lineWidth=2;c.beginPath();c.arc(257,91,62,0,Math.PI*2);c.stroke();
  c.fillStyle='#dfd1a7';for(let j=-5;j<=5;j++){c.fillRect(256+j*33,87,1,j%2===0?17:9)}c.fillRect(222,91,70,1);c.fillRect(256,67,1,50);
  c.font='19px monospace';c.fillText('光学  04',17,157);
 });
 dial.transparent=true;dial.depthWrite=false;face(head,0,0,.004,.102,.076,dial);
 const droplets=group(head,0,0,.007);droplets.userData.moving=true;
 for(let i=0;i<16;i++){const x=-.038+((i*19)%37)*.0020,y=-.021+((i*7)%17)*.0025;
  ball(droplets,x,y,0,.0017,.0028,.001,mat(0x8bafb2,.22,.35));}
 const wiper=group(head,-.040,0,.009);
 box(wiper,0,0,0,.007,.060,.004,ink,.0015);box(wiper,0,-.028,.005,.025,.012,.015,bronze,.003);
 const opticAction=action('tokyo-lens',wiper,{gesture:'grip',point:[0,-.025,.008],axis:[1,0,0],radius:.032,travel:.073},[1,0],a=>{
  wiper.position.x=-.040+.080*a;droplets.scale.x=1-a*.96;droplets.position.x=a*.040;
 });
 for(const prop of [base,optic])prop.userData.moving=true;
 k.pack();
 function install(name,support,clone=false){const item=assets.get(name);if(!item)return;const model=clone?item.base.clone(true):item.base;model.rotation.y=name==='kettle'?Math.PI/2:-Math.PI/2;support.add(model)}
 install('headset',headsetPart);install('kettle',pot);install('optic',optic);
 for(const [index,x] of [-2.098,-1.049,1.049,2.098].entries()){
  const mount=group(root,x,deck,-3.13,index%2?Math.PI:0);install('post',mount,index>0);
 }
 for(const [i,x,z,yaw] of [[0,1.47,-2.09,-.36],[1,-2.18,-2.54,.38]]){
  const mount=group(root,x,deck,z,yaw);if(i)mount.scale.setScalar(.78);install('vent',mount,i>0);
 }
 relayAction.reference=relay;kettleAction.reference=base;opticAction.reference=optic;
 return {extras:[relayAction,kettleAction,opticAction],headset,step,dispose(){card?.dispose();vaporMat.dispose();for(const item of assets.values())item?.dispose();k.dispose()}};
}
