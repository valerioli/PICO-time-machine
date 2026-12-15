import * as T from 'three';
import {mountPrint,lanyard} from './negative.mjs';
import {buildBledCamp} from './camp-set.mjs';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const loader=new T.TextureLoader();
const surface=(color,roughness=.68,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});

function place(root,geometry,material,x=0,y=0,z=0){
    const piece=new T.Mesh(geometry,material);
    piece.position.set(x,y,z);
    piece.castShadow=piece.receiveShadow=true;
    root.add(piece);
    return piece;
}
function block(root,w,h,d,material,x,y,z,r=.008){
    return place(root,new RoundedBoxGeometry(w,h,d,2,r),material,x,y,z);
}
function cylinder(root,r,height,material,x,y,z,rBottom=r){
    return place(root,new T.CylinderGeometry(r,rBottom,height,48),material,x,y,z);
}
function pipe(root,points,radius,material){
    const curve=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    return place(root,new T.TubeGeometry(curve,28,radius,10,false),material);
}
function group(root,x,y,z,yaw=0){
    const child=new T.Group();
    child.position.set(x,y,z);child.rotation.y=yaw;
    root.add(child);
    return child;
}
function target(root,w,h,d,x=0,y=0,z=0){
    const hit=place(root,new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({visible:false}),x,y,z);
    hit.castShadow=false;
    return hit;
}

