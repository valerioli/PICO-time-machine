import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {finish} from './relic-material.mjs';
import {buildBicycleForeground,buildFestivalForeground} from './memory-foregrounds.mjs';

function surface(color, roughness=.69, metalness=0) {
    return new T.MeshStandardMaterial({color,roughness,metalness});
}

function put(root, geometry, material, x=0, y=0, z=0) {
    const piece=new T.Mesh(geometry,material);
    piece.position.set(x,y,z);
    piece.castShadow=piece.receiveShadow=true;
    root.add(piece);
    return piece;
}

function box(root,w,h,d,material,x=0,y=0,z=0,r=.012) {
    return put(root,new RoundedBoxGeometry(w,h,d,2,r),material,x,y,z);
}

function round(root,rt,rb,h,material,x=0,y=0,z=0) {
    return put(root,new T.CylinderGeometry(rt,rb,h,38),material,x,y,z);
}

function hose(root, points, radius, material) {
    const spline=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));
    return put(root,new T.TubeGeometry(spline,26,radius,9,false),material);
}

function hotSpot(root, width, height, depth) {
    const interaction=new T.MeshBasicMaterial({visible:false});
    return put(root,new T.BoxGeometry(width,height,depth),interaction);
}

function table(root, wood, dark, metal, size=1) {
    const t=new T.Group();
    t.position.set(0,-.694,-1.31);
    t.scale.setScalar(size);
    root.add(t);
    box(t,2.2,.074,.66,wood,0,0,0,.026);
    box(t,2.08,.10,.604,dark,0,-.085,0,.017);
    for(const x of [-.91,.91])for(const z of [-.24,.24]){
        box(t,.062,.70,.066,dark,x,-.43,z,.011);
        box(t,.075,.05,.081,metal,x,-.76,z);
    }
    for(let i=0;i<4;i++){
        const x=(i-1.5)*.58;
        round(t,.013,.013,.008,metal,x,.042,.265);
        box(t,.012,.002,.004,dark,x,.047,.265,.001);
    }
    return t;
}

function light(root, color, strength, x,y,z) {
    const lamp=new T.PointLight(color,strength,4,2);
    lamp.position.set(x,y,z);
    root.add(lamp);
    return lamp;
}

function lamp(root, brass, dark, x,y,z) {
    const iron = surface(0x353029,.5,.55);
    const group=new T.Group();group.position.set(x,y,z);root.add(group);
    round(group,.118,.126,.064,brass,0,.037,0);
    round(group,.083,.101,.083,iron,0,.091,0);
    round(group,.08,.08,.021,brass,0,.257,0);
    round(group,.053,.081,.053,brass,0,.285,0);
    for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        round(group,.008,.008,.194,iron,.078*Math.sin(a),.174,.078*Math.cos(a));
    }
    const glass=new T.MeshPhysicalMaterial({color:0xefbe7d,roughness:.17,metalness:.12,
        transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide});
    const chimney=put(group,new T.SphereGeometry(.083,32,18),glass,0,.171,0);
    chimney.scale.y=1.14;
    chimney.castShadow=false;
    const glow=new T.MeshStandardMaterial({color:0x915a25,emissive:0xffb257,emissiveIntensity:.26});
    put(group,new T.SphereGeometry(.036,24,14),glow,0,.166,0).scale.y=1.43;
    hose(group,[[-.058,.286,0],[-.093,.432,0],[0,.482,0],[.092,.432,0],[.058,.284,0]],.008,dark);
    const point=light(group,0xffb371,.36,0,.23,.10);
    return {group,glow,point};
}

function document(root,paper,ink,x,y,z,angle) {
    const card=new T.Group();root.add(card);card.position.set(x,y,z);card.rotation.y=angle;
    for(let i=0;i<7;i++)box(card,.38,.002,.272,paper,0,i*.003,0,.002);
    for(let j=0;j<5;j++)box(card,.21+(j%3)*.027,.001,.0035,ink,-.028,.019,-.09+j*.035,.0007);
    box(card,.012,.002,.24,ink,-.16,.021,0,.001);
    return card;
}

