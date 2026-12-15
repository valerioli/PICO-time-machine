import {surfaceContact} from './memory-foregrounds.mjs';
import {finish} from './relic-material.mjs';
﻿import {midnight} from './midnight.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {orientListener,audioOutput} from './festival-audio.mjs';
import {almanac,tearOffSheet} from './shanghai-almanac.mjs';

const PI=Math.PI, floorY=-1.45;
const standard=(color,props={})=>new T.MeshStandardMaterial({color,...props});
const brass=standard(0xaa753a,{metalness:.73,roughness:.32}),trim=standard(0x403b32),ink=standard(0x251e18),bamboo=standard(0xa27c47);
finish(brass,0);brass.color.set(0xd4b48b);
const atlas=new Image();atlas.src='/shanghai-materials.png';
const sourceReady=atlas.decode();
function tile(q,rx,ry,color,roughness){
 const m=standard(color,{roughness});sourceReady.then(()=>{
 const c=document.createElement('canvas');const n=Math.floor(atlas.width/2);c.width=c.height=n;const ctx=c.getContext('2d');ctx.drawImage(atlas,(q%2)*n,Math.floor(q/2)*n,n,n,0,0,n,n);
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=16;t.colorSpace=T.SRGBColorSpace;m.map=t;
 const h=t.clone();h.colorSpace=T.NoColorSpace;m.bumpMap=h;m.bumpScale=q===0?.027:.014;m.roughnessMap=h;m.needsUpdate=true;
 });return m}
const brick=tile(0,3,2,0xb59d89,.95),wood=tile(1,1,1,0x887365,.72),stone=tile(2,1,1,0xc8bca7,.89),slab=tile(3,7,7,0x988776,.62);
const roofTile=tile(3,7,1,0x55504c,.85);
const tileEdges=[0x60574c,0x544c46,0x695c51,0x464342].map(color=>standard(color,{roughness:.87}));
const matCanvas=(draw,w=1024,h=1024)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=16;return new T.MeshBasicMaterial({map:t,side:T.DoubleSide})};
function obj(parent,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
function box(p,x,y,z,w,h,d,m){return obj(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
function tube(p,pts,r,m){return obj(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a))),20,r,8,false),m)}
function ring(p,x,y,z,r,t,m){return obj(p,new T.TorusGeometry(r,t,12,48),m,x,y,z)}
function lamp(p,x,y,z,r=.22){
 const shade=standard(0xa32112,{emissive:0xb93b18,emissiveIntensity:.52,roughness:.81});
 finish(shade,2);shade.color.set(0xffcbb3);shade.emissiveIntensity=.23;const g=new T.Group();g.position.set(x,y,z);p.add(g);
 const shell=obj(g,new T.SphereGeometry(r,36,22),shade);shell.scale.y=1.18;
 for(let n=0;n<10;n++){const a=n*PI/5;const pts=[];for(let k=0;k<9;k++){const b=.22+(PI-.44)*k/8;pts.push([r*Math.sin(b)*Math.cos(a),r*1.18*Math.cos(b),r*Math.sin(b)*Math.sin(a)])}tube(g,pts,.004,brass)}
 for(const sign of [-1,1])obj(g,new T.CylinderGeometry(r*.44,r*.48,.045,28),brass,0,sign*r*1.1,0);
 tube(g,[[0,r,0],[0,r+.16,0],[0,r+.31,0]],.008,ink);for(let i=0;i<7;i++)tube(g,[[0,-r,0],[.013*i-.035,-r-.12,0],[.013*i-.029,-r-.21,0]],.007,shade);return g}
const roomAtlas=new T.TextureLoader().load('/shanghai-interiors.png');roomAtlas.colorSpace=T.SRGBColorSpace;
const rooms=Array.from({length:4},(_,i)=>{const t=roomAtlas.clone();t.repeat.set(.5,.5);t.offset.set(i%2*.5,i<2?.5:0);t.anisotropy=16;return new T.MeshBasicMaterial({map:t,color:0xe6ceaa,toneMapped:false})});
let roomIndex=0;
function windowBay(p,x,y,z,w,h){box(p,x,y,z,w+.12,h+.14,.18,wood);
 obj(p,new T.PlaneGeometry(w-.08,h-.06),rooms[roomIndex++%4],x,y,z+.102);
 for(let n=1;n<5;n++)box(p,x-w/2+w*n/5,y,z+.14,.033,h,.042,trim);
 for(let n=1;n<4;n++)box(p,x,y-h/2+h*n/4,z+.14,w,.04,.05,trim);
 box(p,x,y-h/2-.045,z+.1,w+.22,.085,.31,stone)}
