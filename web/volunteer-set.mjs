import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {surfaceContact} from '/memory-foregrounds.mjs';

export function detailedProps(parent){
 const root=new T.Group();parent.add(root);const textures=[],materials=new Map(),owned=new Set();
 const mat=(color,rough=.64,metal=0)=>{
  const key=[color,rough,metal].join(',');if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:rough,metalness:metal}));
  return materials.get(key);
 };
 function group(base,x=0,y=0,z=0,yaw=0){const g=new T.Group();base.add(g);g.position.set(x,y,z);g.rotation.y=yaw;return g}
 function mesh(base,geo,material,x=0,y=0,z=0){const o=new T.Mesh(geo,material);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;base.add(o);return o}
 function box(base,x,y,z,w,h,d,m,r=.003){return mesh(base,new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.48,h*.48,d*.48)),m,x,y,z)}
 function cyl(base,x,y,z,top,bottom,h,m,segments=24){return mesh(base,new T.CylinderGeometry(top,bottom,h,segments),m,x,y,z)}
 function ball(base,x,y,z,w,h,d,m){const o=mesh(base,new T.SphereGeometry(1,w<.005?7:12,w<.005?4:8),m,x,y,z);o.scale.set(w,h,d);return o}
 function tube(base,points,r,m){return mesh(base,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(8,points.length*3),r,6),m)}
 function artwork(w,h,draw){const c=globalThis.document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;textures.push(tex);
  const m=new T.MeshStandardMaterial({map:tex,roughness:.85,side:T.DoubleSide});owned.add(m);return m}
 function face(base,x,y,z,w,h,m,top=false){const o=mesh(base,new T.PlaneGeometry(w,h),m,x,y,z);if(top)o.rotation.x=-Math.PI/2;return o}
 function label(bg,fg,title,sub=''){return artwork(512,192,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.font='bold 68px "Microsoft YaHei",sans-serif';c.fillText(title,20,85,470);
  c.font='36px "Microsoft YaHei",sans-serif';c.fillText(sub,22,150,470);
 })}
 function action(id,part,hand,pointerAxis,apply,latch=true){
  part.userData.moving=true;let open=false;
  const pose=a=>apply(open?1-a:a);
  return {id,part,hand,pointerAxis,sound:id,step(a){pose(T.MathUtils.clamp(a,0,1))},finish(){if(latch)open=!open;apply(+open)},reset(){apply(+open)}};
 }
 function pack(){
  root.updateWorldMatrix(true,true);
  function packGroup(base){
   const inverse=base.matrixWorld.clone().invert(),batches=new Map();
   function visit(o){
    if(o!==base&&o.userData.moving){if(!o.isMesh)packGroup(o);return}
    for(const child of [...o.children])visit(child);
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    const batch=batches.get(o.material)??[];batch.push(g);batches.set(o.material,batch);o.removeFromParent();o.geometry.dispose();
   }
   visit(base);for(const [material,geos] of batches){mesh(base,mergeGeometries(geos),material);for(const g of geos)g.dispose()}
  }
  packGroup(root);
 } function dispose(){for(const t of textures)t.dispose();for(const m of materials.values())m.dispose();for(const m of owned)m.dispose()}
 return {root,mat,group,mesh,box,cyl,ball,tube,artwork,face,label,action,pack,dispose};
}