function makeObservation(root,palette,lunar) {
    const {wood,brass,dark,paper}=palette;
    const cabinet=new T.Group();root.add(cabinet);cabinet.position.set(0,-.715,-1.56);
    const shell=lunar?surface(0xc7cdd0,.48,.25):wood;
    const paint=lunar?surface(0x29394c,.49,.18):surface(0x617678,.63,.27);
    const face = box(cabinet,2.39,.115,.86,shell,0,0,0,.035);
    face.rotation.x=.068;
    box(cabinet,2.32,.34,.62,paint,0,-.23,.019,.031);
    box(cabinet,1.9,.075,.4,dark,0,-.427,.1,.027);
    for(const x of [-1.005,1.005])box(cabinet,.12,.65,.38,paint,x,-.45,-.086,.016);
    const lampOn=new T.MeshStandardMaterial({color:0x2f696d,emissive:0x67e3da,emissiveIntensity:.24});
    const warm=new T.MeshStandardMaterial({color:0xeaa76c,emissive:0xffa83f,emissiveIntensity:.42});
    for(let i=0;i<11;i++){
        const x=(i-5)*.155;
        round(cabinet,.02,.024,.041,i%3===0?warm:lampOn,x,.085,.295);
        box(cabinet,.045,.020,.034,dark,x,.067,.194,.005);
    }
    const meter=new T.Group();meter.position.set(-.60,.146,-.11);meter.rotation.x=-.30;cabinet.add(meter);
    box(meter,.51,.26,.075,dark,0,0,0,.027);
    box(meter,.439,.198,.012,paint,0,0,.043,.018);
    for(let i=0;i<17;i++){
        const a=(i-8)*Math.PI/24;
        box(meter,.008,.022,.005,paper, .158*Math.sin(a),-.047+.126*Math.cos(a),.052,.002).rotation.z=-a;
    }
    const needle=box(meter,.008,.113,.006,warm,-.04,-.02,.056,.002);
    needle.rotation.z=.57;
    document(cabinet,paper,dark,-.10,.071,.032,.18).scale.setScalar(.83);
    const set=new T.Group();root.add(set);set.position.set(.41,-.45,-1.25);
    box(set,.42,.075,.23,paint,0,-.135,0,.017);
    box(set,.33,.025,.056,dark,0,-.087,.01,.01);
    for(const x of [-.135,.135])round(set,.014,.014,.045,brass,x,-.074,.062);
    const slide=new T.Group();set.add(slide);slide.position.set(-.082,-.065,.01);
    round(slide,.021,.021,.103,brass,0,.059,0);
    round(slide,.048,.037,.043,paint,0,.117,0);
    round(slide,.045,.045,.009,lampOn,0,.144,0);
    hotSpot(set,.47,.236,.31);
    const glow=light(root,lunar?0x7bd6ff:0xffc685,.8,.59,-.35,-1.05);
    for(const x of [-1.8,1.8]){
        const strut=box(root,.135,.87,.18,paint,x,-.611,-1.86,.026);
        strut.rotation.z=x>0?-.27:.27;
        for(let n=0;n<6;n++)box(root,.063,.041,.036,brass,x+(n-3)*.023,-.42+n*.105,-1.788,.006);
    }
    hose(root,[[1.25,-1.10,-2.0],[1.12,-.982,-1.64],[1.08,-.68,-1.47]],.019,dark);
    return {handle:set,progress(q){
        slide.position.x=-.082+q*.173;needle.rotation.z=.57-q*1.45;
        lampOn.emissiveIntensity=.24+q*1.6;glow.intensity=.8+q*4.0;
    }};
}

function makeLighthouse(root,palette){
    const {wood,brass,dark,paper}=palette;
    const deck=table(root,wood,dark,brass);
    const mat=finish(surface(0x4a6476,.9),2);
    box(deck,.83,.019,.52,mat,-.60,.053,0,.025);
    document(deck,paper,dark,-.36,.066,.08,-.18);
    const lantern=lamp(root,brass,dark,.44,-.64,-1.27);
    const dial=new T.Group();lantern.group.add(dial);dial.position.set(.056,.087,.119);
    round(dial,.024,.024,.044,brass).rotation.x=Math.PI/2;
    round(dial,.028,.028,.014,brass,0,0,.027).rotation.x=Math.PI/2;
    for(let j=0;j<14;j++){
        const a=j*Math.PI/7;
        box(dial,.003,.010,.012,dark,.027*Math.cos(a),.027*Math.sin(a),.025,.001).rotation.z=a;
    }
    hotSpot(dial,.26,.22,.21);
    for(const x of [-1.65,1.65]){
        box(root,.132,.62,.14,wood,x,-.62,-2.24,.021);
        box(root,.14,.045,.16,brass,x,-.29,-2.24,.014);
    }
    hose(root,[[-1.65,-.385,-2.24],[-.81,-.467,-2.24],[.81,-.467,-2.24],[1.65,-.385,-2.24]],.014,mat);
    return {handle:dial,progress(q){
        dial.rotation.z=-q*4.3;lantern.glow.emissiveIntensity=.26+2.8*q;
        lantern.point.intensity=.36+q*6;
    }};
}