function pitchedRoof(p,width){
 const ridgeY=5.20,ridgeZ=-.83,eaveY=4.37,eaveZ=.72;
 for(const [ya,za,yb,zb] of [[eaveY,-2.37,ridgeY,ridgeZ],[ridgeY,ridgeZ,eaveY,eaveZ]]){
  const rise=yb-ya,run=zb-za;
  const length=Math.hypot(rise,run);
  const roof=box(p,0,(ya+yb)/2,(za+zb)/2,width+.62,.14,length,roofTile);
  roof.rotation.x=-Math.atan2(rise,run);
  for(let i=0;i<=Math.floor((width+.50)/.16);i++){
   const x=-(width+.50)/2+.16*i;
   const tile=obj(p,new T.CylinderGeometry(.048,.052,length+.04,7),tileEdges[i%4],x,(ya+yb)/2+.082,(za+zb)/2);
   tile.rotation.x=Math.atan2(run,rise);
  }
 }
 box(p,0,4.53,-.14,width,.38,.40,brick);
 box(p,0,4.295,.55,width+.50,.126,.23,wood);
 const ridge=obj(p,new T.CylinderGeometry(.092,.092,width+.65,12),tileEdges[1],0,ridgeY+.08,ridgeZ);
 ridge.rotation.z=PI/2;
 for(let i=0;i<Math.floor(width/.32);i++){
  const x=-width/2+.19+.32*i;
  const end=obj(p,new T.CylinderGeometry(.058,.058,.068,10),tileEdges[i%4],x,4.414,.733);
  end.rotation.x=PI/2;
  const rafter=box(p,x,4.318,.415,.052,.062,.58,trim);
  rafter.rotation.x=.14;
 }
}
function facade(p,width,front=false){
 if(front){box(p,-width/4-.59,.38,0,width/2-1.18,3.65,.42,brick);box(p,width/4+.59,.38,0,width/2-1.18,3.65,.42,brick);
 box(p,0,1.72,0,2.39,.96,.42,brick)}else box(p,0,.38,0,width,3.66,.42,brick);
 box(p,0,3.21,-.12,width,2.35,.4,brick);
 for(const x of [-width*.32,0,width*.32]){windowBay(p,x,3.14,.12,1.27,1.26);if(x!==0||!front)windowBay(p,x,.29,.23,1.12,1.02)}
 for(const y of [1.96,2.11,4.33])box(p,0,y,.08,width+.16,.09,.64,stone);
 pitchedRoof(p,width);
 for(let x=-width/2+.25;x<width/2;x+=.6)box(p,x,2.16,.26,.085,.19,.62,wood);
}
function mergeStatic(root){root.updateMatrixWorld(true);const groups=new Map();root.traverse(o=>{if(!o.isMesh)return;let list=groups.get(o.material);if(!list)groups.set(o.material,list=[]);const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geo.applyMatrix4(o.matrixWorld);list.push(geo);o.geometry.dispose()});root.clear();for(const [mat,list] of groups){const merged=mergeGeometries(list);for(const g of list)g.dispose();if(merged)obj(root,merged,mat)}}
export function createShanghai(parent,frames,camera,makeShow=midnight,spatial=false){
 if(makeShow===midnight){const sky=new T.Mesh(new T.SphereGeometry(90,64,32),new T.MeshBasicMaterial({side:T.BackSide,depthWrite:false,color:0x151b29}));parent.add(sky)}
const requestedDoor=new URLSearchParams(location.search).get("door-ab");
const selectedDoor=["mesh","splat"].includes(requestedDoor)?[]:null;
const selectDoor=(id,mesh)=>selectedDoor?.push({id,mesh});
const architecture=new T.Group();parent.add(architecture);
if(spatial)architecture.position.z=-1.35;
const fixed=new T.Group();architecture.add(fixed);const doorZ=-3.8;
const furniture=new T.Group();parent.add(furniture);
 const walls=[[0,doorZ,0,8,true],[0,4.65,PI,8,false],[-4.08,.42,PI/2,8.8,false],[4.08,.42,-PI/2,8.8,false]];
 for(const [x,z,rot,width,f] of walls){const p=new T.Group();fixed.add(p);p.position.set(x,0,z);p.rotation.y=rot;facade(p,width,f)}
 box(fixed,0,floorY-.09,.42,8.5,.18,8.9,slab);
 // Recess beyond the gateway remains visible from either side of the door.
 selectDoor("brickRecess",box(fixed,0,-.32,-5.6,2.7,2.6,.14,brick));windowBay(fixed,-.3,.14,-5.4,.78,.91);
 box(fixed,0,floorY+.045,-4.5,2.65,.08,2.5,stone);
 for(const side of [-1,1]){let x=side*1.06;
 selectDoor(side<0?"stoneLeft":"stoneRight",box(fixed,x,-.04,doorZ+.21,.22,2.83,.42,stone));box(fixed,x,-1.23,doorZ+.24,.37,.4,.52,stone);
 for(const y of [1.18,1.25,1.34])box(fixed,x,y,doorZ+.27,.34,.065,.48,stone);
 box(fixed,x+side*.2,-.15,doorZ+.24,.12,2.45,.12,stone);
 const post=new T.Group();fixed.add(post);post.position.set(side*.92,-.12,doorZ+.12);post.rotation.y=side*(side===1?.79:.12);
 selectDoor(side<0?"woodLeft":"woodRight",box(post,-side*.43,0,0,.86,2.55,.12,wood));
 for(const y of [-.76,.12,.83]){box(post,-side*.43,y,.07,.69,.56,.05,trim);box(post,-side*.43,y,.104,.59,.46,.04,wood)}
 }
 for(let n=0;n<5;n++)box(fixed,0,1.36+n*.09,doorZ+.21,2.68-n*.12,.095,.43+n*.015,stone);
 const ped=new T.Shape();ped.moveTo(-1.31,0);ped.quadraticCurveTo(-.48,.12,0,.58);ped.quadraticCurveTo(.48,.12,1.31,0);ped.lineTo(-1.31,0);obj(fixed,new T.ExtrudeGeometry(ped,{depth:.19,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:3}),stone,0,1.73,doorZ+.17);
 const plaque=matCanvas((g,w,h)=>{g.fillStyle='#37403b';g.fillRect(0,0,w,h);g.strokeStyle='#bd9c64';g.lineWidth=8;g.strokeRect(12,12,w-24,h-24);g.fillStyle='#dcc797';g.textAlign='center';g.font='bold 120px SimSun';for(let i=0;i<5;i++){g.beginPath();g.arc(208+i*56,96,i===2?18:6,0,PI*2);g.fill()}},640,192);
 obj(fixed,new T.PlaneGeometry(.91,.272),plaque,0,1.6,doorZ+.48);
 lamp(fixed,-1.48,.82,doorZ+.68,.245);lamp(fixed,1.48,.82,doorZ+.68,.245);
 for(const x of [-3.8,3.8]){tube(fixed,[[x,.94,-3.5],[x,1.17,-1.1],[x,1.11,2.8]],.028,ink);box(fixed,x*.9,.05,-3.43,.35,.56,.17,standard(0x657669))}
 const meterFace=matCanvas((g,w,h)=>{g.fillStyle='#55625a';g.fillRect(0,0,w,h);g.fillStyle='#20231f';g.fillRect(56,52,400,164);g.fillStyle='#e3daa9';g.font='44px monospace';for(let i=0;i<21;i++)g.fillRect(69+i*17,112,3,i%5?14:32);g.font='27px SimSun';g.fillRect(239,103,4,72);g.fillStyle='#353e39';for(let j=0;j<5;j++)g.fillRect(81,292+j*32,345,12);g.fillStyle='#b8ad8c';for(const xx of [22,490])for(const yy of [24,488]){g.beginPath();g.arc(xx,yy,7,0,PI*2);g.fill()}},512,512);
for(const x of [-3.42,3.42])obj(fixed,new T.PlaneGeometry(.32,.51),meterFace,x,.05,-3.33);
 const tableZ=-2.08;
 const tableGroup=new T.Group();parent.add(tableGroup);
 box(tableGroup,1.06,-.67,tableZ,1.27,.085,.62,wood);
 for(const x of [.53,1.58])for(const z of [tableZ-.24,tableZ+.24]){
  const base=spatial?(floorY+.13)/.52:floorY;
  const top=-.695;
  box(tableGroup,x,(top+base)*.5,z,.053,top-base,.06,wood);
 }
 const radio=new T.Group();tableGroup.add(radio);radio.position.set(1.04,-.36,tableZ);box(radio,0,0,0,.82,.45,.32,finish(standard(0xd7c5ac,{roughness:.47}),3));box(radio,0,0,.17,.75,.38,.027,brass);
 box(radio,0,0,.191,.73,.355,.012,finish(standard(0xe9dfc7,{roughness:.65}),1));
 // The radio chassis and tuning knob stay aligned; four rubber feet fill the cabinet/table gap.
 const tabletop=-.67+.085/2,cabinetBase=radio.position.y-.45/2,footHeight=cabinetBase-tabletop;
 for(const x of [-.30,.30])for(const z of [-.115,.115]){
  box(radio,x,-.225-footHeight/2,z,.064,footHeight,.051,ink);
 }
 surfaceContact(radio,'Radio tabletop contact',{x:0,y:tabletop-radio.position.y+.0006,z:0,width:.94,depth:.39,color:0x34251e,opacity:.56});
 const scaleFace=matCanvas((g,w,h)=>{g.fillStyle='#f5dba1';g.fillRect(0,0,w,h);g.strokeStyle='#442c20';g.fillStyle='#3b251e';g.textAlign='center';g.font='bold 70px Georgia';for(let j=0;j<=40;j++){const x=w*(.07+.86*j/40);g.fillRect(x,h*.58,3,j%5===0?h*.30:h*.15)}g.fillText('88',w*.07,h*.49);g.fillText('101.7',w*(.07+.86*.685),h*.49);g.fillText('108',w*.93,h*.49)},1024,182);
 obj(radio,new T.PlaneGeometry(.70,.125),scaleFace,0,.085,.211);
 
 tube(radio,[[-.32,.24,-.09],[-.17,.67,-.13],[-.09,.89,-.16]],.006,brass);
 const calendarPos=spatial?new T.Vector3(-.30,-.17,-.59):new T.Vector3(-1.06,-.04,-3.287);
 const {x:cx,y:cy,z:cz}=calendarPos;
 const calendarScale=spatial?.68:1.12;
 if(spatial){
  const supportTop=cy-.283*calendarScale;
  box(furniture,cx,supportTop-.0175,cz-.061,.36,.035,.29,wood);
  box(furniture,cx,supportTop+.15,cz-.055,.26,.30,.033,wood);
  for(const dx of [-.13,.13])for(const dz of [-.117,.093])
   box(furniture,cx+dx,(floorY+supportTop)*.5,cz+dz,.035,supportTop-floorY,.035,wood);
  tableGroup.scale.setScalar(.52);tableGroup.position.set(-.23,-.13,.40);
 }else{
  obj(fixed,new T.CylinderGeometry(.009,.009,.108,10),brass,cx,cy+.337*calendarScale,cz-.053).rotation.x=PI/2;
 }
const doorAB=selectedDoor && setupDoorAB(parent,selectedDoor,requestedDoor);
mergeStatic(fixed);fixed.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 const knob=new T.Group();radio.add(knob);knob.position.set(.194,-.08,.235);
 obj(knob,new T.CylinderGeometry(.062,.062,.052,32),brass).rotation.x=PI/2;
 box(knob,0,.030,.029,.011,.045,.008,new T.MeshBasicMaterial({color:0xeee0aa}));
 obj(knob,new T.CylinderGeometry(.105,.105,.069,24),new T.MeshBasicMaterial({visible:false})).rotation.x=PI/2;
const stationX=(.739+.602*.685);box(radio,stationX-1.04,.052,.222,.014,.058,.004,new T.MeshBasicMaterial({color:0xe22f20}));const needle=box(radio,.739-1.04,.089,.227,.010,.118,.009,new T.MeshBasicMaterial({color:0x644427}));
const knocker=ring(architecture,-.40,.04,doorZ+.42,.105,.021,brass);obj(architecture,new T.SphereGeometry(.055,20,16),brass,-.40,.14,doorZ+.42);
 const handleTarget=obj(knocker,new T.SphereGeometry(.15,12,8),new T.MeshBasicMaterial({visible:false}));const warm=new T.PointLight(0xffad59,4,10,2);warm.position.set(-.58,.18,-3.46);parent.add(warm);
 const rim=new T.PointLight(0xffbd75,5.5,11,2);rim.position.set(1.28,1.24,-1.66);parent.add(rim);const shadow=new T.SpotLight(0xffd39d,28,13,.94,.65,1.5);shadow.position.set(-1.5,2.8,-1.1);shadow.target.position.set(.15,-.9,-3);shadow.castShadow=true;shadow.shadow.mapSize.set(1024,1024);shadow.shadow.bias=-.0006;parent.add(shadow,shadow.target);
 const flash=new T.PointLight(0xffb34d,0,23,1.4);flash.position.set(-.6,3,-2);parent.add(flash);
 const footstool=new T.Group();
 const souvenirPos=spatial?new T.Vector3(-.085,-.48,-.36):new T.Vector3(.09,-.77,-2.13);
 const stoolScale=spatial?.62:1;
 footstool.scale.setScalar(stoolScale);
 footstool.position.copy(souvenirPos);footstool.position.y-=.04*stoolScale;
 const legBase=(floorY-footstool.position.y)/stoolScale,legTop=-.02;
 furniture.add(footstool);
 box(footstool,0,.01,0,.44,.06,.36,wood);
 const paperContact=surfaceContact(footstool,'Almanac stool contact',{x:0,y:.0405,z:0,width:.41,depth:.28,color:0x392c23,opacity:.50});
 paperContact.visible=false;
 for(const x of [-.161,.161])for(const z of [-.116,.116])box(footstool,x,(legBase+legTop)/2,z,.049,legTop-legBase,.049,wood);
 for(const x of [-.158,.158])box(footstool,x,-.146,0,.045,.034,.248,wood);
 const lightTexture=matCanvas((g,w,h)=>{const grad=g.createLinearGradient(0,0,w,0);grad.addColorStop(0,'rgba(255,171,65,0)');grad.addColorStop(.5,'rgba(255,197,101,.9)');grad.addColorStop(1,'rgba(255,171,65,0)');g.fillStyle=grad;g.fillRect(0,0,w,h)},128,128);
const spill=obj(parent,new T.PlaneGeometry(.14,2.15),new T.MeshBasicMaterial({map:lightTexture.map,transparent:true,depthWrite:false,opacity:.25}),-.02,-.18,-4.02);
 const mirror=spatial?null:new Reflector(new T.CircleGeometry(1,64),{color:0x77726b,textureWidth:640,textureHeight:360,clipBias:.004,multisample:0});
 if(mirror){parent.add(mirror);mirror.rotation.x=-PI/2;mirror.scale.set(1.42,.52,1);mirror.position.set(.27,floorY+.012,-3.05)}
 const gleams=new T.Group();parent.add(gleams);const wetGlow=new T.MeshBasicMaterial({color:0xffb663,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
for(let n=0;n<45;n++){const band=obj(gleams,new T.PlaneGeometry(.018+(n%7)*.017,.008+(n%3)*.004),wetGlow,.14+Math.sin(n*7.31)*.22,floorY+.017,-3.04+Math.sin(n*5.13)*.38);band.rotation.x=-PI/2}
 const date=almanac(true),calendarPage=tearOffSheet();
 date.position.copy(calendarPos);calendarPage.position.copy(calendarPos);
 date.scale.setScalar(calendarScale);calendarPage.scale.setScalar(calendarScale);
 parent.add(date,calendarPage);
 architecture.add(warm,rim,shadow,shadow.target,spill,gleams);
 const show=makeShow(parent,flash,wetGlow);
 let time=0,knock=-9,level=0;const sound=new Sound();
 function tune(change){
  const previous=level;level=T.MathUtils.clamp(level+change,0,1);
  knob.rotation.z=-level*4.8;needle.position.x=.739-1.04+.602*level;
  return {frequency:88+20*level,signal:sound.tune(level),changed:previous!==level};
 }
 frames.push((t,listener=camera)=>{time=t;show.update(listener);orientListener(sound.ctx,listener);const k=Math.max(0,1-(t-knock)/1.6);knocker.rotation.x=k*Math.sin((t-knock)*18)*.59;warm.intensity=4+15*k;spill.material.opacity=.22+k*.7});
 return {prepare(){
  sound.prepare();show.prepare();
  if(spatial){
   const pos=radio.getWorldPosition(new T.Vector3());
   sound.radio.positionX.value=pos.x;sound.radio.positionY.value=pos.y;sound.radio.positionZ.value=pos.z;
  }
 },knocker,knob,calendarPos,calendarPage,souvenirPos,paperContact,
  get showTime(){return show.time??0},
  knock(reply=true){knock=time;sound.knock(reply)},
  tear(){show.begin();sound.chime();sound.midnightMusic()},
  tune(dx){return tune(dx/145)},
  turnKnob(radians){return tune(-radians/(PI/4))},
  dialogue(value){sound.dialogue(value);show.dialogue?.(value)},
  media(){return [sound.station,sound.song,sound.reply].filter(Boolean)},
  silence(){sound.silence();show.silence?.()},setTrack:src=>sound.track(src),dispose(){doorAB?.dispose();show.dispose();sound.close();mirror?.dispose()}};
}
class Sound{
 init(){
  if(this.ctx)return;
  const audio=this.ctx=new AudioContext();
  this.mix=audio.createGain();this.mix.connect(audioOutput(audio));
  this.radio=this.emitter(1.04,-.39,-2.08);
  this.door=this.emitter(-.40,.04,-3.40);
  this.filter=audio.createBiquadFilter();
  this.filter.type='lowpass';this.filter.frequency.value=720;
  this.filter.connect(this.radio);
  const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*.1;
  this.noise=audio.createBufferSource();this.noise.buffer=noise;this.noise.loop=true;
  this.gain=audio.createGain();this.gain.gain.value=0;
  const staticBand=audio.createBiquadFilter();
  staticBand.type='bandpass';staticBand.frequency.value=2200;staticBand.Q.value=.8;
  this.noise.connect(this.gain).connect(staticBand).connect(this.radio);this.noise.start();
 }
 emitter(x,y,z){
  const panner=this.ctx.createPanner();
  panner.panningModel='HRTF';panner.refDistance=2;panner.rolloffFactor=.45;
  panner.positionX.value=x;panner.positionY.value=y;panner.positionZ.value=z;
  panner.connect(this.mix);return panner;
 }
 prepare(){
  this.init();this.ctx.resume().catch(()=>{});
  if(!this.station){
   this.station=new Audio('/shanghai-1017-1999.mp3');this.station.loop=true;this.station.preload='auto';
   this.stationGain=this.ctx.createGain();this.stationGain.gain.value=0;
   this.ctx.createMediaElementSource(this.station).connect(this.stationGain).connect(this.filter);
   this.reply=new Audio('/cosy-door.wav');
   this.ctx.createMediaElementSource(this.reply).connect(this.door);
  }
 }
 tone(hz,sec,volume){
  this.init();const a=this.ctx,o=a.createOscillator(),g=a.createGain();
  o.frequency.value=hz;g.gain.setValueAtTime(volume,a.currentTime);
  g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+sec);
  o.connect(g).connect(this.door);o.start();o.stop(a.currentTime+sec);
  o.onended=()=>{o.disconnect();g.disconnect()};
 }
 chime(){this.tone(523.25,2,.16);this.tone(784.9,2.5,.095)}
 knock(reply){this.prepare();this.tone(115,.18,.23);this.tone(710,.32,.09);if(reply){this.reply.currentTime=0;this.reply.play().catch(()=>{})}}
 track(src){this.init();this.song?.pause();this.song=new Audio(src);this.song.loop=true;this.ctx.createMediaElementSource(this.song).connect(this.filter)}
 tune(level){
  this.prepare();
  const detune=Math.abs(88+20*level-101.7);
  const signal=1-T.MathUtils.smoothstep(detune,.05,1.80);
  const clarity=1-T.MathUtils.smoothstep(detune,.07,.92);
  const time=this.ctx.currentTime;
  clearTimeout(this.detuneTimer);
  this.stationGain.gain.setTargetAtTime(.78*signal,time,.105);
  this.filter.frequency.cancelScheduledValues(time);
  this.filter.frequency.setTargetAtTime(T.MathUtils.lerp(1120,12200,clarity),time,.09);
  this.gain.gain.cancelScheduledValues(time);
  this.gain.gain.setTargetAtTime(.30*(1-signal),time,.08);
  this.gain.gain.setTargetAtTime(.075*(1-signal)*signal,time+.45,.23);
  if(signal>0){
   if(this.station.paused)this.station.play().catch(()=>{});
   this.song?.pause();
  }else{
   if(!this.station.paused)this.detuneTimer=setTimeout(()=>this.station.pause(),490);
   this.song?.play().catch(()=>{});
  }
  return signal;
 }
 midnightMusic(){if(!this.song)return;const t=this.ctx.currentTime;this.filter.frequency.cancelScheduledValues(t);this.filter.frequency.setValueAtTime(650,t);this.filter.frequency.exponentialRampToValueAtTime(15000,t+2.4);this.song.play().catch(()=>{})}
 dialogue(speaking){if(speaking)this.reply?.pause();if(this.mix)this.mix.gain.setTargetAtTime(speaking?.62:1,this.ctx.currentTime,.12)}
 silence(){clearTimeout(this.detuneTimer);this.station?.pause();this.song?.pause();this.reply?.pause();if(this.mix){
  this.mix.gain.cancelScheduledValues(this.ctx.currentTime);
  this.mix.gain.setTargetAtTime(0,this.ctx.currentTime,.04);
 }}
 close(){this.silence();this.ctx?.close().catch(()=>{})}
}








// Each instance is a finite 3-D Gaussian on a UV-mapped authored surface.
// Project all three covariance axes independently for each XR eye.
function gaussianFace(source,group){
 const {geometry,material}=source;
 const {position,uv}=geometry.attributes;
 const corners={};
 for(let i=group.start;i<group.start+group.count;i++){
  const j=geometry.index.getX(i);
  corners[uv.getX(j)+','+uv.getY(j)]=new T.Vector3().fromBufferAttribute(position,j);
 }
 const origin=corners['0,0'],u=corners['1,0'].clone().sub(origin),v=corners['0,1'].clone().sub(origin);
 const nu=Math.ceil(u.length()/.064),nv=Math.ceil(v.length()/.064);
 const mid=origin.clone().addScaledVector(u,.5).addScaledVector(v,.5);
 const normal=new T.Vector3().crossVectors(u,v).normalize();
 const centers=[],coords=[];
 for(let y=0;y<nv;y++)for(let x=0;x<nu;x++){
  const s=(x+.5)/nu,t=(y+.5)/nv;
  centers.push(...u.clone().multiplyScalar(s-.5).addScaledVector(v,t-.5).toArray());
  coords.push(s,t);
 }
 const g=new T.InstancedBufferGeometry();
 g.setIndex([0,1,2,0,2,3]);
 const attr=(name,data,size)=>g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 attr('position',[-1,-1,0,1,-1,0,1,1,0,-1,1,0],3);
 attr('normal',Array.from({length:4},()=>normal.toArray()).flat(),3);
 attr('uv',[0,0,1,0,1,1,0,1],2);
 g.setAttribute('center',new T.InstancedBufferAttribute(new Float32Array(centers),3));
 g.setAttribute('centerUV',new T.InstancedBufferAttribute(new Float32Array(coords),2));
 g.instanceCount=nu*nv;
 g.boundingSphere=new T.Sphere(new T.Vector3(),.5*Math.hypot(u.length(),v.length())+.16);
 const m=material.clone();m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true;
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{faceU:{value:u},faceV:{value:v},sigma:{value:new T.Vector3(.89/nu,.79/nv,.008)}});
  projectGaussian(shader);
 };
 const mesh=new T.Mesh(g,m);mesh.position.copy(mid);mesh.receiveShadow=true;
 // Write only the Gaussian-covered source-plane depth before blending. This
 // also occludes transparent props behind the doorway without a mesh depth fill.
 const depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
 depth.onBeforeCompile=shader=>{m.onBeforeCompile(shader);
  shader.fragmentShader=shader.fragmentShader.replace('radius2>9.','radius2>6.25');};
 const prepass=new T.Mesh(g,depth);mesh.add(prepass);
 return mesh;
}
function setupDoorAB(parent,sources,initialMode){
 const originalMats=sources.map(({mesh})=>mesh.material);
 const shadowOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
 const originals=new T.Group(),splats=new T.Group(); parent.add(originals,splats);
 const sampleRecords=[];const anchors={},bounds=new T.Box3();let count=0,faces=0,disposed=false,built=false,requested=initialMode;
 for(const {id,mesh} of sources){
  originals.attach(mesh);mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.geometry.computeBoundingBox();
  const box=mesh.geometry.boundingBox,center=box.getCenter(new T.Vector3());center.z=box.max.z;
  anchors[id]=mesh.localToWorld(center).toArray();bounds.expandByObject(mesh);
 }
 const apply=()=>{splats.visible=built && requested==='splat';sources.forEach(({mesh},i)=>{mesh.material=splats.visible?shadowOnly:originalMats[i]});};
 const api={samples:()=>structuredClone(sampleRecords),anchors:()=>structuredClone(anchors),stats:()=>({requested,effective:splats.visible?'splat':'mesh',effectiveMode:splats.visible?'splat':'mesh',surfaces:sources.length,faces,splats:count,bounds:[bounds.min.toArray(),bounds.max.toArray()],anchors:structuredClone(anchors)}),
  setMode(mode){if(disposed||!['mesh','splat'].includes(mode))return false;requested=mode;apply();return true;}};
 apply();window.oldDaysDoorAB=api;
 api.ready=sourceReady.then(()=>{
  if(disposed)return;
  for(const {id,mesh} of sources){
   const part=new T.Group();splats.add(part);part.position.copy(mesh.position);part.quaternion.copy(mesh.quaternion);part.scale.copy(mesh.scale);
   for(const group of mesh.geometry.groups){const face=gaussianFace(mesh,group);part.add(face);count+=face.geometry.instanceCount;faces++;
    if(group.materialIndex===4){
     const geo=face.geometry,i=Math.floor(geo.instanceCount/2);
     const uv=new T.Vector2().fromBufferAttribute(geo.attributes.centerUV,i);
     const tex=mesh.material.map, pixel=tex.transformUv(uv.clone()),img=tex.image;
     const xy=[Math.min(img.width-1,Math.floor(pixel.x*img.width)),Math.min(img.height-1,Math.floor(pixel.y*img.height))];
     const point=new T.Vector3().fromBufferAttribute(geo.attributes.center,i).add(face.position);
     sampleRecords.push({id,uv:uv.toArray(),position:mesh.localToWorld(point).toArray(),rgba:[...img.getContext('2d').getImageData(...xy,1,1).data]});
    }}
  }
  built=true;apply();return api.stats();
 });
 return {dispose(){disposed=true;if(window.oldDaysDoorAB===api)delete window.oldDaysDoorAB;
  splats.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});splats.removeFromParent();
  shadowOnly.dispose();for(const {mesh} of sources)mesh.geometry.dispose(); originals.removeFromParent();
 }};
}