export function createVolunteerSet(parent,tripod,floor){
 const k=detailedProps(parent),{root,mat,group,box,cyl,ball,tube,face,label,artwork,action}=k;
 const iron=mat(0x394647,.43,.54),rubber=mat(0x27312d,.91),steel=mat(0xb6c3be,.31,.66);
 const cream=mat(0xe8d9ba),red=mat(0xa94435),teal=mat(0x436d68,.39,.27),dark=mat(0x343c36);
 const support=group(root,-.361,floor,-.669,.03);
 support.name='Mutianyu volunteer tripod';
 const tray=group(support,-.040,.585+tripod.extension,0);
 const shadow=group(support,0,.001,0,-Math.PI/2);shadow.userData.moving=true;
 for(const [x,z] of [[.257,.264],[0,-.265],[-.258,.265]]){
  surfaceContact(shadow,'Volunteer tripod foot contact',{x,y:0,z,width:.12,depth:.103,color:0x332a20,opacity:.61}).userData.moving=true;
 }
 const radio=group(tray,-.104,0,-.038,.15);
 box(radio,0,.102,0,.154,.201,.074,rubber,.015);
 box(radio,0,.102,.037,.134,.178,.011,teal,.009);
 for(const x of [-.056,.056])for(const y of [.023,.18])
     ball(radio,x,y,.043,.003,.003,.0015,steel);
 face(radio,.006,.119,.043,.086,.018,artwork(384,80,(c,w,h)=>{
     c.fillStyle='#294542';c.fillRect(0,0,w,h);
     c.fillStyle='#eee5be';c.font='bold 47px sans-serif';c.fillText('山口  /  06',36,57);
 }));
 box(radio,0,.074,.045,.101,.052,.008,rubber,.005);
 for(let i=0;i<7;i++)box(radio,0,.053+i*.007,.050,.086,.0027,.002,iron);
 box(radio,.003,.160,.044,.111,.045,.006,dark,.003);
 const dial=artwork(448,164,(c,w,h)=>{
  c.fillStyle='#a4ae86';c.fillRect(0,0,w,h);c.fillStyle='#1c2923';
  c.font='bold 42px sans-serif';c.fillText('CH',18,51);c.font='bold 103px monospace';c.fillText('06',106,120);
  for(let i=0;i<4;i++)c.fillRect(306+i*21,115-i*14,13,16+i*14);
  c.fillRect(17,134,405,4);
 });
 face(radio,.003,.160,.048,.104,.038,dial);
 for(const side of [-1,1])for(let i=0;i<4;i++)box(radio,side*.074,.064+i*.023,0,.006,.007,.050,rubber); cyl(radio,-.05,.237,-.009,.006,.009,.079,rubber);
 cyl(radio,.042,.214,-.006,.021,.020,.018,dark);
 for(const x of [-.057,.057])for(const y of [.031,.181])ball(radio,x,y,.043,.003,.003,.002,steel);
 const ptt=group(radio,-.052,.114,.052);
 box(ptt,0,0,0,.031,.037,.016,red,.006);
 const led=ball(radio,.051,.19,.044,.004,.004,.002,mat(0x456134));
 const log=group(radio,.10,.001,.031,-.20);
 box(log,0,.002,0,.075,.004,.098,cream);
 const records=label('#dfcfac','#3d554c','交班记录','06  山口已接班');
 const logFace=face(log,0,.0041,0,.071,.088,records,true);logFace.userData.moving=true;
 const radioAction=action('shift-radio',ptt,{gesture:'press',point:[0,0,.009],axis:[0,0,-1],radius:.030,travel:.010},[0,-1],a=>{
  ptt.position.z=.052-.010*a;led.material.color.setHex(a>.45?0xffcc61:0x456134);logFace.position.y=.0041+.002*a;
 },false);
 let acknowledged=false;
 const reply=label('#e4d5b6','#744b41','已应答','06  北口收到');
 const releasePTT=radioAction.finish;
 radioAction.finish=()=>{releasePTT();acknowledged=!acknowledged;logFace.material=acknowledged?reply:records};
 const board=group(tray,.095,0,.030,-.14);
 board.scale.setScalar(.79);
 box(board,0,.009,0,.235,.015,.184,mat(0x765c3e),.010);
 const roster=artwork(640,472,(c,w,h)=>{
  c.fillStyle='#ece2c8';c.fillRect(0,0,w,h);c.fillStyle='#53665d';c.fillRect(26,34,588,4);
  c.font='bold 46px "Microsoft YaHei",sans-serif';c.fillText('山口 · 轮值表',38,98);
  c.font='bold 31px "Microsoft YaHei",sans-serif';['08:00   北口   王  芳','10:30   敌楼   陈  伟','13:00   山道   李  林'].forEach((s,i)=>{c.fillText(s,50,171+i*78);c.fillRect(38,188+i*78,550,2)});
  c.strokeStyle='#984f42';c.lineWidth=5;c.strokeRect(463,358,125,68);c.fillStyle='#984f42';c.fillText('已交班',484,401);
 });
 face(board,0,.017,0,.222,.169,roster,true);
 box(board,0,.022,-.075,.10,.011,.02,steel);
 const corner=group(board,.076,.018,.051);corner.userData.moving=true;
 const paper=face(corner,.012,.0004,.009,.047,.048,label('#eedfba','#776b55','✓','08'),true);
 paper.userData.moving=true;
 const rosterAction=action('shift-roster',corner,{gesture:'grip',point:[.012,.004,.018],axis:[-.65,.68,-.33],radius:.035,travel:.056},[0,1],a=>{corner.rotation.x=-a*2.1;corner.rotation.z=a*.38;paper.position.y=.0004+.004*a});
 const cup=group(tray,.198,-.143,.069,-.2);
 box(tray,.099,-.171,.047,.195,.014,.027,iron,.003);
 cyl(cup,0,-.009,0,.057,.053,.016,iron);
 cyl(cup,0,.061,0,.048,.043,.119,teal);cyl(cup,0,.119,0,.048,.048,.008,steel);
 cyl(cup,0,.012,0,.044,.044,.005,steel);
 cyl(cup,0,.102,0,.0478,.0477,.003,cream);
 cyl(cup,0,.108,0,.048,.0479,.0015,cream);
 cyl(cup,0,.1205,0,.041,.04,.005,mat(0x533521,.27));
 tube(cup,[[.043,.091,0],[.076,.089,0],[.078,.041,0],[.043,.037,0]],.006,teal);
 const lid=group(cup,0,.129,0);cyl(lid,0,0,0,.052,.054,.013,cream);box(lid,0,.015,0,.039,.014,.013,teal);
 const steam=group(cup,0,.121,0);steam.userData.moving=true;
 for(let i=0;i<3;i++)tube(steam,[[i*.011-.011,0,0],[i*.01-.017,.021,.005],[i*.012-.004,.043,0],[i*.010-.014,.068,-.004]],.0013,mat(0xdedacf));
 steam.visible=false;
 const teaAction=action('shift-tea',lid,{gesture:'grip',point:[0,.017,0],axis:[0,1,0],radius:.036,travel:.074},[0,1],a=>{
  lid.position.set(a*.066,.129+.071*a,a*.012);lid.rotation.z=-a*.38;steam.visible=a>.24;steam.scale.y=.35+.65*a;
 });
 const tin=group(tray,-.155,-.103,.114,.11);
 box(tray,-.087,-.123,.082,.166,.018,.084,iron,.003);
 box(tin,0,.018,0,.114,.032,.073,steel,.012);
 const shutter=group(tin,0,.04,0);
 box(shutter,0,0,0,.109,.009,.07,mat(0xb78a51,.42,.62),.008);
 for(let i=-2;i<=2;i++)for(const side of [-1,1])ball(shutter,i*.017,.004,side*.013,.004,.0014,.003,dark);
 box(shutter,.031,.009,.001,.014,.005,.033,steel,.002);
 box(tin,0,.034,0,.094,.003,.055,mat(0x976144));
 const warmAction=action('shift-warmer',shutter,{gesture:'grip',point:[.028,.008,0],axis:[1,0,0],radius:.033,travel:.046},[1,0],a=>shutter.position.x=.040*a);
 k.pack();
 tripod.base.rotation.y=-Math.PI/2;support.add(tripod.base);
 return {extras:[radioAction,rosterAction,teaAction,warmAction],dispose(){tripod.dispose();k.dispose()}};
}