let contactMask;
// Geometry is clipped to each supporting board so a soft contact never bridges a slat gap.
export function surfaceContact(parent,name,{x,y,z,width,depth,color,opacity,boards}){
    if(!contactMask){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
        const ctx=canvas.getContext('2d'),shade=ctx.createRadialGradient(32,32,0,32,32,31.5);
        shade.addColorStop(0,'#fff');shade.addColorStop(.52,'#fffffff2');shade.addColorStop(.80,'#ffffff73');shade.addColorStop(1,'#fff0');
        ctx.fillStyle=shade;ctx.fillRect(0,0,64,64);
        contactMask=new T.CanvasTexture(canvas);
    }
    const geometry=new T.BufferGeometry(),vertices=[],uv=[],indices=[];
    const left=x-width/2,right=x+width/2,back=z-depth/2,front=z+depth/2;
    for(const [start,end] of boards??[[back,front]]){
        const a=Math.max(start,back),b=Math.min(end,front);
        if(a>=b)continue;
        const i=vertices.length/3;
        vertices.push(left,y,a,left,y,b,right,y,b,right,y,a);
        uv.push(0,(a-back)/depth,0,(b-back)/depth,1,(b-back)/depth,1,(a-back)/depth);
        indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    const mat=new T.MeshBasicMaterial({map:contactMask,color,transparent:true,opacity,depthWrite:false,
        polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false});
    const contact=new T.Mesh(geometry,mat);contact.name=name;parent.add(contact);return contact;
}

export async function materialFiles(name,color,roughness,scale){
    const textures=await Promise.all(['albedo','normal','rough'].map(part=>loader.loadAsync('/surfaces/'+name+'-'+part+'.jpg')));
    const [map,normalMap,roughnessMap]=textures;
    map.colorSpace=T.SRGBColorSpace;
    for(const image of textures){image.wrapS=image.wrapT=T.RepeatWrapping;image.anisotropy=8}
    const material=new T.MeshStandardMaterial({
        color,map,normalMap,roughnessMap,roughness,normalScale:new T.Vector2(scale,scale)
    });
    return {material,textures};
}
function matScope(entries){
    return ()=>{for(const {textures} of entries)for(const image of textures)image.dispose()};
}

function ground(root,material,x,y,z,width,depth){
    const mask=document.createElement('canvas');mask.width=128;mask.height=128;
    const ctx=mask.getContext('2d');
    const border=ctx.createLinearGradient(0,0,0,128);
    border.addColorStop(0,'#000');border.addColorStop(.19,'#ddd');border.addColorStop(.40,'#fff');
    ctx.fillStyle=border;ctx.fillRect(0,0,128,128);
    const alpha=new T.CanvasTexture(mask);
    material.alphaMap=alpha;material.transparent=true;material.alphaTest=.025;
    const floor=place(root,new T.PlaneGeometry(width,depth,1,1),material,x,y,z);
    floor.rotation.x=-Math.PI/2;floor.castShadow=false;
    return alpha;
}

function resizeProp(asset,dimension){
    const bounds=new T.Box3().setFromObject(asset);
    const size=bounds.getSize(new T.Vector3());
    const ratio=dimension/Math.max(size.x,size.y,size.z);
    asset.scale.multiplyScalar(ratio);
    return size.multiplyScalar(ratio);
}

function pocketPhoto(root,paper,map,x,y,z){
    const card=group(root,x,y,z,-.18);
    const first=block(card,.146,.002,.094,paper,0,0,0,.001);
    first.rotation.z=.018;
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;
    const print=place(card,new T.PlaneGeometry(.132,.081),new T.MeshStandardMaterial({map,roughness:.49}),-.003,.002,-.004);
    print.rotation.x=-Math.PI/2;
}

export async function buildFestivalForeground(root,chapter,loadModel){
    const atWall=chapter.variant==='great-wall';
    const [timber,stone,cameraMesh,print,tripods]=await Promise.all([
        atWall?null:materialFiles('worn-timber',0x776e65,.87,.43),
        atWall?null:materialFiles('rail-stone',0x505661,.96,.64),
        loadModel(chapter.model),
        atWall?null:loader.loadAsync('/seoul-pocket.jpg'),
        atWall?loadWallTripods():null
    ]);
    const dark=surface(0x232832,.66,.24);
    const nickel=surface(0x9b9e9b,.46,.79);
    const leather=surface(0x473023,.94);
    const paper=surface(0xccc0a7,.79);
    // These depths place the feet on the actual lower masonry in the spherical photograph.
    const stoneY=-2.01;
    const floor=atWall?null:ground(root,stone.material,0,-1.24,-1.12,4.4,3.1);
    const cameraHeight=tripods?.[0].height;
    const seat=group(root,atWall?.323:.42,atWall?stoneY+cameraHeight:-.67,atWall?-.683:-1.34,.06);
    if(atWall){
        const [stand]=tripods;
        const mount=group(seat,0,-cameraHeight,0,-Math.PI/2);
        mount.name='Mutianyu camera tripod';mount.add(stand.base);
        for(const [x,z] of [[.075,-.252],[.246,.252],[-.246,.123]]){
            surfaceContact(mount,'Camera tripod foot contact',{x,y:.001,z,width:.120,depth:.101,color:0x332a20,opacity:.62});
        }
        block(seat,.108,.016,.096,dark,-.032,-.010,.060,.004);
    }else{
        block(seat,1.02,.055,.49,timber.material,0,-.028,0,.018);
        block(seat,.96,.116,.46,timber.material,0,-.112,0,.018);
        for(const x of [-.438,.438])for(const z of [-.176,.176]){
            block(seat,.052,.53,.064,dark,x,-.307,z,.009);
            cylinder(seat,.014,.004,nickel,x,.002,z);
        }
        block(seat,.59,.034,.065,dark,0,-.405,.181);
        const rail=group(root,-1.08,-.48,-1.80,.19);
        pipe(rail,[[-.85,0,0],[-.49,.01,0],[-.03,0,0],[.45,0,0]],.027,nickel);
        pipe(rail,[[-.85,-.215,.008],[-.43,-.215,.008],[.04,-.215,.008],[.45,-.215,.008]],.014,dark);
        for(const x of [-.65,.28]){
            cylinder(rail,.027,.75,dark,x,-.382,0);
            cylinder(rail,.069,.016,nickel,x,-.751,0);
        }
    }
    const seatTop=atWall?-.003:-.028+.055/2,cameraShift=atWall?-.012:0;
    const cameraOffset=atWall?-.185:0,cameraForward=atWall?.074:0;
    const camera=group(seat,.153+cameraOffset,.009+cameraShift,-.014+cameraForward,Math.PI-.26);
    camera.name='Film rangefinder';
    const size=resizeProp(cameraMesh,.335);
    camera.add(cameraMesh);
    const control=group(seat,.235+cameraOffset,size.y+.014+cameraShift,.044+cameraForward);
    const lever=group(control,0,0,0);
    cylinder(lever,.018,.012,nickel,0,0,0);
    block(lever,.078,.012,.022,dark,.037,.005,.001,.005);
    const warmMetal=surface(0xdbaf70,.34,.55);
    cylinder(lever,.013,.004,dark,0,.007,0);
    cylinder(lever,.009,.003,nickel,0,.010,0);
    block(lever,.012,.001,.002,dark,0,.0116,0,.0003);
    block(lever,.033,.016,.031,atWall?warmMetal:nickel,.071,.005,.002,.005);
    const crank=group(control,.034,.013,.009);
    target(crank,.162,.12,.14);
    const leverTip=group(lever,.074,.013,.002);
    const shutter=group(seat,.108+cameraOffset,size.y+.011+cameraShift,.012+cameraForward);
    cylinder(shutter,.017,.013,atWall?warmMetal:nickel,0,0,0);
    target(shutter,.097,.105,.113);

    const packet=atWall?group(seat,-.018,-.173,.076,-.18):group(seat,-.297,.004,.089,-.18);
    if(atWall){
        block(packet,.110,.091,.035,leather,0,.015,0,.008);
        block(packet,.107,.031,.008,leather,0,.048,.020,.004);
        block(packet,.023,.037,.007,leather,0,.032,.026,.003);
        cylinder(packet,.006,.004,warmMetal,0,.024,.031).rotation.x=Math.PI/2;
        for(const side of [-1,1])block(packet,.002,.067,.002,paper,.047*side,.009,.017,.0005);
        pipe(packet,[[-.032,.052,0],[-.026,.115,-.056],[.023,.115,-.056],[.031,.052,0]],.005,leather);
    }else{
        block(packet,.183,.009,.102,leather,0,.004,0,.004);
        block(packet,.155,.003,.085,paper,.029,.011,.025,.002);
        pocketPhoto(seat,paper,print,-.318,.011,-.075);
    }
    const spool=atWall?group(packet,.027,.061,.002):group(seat,-.050,.003,.158);
    cylinder(spool,.026,.056,leather,0,.028,0);
    cylinder(spool,.028,.005,nickel,0,.055,0);
    cylinder(spool,.008,.006,dark,0,.058,0);
    const warm=new T.PointLight(0xf3b984,2.15,2.6,2);
    warm.position.set(-.22,-.17,-.95);root.add(warm);
    const pos=new T.Vector3(atWall?-.032:-.323,atWall?seatTop:.004,atWall?.060:.062);
    seat.localToWorld(pos);
    const extrasSet=atWall?(await import('/volunteer-set.mjs')).createVolunteerSet(root,tripods[1],stoneY):null;
    let souvenirPrint,badge;
    if(atWall){
        warm.intensity=.64;
        block(seat,.341,.012,.019,dark,-.222,-.009,.033,.002);
        block(seat,.012,.272,.015,nickel,-.265,.125,.028,.002);
        block(seat,.216,.012,.014,warmMetal,-.342,.26,.028,.002);
        cylinder(seat,.012,.022,warmMetal,-.265,.26,.028);
        badge=lanyard(seat);
    }
    const shutterRest=shutter.position.y;
    const dispose=matScope([timber,stone].filter(Boolean));
    return {
        extras:extrasSet?.extras??[],handle:crank,shutter,souvenirPos:pos,groundedSouvenir:atWall,
        get windAngle(){return badge?.angle},step:badge?.step,
        hand:{gesture:'sweep',relay:leverTip,pivot:control,axis:[0,1,0],radius:.042,sweep:-.98,digit:'thumb'},
        shutterDepth(value){shutter.position.y=shutterRest-.008*value},
        progress(value){lever.rotation.y=-value*1.28},
        finish(){
            shutter.position.y-=.004;
            if(atWall){
                souvenirPrint=mountPrint(seat,.243);
                if(souvenirPrint){
                    badge.stow();souvenirPrint.position.set(-.34,.135,.093);
                    souvenirPrint.rotation.set(-.37,.06,0);
                    block(seat,.019,.058,.098,warmMetal,-.266,.235,.061,.003);
                }
            }
        },
        revealSouvenir(){
            camera.visible=false;
            control.visible=false;
            shutter.visible=false;
            if(!atWall)packet.visible=false;
        },
        dispose(){badge?.dispose();souvenirPrint?.dispose();extrasSet?.dispose();tripods?.[0].dispose();dispose();print?.dispose();floor?.dispose()}
    };
}

async function loadWallTripods(){
    const {fittedProp}=await import('/memory-prop-shell.mjs');
    const ready=await Promise.allSettled([
        fittedProp('/wall-camera-tripod-tripo.glb',[.54,.628,.55]),
        fittedProp('/wall-field-tripod-tripo.glb',[.56,.598,.58])
    ]);
    if(ready.some(asset=>asset.status==='rejected')){
        for(const asset of ready)if(asset.status==='fulfilled')asset.value.dispose();
        throw Error('Could not load the two Mutianyu tripods');
    }
    const tripods=ready.map(asset=>asset.value);
    extendTripodLegs(tripods[0],.628,1.57);
    extendTripodLegs(tripods[1],.598,1.51);
    return tripods;
}

function extendTripodLegs(tripod,originalHeight,height){
    const extension=height-originalHeight;
    const aboveFeet=.060,belowHead=originalHeight-.145;
    const inverseStretch=(belowHead-aboveFeet)/(belowHead-aboveFeet+extension);
    const direction=new T.Vector3();
    tripod.base.traverse(part=>{
        if(!part.isMesh)return;
        const position=part.geometry.getAttribute('position'),normal=part.geometry.getAttribute('normal');
        for(let i=0;i<position.count;i++){
            const y=position.getY(i);
            position.setY(i,y+extension*T.MathUtils.clamp((y-aboveFeet)/(belowHead-aboveFeet),0,1));
            if(normal&&y>aboveFeet&&y<belowHead){
                direction.set(normal.getX(i),normal.getY(i)*inverseStretch,normal.getZ(i)).normalize();
                normal.setXYZ(i,direction.x,direction.y,direction.z);
            }
        }
        position.needsUpdate=true;if(normal)normal.needsUpdate=true;
        part.geometry.computeBoundingBox();part.geometry.computeBoundingSphere();
    });
    tripod.height=height;tripod.extension=extension;
}

export async function buildBicycleForeground(root,chapter,loadModel){
    const [timber,earth,bellMesh,print,bicycle]=await Promise.all([
        materialFiles('worn-timber',0x857761,.89,.56),
        materialFiles('trail-earth',0x9b9987,.98,.78),
        loadModel(chapter.model),
        loader.loadAsync('/bled-pocket.jpg'),
        loadModel('memory-lake-bicycle')
    ]);
    const steel=surface(0x94958a,.48,.72);
    const iron=surface(0x343a36,.84,.27);
    const paper=surface(0xd3c7a8,.81);
    const dirt=ground(root,earth.material,0,-.645,-1.31,3.65,4.85);
    const frame=group(root,.4721,-.642,-.86994,2.20);
    frame.scale.setScalar(.76);
    resizeProp(bicycle,1.70);
    bicycle.rotation.y=2.93666;
    frame.add(bicycle);
    const bell=group(frame,-.197,.917,-.277,.95);
    resizeProp(bellMesh,.151);
    const bounds=new T.Box3().setFromObject(bellMesh);
    const dome=bounds.getCenter(new T.Vector3());
    dome.y=bounds.max.y;
    bell.add(bellMesh);
    const bellTap=group(bell,dome.x,dome.y,dome.z);
    target(bellTap,.126,.092,.108,0,-.018,0);
    // Clamp, stationary leaf and shouldered pin carry the thumb rocker back into the bell stem.
    const springMount=group(bell,0,0,0);
    springMount.name='Bell striker spring lug';
    pipe(springMount,[[0,.024,0],[.014,.029,.010],[.032,.034,.023],[.048,.037,.028],[.053,.039,.028]],.005,steel);
    cylinder(springMount,.008,.013,iron,.053,.039,.028);
    const thumb=group(bell,.053,.041,.028);
    thumb.name='Pivoting bell thumb rocker';
    cylinder(thumb,.006,.010,steel,0,.001,0);
    block(thumb,.055,.012,.016,iron,.024,0,0,.005);
    block(thumb,.022,.018,.026,steel,.054,.002,0,.008);
    target(thumb,.061,.065,.063,.046,0,0);
    const bench=group(root,-.88,-.252,-.91,.72);
    bench.scale.setScalar(.64);
    for(let i=0;i<3;i++)block(bench,.88,.051,.135,timber.material,0,-.025,(i-1)*.145,.008);
    for(const x of [-.339,.339]){
        block(bench,.066,.601,.096,iron,x,-.302,-.128,.009).rotation.z=x<0?-.075:.075;
        block(bench,.066,.601,.096,iron,x,-.302,.128,.009).rotation.z=x<0?-.075:.075;
        block(bench,.055,.052,.313,iron,x,-.289,0,.005);
        for(const z of [-.146,0,.146])cylinder(bench,.007,.003,steel,x,.002,z);
    }
    block(bench,.695,.052,.060,iron,0,-.301,.119);
    pocketPhoto(bench,paper,print,-.306,.004,.038);
    const camp=buildBledCamp(root);
    void camp.fitCandidates(loadModel);
    const anchor=new T.Vector3(-.245,-.644,-.84);
    const souvenirContact=surfaceContact(root,'Bell on the ground',{
        x:anchor.x,y:-.6445,z:anchor.z,width:.181,depth:.144,color:0x2a2117,opacity:.54
    });
    souvenirContact.visible=false;
    const dispose=matScope([timber,earth]);
    return {
        handle:thumb,bellTap,souvenirPos:anchor,souvenirContact,groundedSouvenir:true,extras:camp.extras,
        shelter:camp.shelter,
        seatedLayout(){
            root.scale.setScalar(1);root.position.set(0,0,0);
            frame.position.set(.93,-.642,-1.17);
            // The removable bell rests on the repair box beside the seated rider.
            const repair=group(root,.265,-.645,-.535,-.15);
            block(repair,.235,.312,.184,timber.material,0,.156,0,.008);
            // A field repair chest with a recessed top, folded corners and a brass hasp.
            const brass=surface(0xc79856,.39,.68),felt=surface(0x374e48,.96);
            block(repair,.248,.018,.196,iron,0,.321,0,.006);
            block(repair,.233,.004,.182,felt,0,.330,0,.002);
            block(repair,.239,.009,.188,iron,0,.269,0,.002);
            for(const sign of [-1,1]){
                block(repair,.024,.067,.005,brass,sign*.101,.278,.092,.002);
                block(repair,.005,.067,.025,brass,sign*.117,.278,.081,.002);
                cylinder(repair,.004,.003,iron,sign*.102,.255,.095).rotation.x=Math.PI/2;
            }
            block(repair,.046,.064,.006,brass,0,.276,.095,.003);
            block(repair,.026,.037,.010,iron,0,.268,.101,.003);
            cylinder(repair,.008,.047,brass,0,.285,.106).rotation.z=Math.PI/2;
            block(repair,.014,.007,.005,steel,0,.259,.108,.002);
            repair.add(bell);
            bell.position.set(0,.333,0);bell.rotation.y=.4;bell.scale.setScalar(.76);
            anchor.set(-.14,-.644,-.485);
            souvenirContact.position.x=anchor.x;souvenirContact.position.z=anchor.z;
        },
        hand:{gesture:'press',relay:thumb,point:[.052,.012,.008],axis:[-.2,-.11,.98],radius:.034,travel:.025,digit:'thumb'},
        progress(value){thumb.rotation.y=-value*.76},
        finish(){bellMesh.visible=false;springMount.visible=false;thumb.visible=false;bellTap.visible=false},
        dispose(){camp.dispose();dispose();print.dispose();dirt.dispose()}
    };
}