export function projectGaussian(shader,axisStorage='uniform'){
  shader.vertexShader='attribute vec3 center; attribute vec2 centerUV; '+axisStorage+' vec3 faceU,faceV,sigma; varying vec2 weightCoord,faceUV; varying float facing;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
   vec4 cp=projectionMatrix*modelViewMatrix*vec4(center,1.);
   vec2 nd=cp.xy/cp.w;
   vec4 a=projectionMatrix*vec4(mat3(modelViewMatrix)*faceU,0.);
   vec4 b=projectionMatrix*vec4(mat3(modelViewMatrix)*faceV,0.);
   vec4 n=projectionMatrix*vec4(mat3(modelViewMatrix)*normal,0.);
   vec2 ja=(a.xy-nd*a.w)*sigma.x/cp.w,jb=(b.xy-nd*b.w)*sigma.y/cp.w,jn=(n.xy-nd*n.w)*sigma.z/cp.w;
   float xx=max(1.e-15,ja.x*ja.x+jb.x*jb.x+jn.x*jn.x),xy=ja.x*ja.y+jb.x*jb.y+jn.x*jn.y;
   float l=sqrt(xx),k=xy/l;
   weightCoord=position.xy*3.;
   vec2 off=vec2(l*weightCoord.x,k*weightCoord.x+sqrt(max(1.e-15,ja.y*ja.y+jb.y*jb.y+jn.y*jn.y-k*k))*weightCoord.y);
   vec2 target=nd+off,A=a.xy-target*a.w,B=b.xy-target*b.w,R=cp.w*off;
   float det=A.x*B.y-A.y*B.x;
   vec2 delta=vec2(R.x*B.y-R.y*B.x,A.x*R.y-A.y*R.x)/(abs(det)<1.e-9?1.e-9:det);
   faceUV=centerUV+delta;
   facing=dot(normalMatrix*normal,-(modelViewMatrix*vec4(center,1.)).xyz);
   vec3 planePoint=center+faceU*delta.x+faceV*delta.y;
  `+T.ShaderChunk.uv_vertex.replace(/\b(?:MAP_UV|BUMPMAP_UV|ROUGHNESSMAP_UV|NORMALMAP_UV|EMISSIVEMAP_UV|uv)\b/g,'faceUV'))
  .replace('#include <begin_vertex>','vec3 transformed=planePoint;');
  shader.fragmentShader='varying vec2 weightCoord,faceUV; varying float facing;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   float radius2=dot(weightCoord,weightCoord);
   if(facing<=0. || radius2>9. || min(faceUV.x,faceUV.y)<0. || max(faceUV.x,faceUV.y)>1.) discard;
   diffuseColor.a*=.995*exp(-.5*radius2);
   #include <map_fragment>`);
}