export async function buildMemorySet(root, chapter, loadModel, environment = root) {
    if(chapter.variant==='festival'||chapter.variant==='great-wall')return buildFestivalForeground(root,chapter,loadModel);
    if(chapter.variant==='bicycle')return buildBicycleForeground(root,chapter,loadModel);
    if(chapter.variant==='cherry-path'){
        const {buildSpringStop}=await import('/spring-pass.mjs');
        const {springPetals}=await import('/spring-petals.mjs');
        const [bench,petals]=await Promise.all([buildSpringStop(root),springPetals(environment)]);
        return {...bench,step:petals.step,dispose(){bench.dispose();petals.dispose()}};
    }
    if(chapter.variant==='lookout'){
        const {buildFutureLookout}=await import('/future-lookout.mjs');
        return buildFutureLookout(root);
    }
    if(chapter.variant==='arena'){
        const {buildBeijingOpening}=await import('/beijing-opening.mjs');
        return buildBeijingOpening(root);
    }
    const palette={
        wood:finish(surface(0x9a6f4e,.62),3), brass:finish(surface(0xcbaa74,.33,.74),0),
        dark:surface(0x242d32,.75),paper:surface(0xe7d7b8,.74)
    };
    if(chapter.variant==='lighthouse')return makeLighthouse(root,palette);
    if(chapter.variant==='train'){
        const {buildMetroSet}=await import('/metro-set.mjs');
        return buildMetroSet(root);
    }
    return makeObservation(root,palette,chapter.variant==='lunar');
}

import {projectGaussian} from './shanghai.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Static detail is authored in metres about the seated eye. Each opaque batch
// shares a material and world transform in both arms of the comparison.
export async function buildDepthStudy(parent,entry,initialMode){
 const stage=new T.Group(), polygons=new T.Group(),gaussians=new T.Group();
 stage.add(polygons,gaussians);const batches=new Map(),anchors={},ownedTextures=[];
 let count=0,faceCount=0,boxes=0,disposed=false,winterPlate=null;
 function solid(name,mat,x,y,z,w,h,d,yaw=0,roll=0){
  let batch=batches.get(mat);if(!batch){batch=[];batches.set(mat,batch)}
  const geom=new T.BoxGeometry(w,h,d);
  const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),
   new T.Quaternion().setFromEuler(new T.Euler(0,yaw,roll,'YXZ')),new T.Vector3(1,1,1));
  geom.applyMatrix4(matrix);batch.push(geom);boxes++;
  if(name)anchors[name]=new T.Vector3(0,0,d/2).applyMatrix4(matrix).toArray();
 }
 const loader=new T.TextureLoader();
 const texture=async url=>{const tex=await loader.loadAsync(url);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;ownedTextures.push(tex);return tex};
 if(entry.id==='beijing'){
  const [photo,roughStone]=await Promise.all([texture(entry.photo),texture('/surfaces/rail-stone-albedo.jpg')]);
  winterPlate=photo;const reveal=new T.MeshBasicMaterial({map:photo,toneMapped:false});
  // Reproject the actual tower photograph from its authored origin onto the
  // reveal. This preserves its masonry coursing across independently cut stones.
  reveal.userData.projected=true;
  const atlas=globalThis.document.createElement('canvas');atlas.width=384;atlas.height=256;
  const ctx=atlas.getContext('2d'),im=photo.image,sw=im.width/1536,sh=im.height/768;
  // A staggered set of actual chamber stone samples catches reflected winter light.
  ctx.fillStyle='#929ca2';ctx.fillRect(0,0,384,256);
  for(let row=0;row<4;row++)for(let col=-1;col<4;col++){
   const x=col*128+(row%2)*64;
   const sx=752+(row*3+col+1)%5*8,sy=278+(row+col+4)%3*19;
   ctx.drawImage(im,sx*sw,sy*sh,66*sw,31*sh,x+1,row*64+1,126,62);
  }
  ctx.fillStyle='rgba(159,181,198,.52)';ctx.fillRect(0,0,384,256);
  const masonryMap=new T.CanvasTexture(atlas);masonryMap.colorSpace=T.SRGBColorSpace;masonryMap.anisotropy=8;ownedTextures.push(masonryMap);
  const masonry=new T.MeshBasicMaterial({map:masonryMap,color:0xd9e1e6,toneMapped:false});
  const walkCanvas=globalThis.document.createElement('canvas');walkCanvas.width=walkCanvas.height=256;
  const wctx=walkCanvas.getContext('2d');wctx.drawImage(roughStone.image,0,0,256,256);
  wctx.fillStyle='rgba(184,196,204,.72)';wctx.fillRect(0,0,256,256);
  for(let n=0;n<460;n++){const f=Math.sin(n*91.47)*43758.55,g=Math.sin(n*15.13)*13827.25;
   wctx.fillStyle=n%3?'rgba(248,249,246,.38)':'rgba(115,128,138,.34)';wctx.fillRect((f-Math.floor(f))*256,(g-Math.floor(g))*256,2+n%9,1+n%3);}
  const walkMap=new T.CanvasTexture(walkCanvas);walkMap.colorSpace=T.SRGBColorSpace;walkMap.anisotropy=8;ownedTextures.push(walkMap);
  const walk=new T.MeshBasicMaterial({map:walkMap,color:0xc3ced4,toneMapped:false});
  const snow=new T.MeshBasicMaterial({map:walkMap,color:0xf8faff,toneMapped:false});
  const project=(px,py,depth)=>{
   const angle=2*Math.PI*px/1536+Math.PI/2-entry.heading;
   return new T.Vector3(depth*Math.cos(angle)/-Math.sin(angle),
    depth*Math.tan((.5-py/768)*Math.PI)/-Math.sin(angle),-depth);
  };
  const l=project(878,386,2.1),r=project(1028,386,2.1),foot=project(947,519,2.1),spring=project(947,357,2.1);
  const center=(l.x+r.x)/2,radius=(r.x-l.x)/2;
  for(const side of [-1,1]){
   const edge=center+side*radius;
   solid(side<0?'leftReveal':'rightReveal',reveal,edge+side*.22,(spring.y+foot.y)/2,-2.34,.45,spring.y-foot.y+.05,.52);
  }
  solid('sill',reveal,center,foot.y-.13,-2.34,2*radius+.87,.30,.56);
  for(let i=0;i<15;i++){
   const theta=(i+.5)*Math.PI/15,rr=radius+.16;
   solid(i===7?'archKey':null,reveal,center+rr*Math.cos(theta),spring.y+rr*Math.sin(theta),-2.34,
    rr*Math.PI/15*1.12,.34,.52,0,theta-Math.PI/2);
  }
  // A stepped patrol walk descends away from the tower. Its open merlons
  // expose the approved mountain photograph in the intervals between stones.
  for(let i=0;i<11;i++){
   const z=-2.5-i*1.26,t=i/10,depth=-z;
   const x=depth*(-.24+.405*t),top=-1.19+.40*t,angle=-Math.atan(-.24+.81*t);
   solid(i===1?'patrolWalk':null,walk,x,top-1.55,z,1.12,3.1,1.47,angle);
   for(const sign of [-1,1]){
    const px=x+sign*.51;
    solid(null,masonry,px,top+.09,z,.22,.24,1.38,angle);
    solid(i===3&&sign===1?'merlon':null,masonry,px,top+.295,z,.24,.23,.64,angle);
    solid(null,snow,px,top+.42,z,.25,.027,.65,angle);
   }
  }
 }else{
  ownedTextures.push(buildTokyoBlocks(solid));
 }
 function useProjection(shader,full=false){
  if(entry.id!=='beijing')return;
  shader.uniforms.winterPlate={value:winterPlate};
  shader.vertexShader='varying vec3 studyPoint;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n studyPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='uniform sampler2D winterPlate; varying vec3 studyPoint;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 look=normalize(studyPoint);
   vec2 tuv=vec2(fract((atan(look.z,look.x)-1.57079633+0.68)/6.2831853),.5+asin(clamp(look.y,-1.,1.))/3.14159265);
   diffuseColor.rgb=mix(diffuseColor.rgb*texture2D(map,vMapUv).rgb,texture2D(winterPlate,tuv).rgb,${full?'1.':'0.78'});`);
 }
 for(const [mat,parts] of batches){
  const merged=mergeGeometries(parts);polygons.add(new T.Mesh(merged,mat));
  const arrays={center:[],centerUV:[],faceU:[],faceV:[],normal:[],sigma:[]};
  for(const g of parts){
   const {position,uv}=g.attributes;
   for(const face of g.groups){
    const corners={};
    for(let i=face.start;i<face.start+face.count;i++){
     const j=g.index.getX(i);corners[uv.getX(j)+','+uv.getY(j)]=new T.Vector3().fromBufferAttribute(position,j);
    }
    const o=corners['0,0'],u=corners['1,0'].clone().sub(o),v=corners['0,1'].clone().sub(o);
    const normal=new T.Vector3().crossVectors(u,v).normalize();
    if(normal.dot(o)>0.36)continue; // Back faces out of view for the seated lean envelope.
    const step=Math.max(.085,o.length()*.035);
    const nu=Math.max(1,Math.ceil(u.length()/step)),nv=Math.max(1,Math.ceil(v.length()/step));
    const point=new T.Vector3();
    for(let y=0;y<nv;y++)for(let x=0;x<nu;x++){
     const a=(x+.5)/nu,b=(y+.5)/nv;
     arrays.center.push(...point.copy(o).addScaledVector(u,a).addScaledVector(v,b).toArray());
     arrays.centerUV.push(a,b);arrays.faceU.push(...u.toArray());arrays.faceV.push(...v.toArray());
     arrays.normal.push(...normal.toArray());arrays.sigma.push(.9/nu,.81/nv,step*.12);count++;
    } faceCount++;
   }g.dispose();
  }
  const geo=new T.InstancedBufferGeometry();geo.setIndex([0,1,2,0,2,3]);
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  for(const [key,data] of Object.entries(arrays))geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(data),key==='centerUV'?2:3));
  geo.instanceCount=arrays.center.length/3;
  merged.computeBoundingSphere();geo.boundingSphere=merged.boundingSphere.clone();geo.boundingSphere.radius+=.4;
  const color=mat.clone();color.transparent=true;color.depthWrite=false;color.side=T.DoubleSide;color.forceSinglePass=true;
  color.onBeforeCompile=shader=>{projectGaussian(shader,'attribute');if(winterPlate)useProjection(shader,Boolean(mat.userData.projected))};
  color.customProgramCacheKey=()=>mat.userData.projected?'study-photo-splat':'study-splat';
  if(winterPlate){mat.onBeforeCompile=shader=>useProjection(shader,Boolean(mat.userData.projected));mat.customProgramCacheKey=()=>mat.userData.projected?'study-photo-mesh':'study-winter-mesh'}
  const depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  depth.onBeforeCompile=shader=>{projectGaussian(shader,'attribute');shader.fragmentShader=shader.fragmentShader.replace('radius2>9.','radius2>6.25');};
  gaussians.add(new T.Mesh(geo,depth),new T.Mesh(geo,color));
 }
 parent.add(stage);let currentMode;
 const api={anchors:()=>structuredClone(anchors),stats:()=>({scene:entry.id,effective:currentMode,boxes,faces:faceCount,splats:count}),
  setMode(mode){if(disposed||!['mesh','splat'].includes(mode))return false;currentMode=mode;polygons.visible=mode==='mesh';gaussians.visible=mode==='splat';return true;}};
 api.setMode(initialMode);window.oldDaysDepthAB=api;
 return {dispose(){disposed=true;if(window.oldDaysDepthAB===api)delete window.oldDaysDepthAB;
  const geometries=new Set();stage.traverse(piece=>{if(piece.isMesh){geometries.add(piece.geometry);piece.material.dispose()}});
  for(const g of geometries)g.dispose();for(const tex of ownedTextures)tex.dispose();stage.removeFromParent();}};
}

function buildTokyoBlocks(solid){
 // Curtain-wall bays and screened plant decks carry the lookout's existing
 // blue steel, damp concrete and warm occupied-window palette into the street.
 const canvas=globalThis.document.createElement('canvas');canvas.width=512;canvas.height=768;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#2a3543';ctx.fillRect(0,0,512,768);
 for(let row=0;row<8;row++)for(let col=0;col<6;col++){
  const x=col*85+5,y=row*96+9,n=(row*43+col*97+col*row*7)%19;
  const warm=n<5;const grad=ctx.createLinearGradient(x,y,x+72,y+65);
  grad.addColorStop(0,warm?'#b69e85':'#526878');grad.addColorStop(1,warm?'#6d6461':'#303e52');
  ctx.fillStyle=grad;ctx.fillRect(x,y,75,66);
  ctx.fillStyle=warm?'#c6b394':'#688493';ctx.fillRect(x+3,y+3,69,2);
  ctx.fillStyle='#343f4d';ctx.fillRect(x+49,y,3,66);ctx.fillRect(x,y+52,75,4);
  ctx.fillStyle='#202c3a';ctx.fillRect(x+4+n,y+43,10+n,9);
  ctx.fillStyle='#46515e';ctx.fillRect(x-5,y+71,85,3);
 }
 // Uneven blinds, interior bays and reflections prevent rigid identical storeys.
 for(let row=0;row<8;row++)for(let col=0;col<6;col++){
  const x=col*85+5,y=row*96+9,n=(row*13+col*17)%11;
  for(let j=0;j<n;j++){ctx.fillStyle='rgba(31,35,50,.24)';ctx.fillRect(x+2,y+4+j*4,70,1);}
  ctx.fillStyle='rgba(184,164,177,.18)';ctx.beginPath();ctx.moveTo(x+4,y+2);ctx.lineTo(x+34,y+2);ctx.lineTo(x+13,y+49);ctx.lineTo(x+2,y+49);ctx.fill();
  if(n%3===0){ctx.fillStyle='rgba(224,193,151,.65)';ctx.fillRect(x+10,y+12,20,2);}
 }
 for(let n=1;n<10000;n++){
  const a=Math.sin(n*13.726)*35791,b=Math.sin(n*55.19)*19997;
  ctx.fillStyle=n%3?'rgba(15,23,35,.11)':'rgba(220,214,224,.09)';
  ctx.fillRect((a-Math.floor(a))*512,(b-Math.floor(b))*768,1+n%3,1+n%2);
 }
 const pane=new T.CanvasTexture(canvas);pane.colorSpace=T.SRGBColorSpace;pane.anisotropy=8;
 const facade=new T.MeshStandardMaterial({map:pane,roughness:.60,metalness:.18,emissiveMap:pane,emissive:0xaeb8c8,emissiveIntensity:.25});
 const concrete=new T.MeshStandardMaterial({color:0x525c69,roughness:.81});
 const metal=new T.MeshStandardMaterial({color:0x677b88,metalness:.46,roughness:.49});
 const dark=new T.MeshStandardMaterial({color:0x2a3745,roughness:.68});
 const marker=new T.MeshBasicMaterial({color:0xb3c9cc});
 // Keep the train corridor at z≈−19 and the Pikko banner at x≈−5.2 unobstructed.
 for(const [i,x,z,w,d,roof,h] of [
  [0,-3.65,-6.7,3.1,3.8,-1.40,7.4],[1,4.2,-8.1,3.4,4.1,-1.05,8.2],
  [2,-7.8,-12.6,4.8,4.0,.55,10],[3,8.9,-16.0,5.6,4.2,1.25,12],
  [4,14.5,-26.0,6.2,5.4,3.2,14],[5,-16,-31,7.1,5.0,4.8,17]]){
  solid(i===1?'nearFacade':i===3?'farFacade':null,facade,x,roof-h/2,z,w,h,d);
  solid(i===0?'roofEdge':null,concrete,x,roof+.06,z,w+.12,.14,d+.12);
  solid(null,metal,x,roof+.17,z+d*.49,w+.08,.16,.09);
  for(const side of [-1,1])solid(null,metal,x+side*w*.485,roof+.17,z,.09,.16,d);
  const px=x+w*.13,pz=z+d*.08;
  solid(i===0?'roofPlant':null,dark,px,roof+.44,pz,w*.50,.73,d*.33);
  solid(null,metal,px,roof+.83,pz,w*.53,.07,d*.36);
  for(let k=0;k<5;k++)solid(null,metal,px,roof+.23+k*.10,pz+d*.167,w*.43,.033,.035);
  solid(null,marker,x-w*.34,roof+.23,z+d*.49,.13,.032,.04);
 }
 return pane;
}
