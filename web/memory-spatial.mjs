import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
import {riftShape} from '/memory-rift.mjs';
import {naturalHands} from '/memory-hands.mjs';
import {nativeStereo} from '/native-stereo.mjs';
import {memoryButton} from '/memory-menu.mjs';

const up=new T.Vector3(0,1,0);
const forward=new T.Vector3(0,0,-1);
const font='"PingFang SC", "Microsoft YaHei", sans-serif';

function glassPlate(width,height,fontSize=46,reading=false,capsule=false){
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=Math.round(768*height/width);
    const ctx=canvas.getContext('2d');
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false});
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),material);
    let current;
    mesh.userData.paint=(text,photo)=>{
        if(text===current&&!photo)return;
        current=text;
        const w=canvas.width,h=canvas.height;
        const gloss=ctx.createLinearGradient(0,0,0,h);
        gloss.addColorStop(0,capsule?'#446667f7':reading?'#203739f5':'#304b4ef5');
        gloss.addColorStop(.51,capsule?'#29494df0':reading?'#192d30f5':'#1d3539eb');
        gloss.addColorStop(1,'#101f24f5');
        ctx.clearRect(0,0,w,h);
        ctx.beginPath();ctx.roundRect(4,4,w-8,h-8,capsule?h*.47:Math.min(48,h*.20));
        ctx.fillStyle=gloss;ctx.fill();ctx.strokeStyle=reading?'#cfb78680':'#ddbd83d0';ctx.lineWidth=3;ctx.stroke();
        if(capsule){
            ctx.save();ctx.clip();
            const gleam=ctx.createRadialGradient(w*.26,-h*.18,0,w*.26,-h*.18,h*.83);
            gleam.addColorStop(0,'#f8feffd4');gleam.addColorStop(1,'#d3edff00');
            ctx.fillStyle=gleam;ctx.fillRect(0,0,w,h);
            ctx.restore();
        }
        if(photo){
            ctx.save();ctx.beginPath();ctx.roundRect(22,22,w-44,h*.62,31);ctx.clip();
            const scale=Math.max((w-44)/photo.width,h*.62/photo.height);
            ctx.drawImage(photo,(w-photo.width*scale)/2,22+(h*.62-photo.height*scale)/2,photo.width*scale,photo.height*scale);
            ctx.restore();
        }
        ctx.font=`500 ${fontSize}px ${font}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4df';
        const lines=[];
        for(const paragraph of text.split('\n')){
            let line='';
            for(const glyph of paragraph){
                if(line&&ctx.measureText(line+glyph).width>w-82){lines.push(line);line=''}
                line+=glyph;
            }
            lines.push(line);
        }
        const center=photo?h*.81:h*.53;
        const lineHeight=fontSize*1.23;
        lines.forEach((line,index)=>ctx.fillText(line,w*.5,center+(index-(lines.length-1)/2)*lineHeight));
        texture.needsUpdate=true;
    };
    return mesh;
}

export function objectPrompt(world){
    const label=glassPlate(.31,.075,104,true),anchor=new T.Vector3();
    label.name='Object action cue';label.visible=false;world.add(label);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),halo=ctx.createRadialGradient(32,32,0,32,32,31);
    halo.addColorStop(0,'#fff');halo.addColorStop(.16,'#ffffffe0');halo.addColorStop(.42,'#ffffff58');halo.addColorStop(1,'#fff0');
    ctx.fillStyle=halo;ctx.fillRect(0,0,64,64);
    const material=new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthTest:true,depthWrite:false,toneMapped:false});
    const glint=new T.Sprite(material);glint.name='Local grip glint';glint.visible=false;world.add(glint);
    const colors={shanghai:0xffca89,beijing:0xf9d799,bled:0xf1dba1,kamakura:0xf8cbd4};
    const box=new T.Box3(),carryPoint=new T.Vector3();
    let last=null,since=0;
    return (target,focus,busy,xr,now,chapter,ready=false)=>{
        if(target?.part!==last){
            last=target?.part;since=now;
            if(last&&target.kind==='carry'){
                box.setFromObject(last).getCenter(carryPoint);carryPoint.z=box.max.z;last.worldToLocal(carryPoint);
            }
        }
        const active=Boolean(last&&(focus||now-since<4000));
        label.visible=active&&!busy;
        glint.visible=Boolean(last&&(active&&!busy||ready));
        if(!label.visible&&!glint.visible)return;
        const hand=target.hand;
        if(target.kind==='carry')last.localToWorld(anchor.copy(carryPoint));
        else (hand?.relay??last).localToWorld(anchor.fromArray(hand?.point??[0,0,0]));
        const scale=xr?.37:Math.max(.85,Math.min(1.8,-anchor.z*.72));
        if(label.visible){
            const words={tear:'向下撕',tune:'转旋钮',shutter:'按快门',bell:'轻敲车铃',knock:'轻敲门环',
                carry:chapter==='bled'?'捡起车铃':xr?'捏起信物':'拿起信物',
                'tokyo-relay':'按开通信盘',extract:xr?'捏住眼前的头显往回拉':'按住向下拖',
                work:hand?.gesture==='sweep'?'拨过片杆':hand?.gesture==='press'?'拨铃柄':'向右展开'};
            label.userData.paint(words[target.kind]);
            label.scale.setScalar(scale);
            const bellOnShore=chapter==='bled'&&target.kind==='carry';
            const lift=bellOnShore?.205:target.kind==='extract'?.17:.105;
            label.position.copy(anchor);label.position.y+=lift*scale;label.position.z+=.025*scale;
            if(bellOnShore)label.position.x-=.048*scale;
        }
        if(glint.visible){
            glint.position.copy(anchor);
            glint.position.z+=.018*scale;glint.position.y+=.012*scale;
            glint.scale.setScalar((ready?.036:.050)*scale);
            material.color.setHex(ready?0xc6e6bd:(colors[chapter]??0xf4dcb0));
            material.opacity=ready?.93:.67+.10*Math.sin((now-since)*.003);
        }
    };
}

function makeRift(world){
    const maskMaterial=new T.MeshBasicMaterial({
        colorWrite:false,depthTest:false,depthWrite:false,side:T.DoubleSide,stencilWrite:true,
        stencilRef:1,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
    });
    const maskGeometry=new T.BufferGeometry();
    const marks=new T.Float32BufferAttribute(new Float32Array(65*3),3);
    maskGeometry.setAttribute('position',marks);
    maskGeometry.setIndex(Array.from({length:64},(_,i)=>[0,i+1,(i+1)%64+1]).flat());
    const mask=new T.Mesh(maskGeometry,maskMaterial);
    mask.renderOrder=-1000;mask.frustumCulled=false;mask.visible=false;
    world.add(mask);
    const edgeGeometry=new T.BufferGeometry();
    const edge=new T.Float32BufferAttribute(new Float32Array(64*2*3),3);
    edgeGeometry.setAttribute('position',edge);
    edgeGeometry.setAttribute('sideOfRift',new T.Float32BufferAttribute(Array.from({length:128},(_,i)=>i%2),1));
    edgeGeometry.setIndex(Array.from({length:64},(_,i)=>{
        const a=i*2,b=((i+1)%64)*2;
        return [a,b,a+1,a+1,b,b+1];
    }).flat());
    const material=new T.ShaderMaterial({
        transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending,
        uniforms:{strength:{value:0}},
        vertexShader:`attribute float sideOfRift;
            varying float across;
            varying vec3 point;
            void main(){across=sideOfRift;point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float strength;
            varying float across;
            varying vec3 point;
            void main(){
                float glow=pow(sin(across*3.14159265),3.);
                float core=pow(glow,10.);
                float hue=.5+.5*sin(point.x*2.4+point.y*3.2);
                vec3 tint=mix(vec3(.24,.60,.82),vec3(1.,.72,.46),hue);
                gl_FragColor=vec4(mix(tint,vec3(.96,.95,.86),core),strength*(glow*.14+core*.40));
            }`
    });
    const rim=new T.Mesh(edgeGeometry,material);
    rim.renderOrder=1000;rim.frustumCulled=false;rim.visible=false;
    world.add(rim);
    return (renderer,camera,center,progress)=>{
        const radius=.40+2.88*T.MathUtils.smoothstep(progress,.1,1);
        const lift=.29*T.MathUtils.smoothstep(progress,.13,.93);
        marks.setXYZ(0,center.x,center.y+lift,center.z);
        const feather=.055*Math.sin(Math.PI*progress);
        riftShape(progress).forEach(([x,y],i)=>{
            const u=x*radius,v=y*radius;
            const distance=Math.hypot(u,v)||1;
            marks.setXYZ(i+1,center.x+u,center.y+v+lift,center.z);
            const inner=1-Math.min(.8,feather/distance),outer=1+feather/distance;
            edge.setXYZ(i*2,center.x+u*inner,center.y+v*inner+lift,center.z+.003);
            edge.setXYZ(i*2+1,center.x+u*outer,center.y+v*outer+lift,center.z+.003);
        });
        marks.needsUpdate=true;edge.needsUpdate=true;
        material.uniforms.strength.value=Math.pow(Math.sin(Math.PI*progress),.68)*.88;
        const saved=new Map();
        world.traverse(object=>{
            if(!object.material||object===mask||object===rim)return;
            const materials=Array.isArray(object.material)?object.material:[object.material];
            for(const mat of materials){
                if(saved.has(mat))continue;
                saved.set(mat,[mat.stencilWrite,mat.stencilRef,mat.stencilFunc,mat.stencilZPass,mat.stencilFail,mat.stencilZFail]);
                Object.assign(mat,{stencilWrite:true,stencilRef:1,stencilFunc:T.EqualStencilFunc,
                    stencilZPass:T.KeepStencilOp,stencilFail:T.KeepStencilOp,stencilZFail:T.KeepStencilOp});
            }
        });
        const background=world.background;
        world.background=null;mask.visible=rim.visible=true;
        try{renderer.render(world,camera)}finally{
            world.background=background;mask.visible=rim.visible=false;
            for(const [mat,[stencilWrite,stencilRef,stencilFunc,stencilZPass,stencilFail,stencilZFail]] of saved){
                Object.assign(mat,{stencilWrite,stencilRef,stencilFunc,stencilZPass,stencilFail,stencilZFail});
            }
        }
    };
}

function trackedHands(){
    const loader=new GLTFLoader();
    const rigs=new Map();
    function load(side){
        const rig={mesh:null,bones:[]};
        rigs.set(side,rig);
        loader.load('/hands/'+side+'.glb',({scene})=>{
            scene.traverse(part=>{
                if(part.isSkinnedMesh){
                    part.frustumCulled=false;
                    part.material.color.setHex(0xc8a892);
                    rig.bones=part.skeleton.bones;
                }
            });
            scene.name='Tracked '+side+' hand';
            scene.visible=false;
            rig.mesh=scene;
        },undefined,error=>{console.error('Hand model unavailable:',side,error);rigs.delete(side)});
        return rig;
    }
    return (frame,reference,scene)=>{
        for(const rig of rigs.values())if(rig.mesh)rig.mesh.visible=false;
        if(!scene||!frame?.getJointPose||frame.session.visibilityState!=='visible')return;
        for(const source of frame.session.inputSources){
            const side=source.handedness;
            if(!source.hand||(side!=='left'&&side!=='right'))continue;
            const rig=rigs.get(side)??load(side);
            if(!rig.mesh)continue;
            if(rig.mesh.parent!==scene)scene.add(rig.mesh);
            // The profile stores each joint as a direct child of the identity armature.
            // All bones use poses from the same XR reference space as the grab logic.
            let complete=true;
            for(const bone of rig.bones){
                const space=source.hand.get(bone.name);
                const pose=space&&frame.getJointPose(space,reference);
                if(!pose){complete=false;break}
                bone.position.copy(pose.transform.position);
                bone.quaternion.copy(pose.transform.orientation);
            }
            rig.mesh.visible=complete&&rig.bones.length===25;
        }
    };
}

export function memorySpatial({renderer,camera,desk,world,room,album,read,actions,button,status}){
    const listener=new T.Object3D();
    let active=false,ref=null,anchored=false,held=null;
    const headsetLaunch=document.body.dataset.headset==='true';
    const native=document.body.dataset.runtime==='openxr'&&window.MemoryDevice?nativeStereo(window.MemoryDevice):null;
    const launchButton=document.getElementById('headsetStart');
    const message=document.getElementById('headsetStatus');
    const report=state=>{if(headsetLaunch)fetch('/_xr/'+state,{cache:'no-store'}).catch(()=>{});};
    function unavailable(){
        message.textContent='当前运行环境未提供沉浸空间。请在头显中启用 PICO 浏览器后重新打开。';
        report('unsupported');
    }
    if(!native&&(!window.isSecureContext||!navigator.xr)){if(headsetLaunch)unavailable();return {active,listener}}

    const updateHands=trackedHands();
    const overlay=new T.Group();
    overlay.name='Spatial controls and aim';
    const cards=new T.Group();
    cards.visible=false;room.group.add(cards);
    const outcome=new T.Group();outcome.name='Finale glass buttons';outcome.visible=false;desk.add(outcome);
    const congratulation=glassPlate(.56,.10,83,false,true);
    congratulation.userData.paint('Congratulations');congratulation.position.y=.13;outcome.add(congratulation);
    const finaleButtons=['replay','finish'].map((choice,index)=>{
        const part=glassPlate(.20,.088,126,false,true);
        part.name='Finale '+choice;part.position.x=index?.12:-.12;
        part.material.depthTest=false;part.renderOrder=1800;
        part.userData.paint(index?'结束':'再玩一次');outcome.add(part);
        return {part,kind:'finale-'+choice,quiet:true,
            hand:{gesture:'press',axis:[0,0,-1],radius:.060,travel:.013,openHand:true}};
    });
    const photos=album.map((entry,index)=>{
        const part=glassPlate(.67,.63,58);
        const label=entry.year+'  '+entry.place;
        part.position.set((index-(album.length-1)/2)*.73,1.81,.32);
        part.userData.paint(label);
        cards.add(part);
        const photo=new Image();
        photo.onload=()=>part.userData.paint(label,photo);
        if(entry.artwork||entry.poster)photo.src=entry.artwork??entry.poster;
        else{
            photo.onload=()=>{
                const crop=document.createElement('canvas');
                crop.width=Math.floor(photo.width/3);crop.height=Math.floor(photo.height/2);
                crop.getContext('2d').drawImage(photo,entry.icon[0]*crop.width,entry.icon[1]*crop.height,
                    crop.width,crop.height,0,0,crop.width,crop.height);
                part.userData.paint(label,crop);
            };
            photo.src='/memory-icons.webp';
        }
        return {part,kind:'photo',entry};
    });
    const title=glassPlate(2.78,.38,46);
    title.position.set(0,2.54,-.57);title.userData.paint('捏起任一张照片');cards.add(title);
    const toast=glassPlate(.93,.19,51);
    const back=memoryButton(.108,.048,'back'),end=glassPlate(1.16,.25,47);
    const future=glassPlate(1.59,.36,62),replay=glassPlate(1.32,.32,71);
    back.userData.paint('返回');
    end.userData.paint('有些日子，\n听见一声就回来了。');
    const subtitle=glassPlate(.70,.145,48,true),subtitleOffset=new T.Vector3();
    subtitle.name='Spoken subtitle';subtitle.visible=false;
    const hud=new T.Group();overlay.add(hud);hud.add(toast,back,end,subtitle);
    future.position.set(.85,2.38,-.36);replay.position.set(-.87,2.38,-.36);
    future.userData.paint('2048 · 去看看未来');replay.userData.paint('重看片尾');cards.add(future,replay);
    future.visible=replay.visible=false;
    back.position.set(-.36,.16,-.62);toast.position.set(0,.03,-1.36);
    end.position.set(0,.02,-1.34);

    const menu=new T.Group();overlay.add(menu);
    const menuHint=glassPlate(.256,.044,56,true);
    menuHint.userData.paint('看向按钮，右手捏合');
    menuHint.position.set(.067,.056,0);
    menuHint.material.depthTest=false;menuHint.renderOrder=1800;
    menuHint.visible=false;menu.add(menuHint);
    menu.add(back);
    back.position.set(0,-.070,0);
    back.material.depthTest=false;back.renderOrder=1800;
    const dot=new T.Mesh(new T.SphereGeometry(1,16,12),
        new T.MeshBasicMaterial({color:0xfff3c6,toneMapped:false,depthTest:false,depthWrite:false}));
    dot.name='Spatial aim point';dot.renderOrder=2000;overlay.add(dot);
    const gazeRay=new T.Raycaster(), gazeDirection=new T.Vector3(), gazeRotation=new T.Quaternion();
    let deskEyes=0, pendingDeskReport=false;
    const priorTableDraw=room.tabletop.onAfterRender;
    room.tabletop.onAfterRender=function(r,scene,eye,...rest){
        priorTableDraw.call(this,r,scene,eye,...rest);
        if(!active||r!==renderer||!pendingDeskReport)return;
        const eyes=native?native.eyes:r.xr.getCamera().cameras;
        if(eye===eyes[0])deskEyes|=1;
        if(eye===eyes[1])deskEyes|=2;
    };
    const menuText={pause:'Ⅱ',resume:'继续',mute:'静音',subtitles:'字幕',recenter:'视角归中',again:'重看这一幕',desk:'返回书桌',reset:'清空书桌'};
    const controls=Object.entries(menuText).map(([action,text],i)=>{
        const part=memoryButton(action==='pause'?.108:.122,.048,action);
        part.position.set(i?((i-1)%2)*.134:0,i?-.065*Math.floor((i-1)/2):0,0);
        part.material.depthTest=false;part.renderOrder=1800;
        part.name='Comfort '+action;part.visible=false;part.userData.paint(action==='pause'?'暂停':text);menu.add(part);
        return {part,action,kind:'comfort-'+action,hand:{gesture:'press',axis:[0,0,-1],radius:.033,travel:.014}};
    });
    let menuMode=null;
    function menuControls(state){
        const c=state.comfort;if(!c)return [];
        menuHint.visible=c.paused;
        if(menuMode!==c.paused){
            menuMode=c.paused;
            // Local seated coordinates stay put as a player glances down or turns away.
            menu.position.set(-.39,-.075,-.31);
            menu.rotation.set(-.13,.90,0,'YXZ');
        }
        let slot=0;
        for(const control of controls){
            const {action,part}=control;part.visible=c.paused?action!=='pause':action==='pause';
            if(action==='desk')part.visible&&=c.canReturn;
            if(action==='again')part.visible&&=c.canRepeat;
            if(c.paused&&part.visible){
                part.position.set((slot%2)*.134,-.065*Math.floor(slot/2),0);
                slot++;
            }
            if(action==='reset')part.userData.paint(c.confirmReset?'确认清空':'清空书桌');
            if(action==='mute'||action==='subtitles')part.userData.paint(menuText[action]+((action==='mute'?c.muted:c.subtitles)?' · 开':' · 关'));
        }
        return controls.filter(control=>control.part.visible);
    }
    const rift=makeRift(world);
    const ray=new T.Raycaster(), posePoint=new T.Vector3(), aim=new T.Quaternion();
    const gripPoint=new T.Vector3(), dock=new T.Vector3(), start=new T.Vector3();
    const normal=new T.Vector3(), crop=new T.Box3(), shape=new T.Vector3();
    const original=room.group.position.clone();
    const originalScale=room.group.scale.clone();
    const deskEnvironment=desk.environment, deskBackground=desk.background;
    const clearance=new T.Vector3();
    const landing=new T.Vector3();
    let selectLock=false;
    const pocket=new T.Group();pocket.visible=false;world.add(pocket);
    const halfZone=new T.Vector3(.40,.145,.19),zonePoint=new T.Vector3();
    const volume=new T.BoxGeometry(halfZone.x*2,halfZone.y*2,halfZone.z*2);
    const tint=new T.MeshBasicMaterial({color:0x98b9b2,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide});
    const outline=new T.LineBasicMaterial({color:0xffdfa2,transparent:true,opacity:.83,depthWrite:false});
    pocket.add(new T.Mesh(volume,tint),new T.LineSegments(new T.EdgesGeometry(volume),outline));
    const zoneLabel=glassPlate(.36,.060,74,true);
    zoneLabel.position.set(0,-.076,-.12);pocket.add(zoneLabel);
    function anchorPocket(){
        zonePoint.set(0,0,-1).applyQuaternion(listener.quaternion);
        pocket.rotation.y=Math.atan2(-zonePoint.x,-zonePoint.z);
        pocket.position.set(0,-.32,-.38).applyQuaternion(pocket.quaternion).add(listener.position);
        pocket.updateMatrixWorld(true);
    }
    const contactLight=new T.Mesh(new T.RingGeometry(.009,.013,32),
        new T.MeshBasicMaterial({color:0xf9db9a,side:T.DoubleSide,depthTest:true,depthWrite:false,transparent:true,opacity:.88}));
    contactLight.visible=false;contactLight.name='Grip contact';desk.add(contactLight);
    function carriedTo(location,origin){
        pocket.worldToLocal(zonePoint.copy(location));
        return location.distanceTo(origin)>.035&&Math.abs(zonePoint.x)<=halfZone.x&&
            Math.abs(zonePoint.y)<=halfZone.y&&Math.abs(zonePoint.z)<=halfZone.z;
    }
    function showGrip(){
        const grip=hands.grip??held;
        contactLight.visible=Boolean(grip&&!grip.quiet&&grip.mode===read().mode);
        pocket.visible=contactLight.visible&&grip.kind==='carry';
        if(!contactLight.visible)return;
        const owner=grip.mode==='desk'?desk:world;
        if(contactLight.parent!==owner)owner.add(contactLight);
        const part=grip.spec?.relay??grip.part;
        part.localToWorld(contactLight.position.fromArray(grip.spec?.point??[0,0,0]));
        contactLight.quaternion.copy(listener.quaternion);contactLight.position.z+=.008;
        let ready=grip.kind==='photo'?trayDistance(grip.part.getWorldPosition(shape))<1:grip.progress>=(grip.kind==='work'?.86:grip.kind==='extract'?.98:1);
        if(pocket.visible){
            ready=carriedTo(grip.part.getWorldPosition(shape),grip.pickup);
            zoneLabel.userData.paint(ready?'松手收回书桌':'放入此区域，松手收好');
            outline.color.setHex(ready?0x97ffbf:0xffdfa2);
            tint.color.setHex(ready?0x70ffc4:0x98b9b2);tint.opacity=ready?.13:.065;
        }
        contactLight.material.color.setHex(ready?0xc6ffce:0xf9db9a);
    }
    function trayDistance(location){
        room.group.worldToLocal(landing.copy(location)).sub(room.center);
        if(landing.y<-.14||landing.y>.75)return Infinity;
        return Math.hypot(landing.x/.69,landing.z/.43);
    }
    const hands=naturalHands({
        begin(kind){if(kind==='carry')anchorPocket();actions.begin(kind)},
        progress:actions.progress,
        turn:actions.turn,
        finish(kind,cancelled,progress){
            if(kind.startsWith('finale-')){if(!cancelled&&progress>=1)actions.finale(kind.slice(7))}
            else if(kind.startsWith('comfort-')){if(!cancelled&&progress>=1)actions.comfort(kind.slice(8))}
            else actions.finish(kind,cancelled,progress);
        },
        drop(item,location,cancelled){
            if(item.kind==='photo'){
                const placed=trayDistance(location)<1;
                if(!cancelled&&placed){actions.placed();actions.open(item.entry)}
            }else{
                actions.release(item.kind,cancelled,carriedTo(location,item.pickup));
            }
        }
    });
    function sample(frame,source){
        const pointer=frame.getPose(source.targetRaySpace,ref);
        if(!pointer)return false;
        posePoint.copy(pointer.transform.position);aim.copy(pointer.transform.orientation);
        ray.set(posePoint,normal.copy(forward).applyQuaternion(aim));
        gripPoint.copy(posePoint);
        return true;
    }
    function availableTargets(state){
        const {mode,targets,finalePhase}=state,buttons=menuControls(state);
        if(state.comfort?.paused)return buttons;
        if(finalePhase&&mode==='desk')return finalePhase==='menu'?finaleButtons:buttons;
        if(mode==='desk')return [...buttons,...photos,...targets,
            ...(state.future?[{part:future,kind:'future'}]:[]),...(state.replay?[{part:replay,kind:'replay'}]:[])];
        return [...buttons,...(back.visible&&!state.comfort?.paused?[{part:back,kind:'back'}]:[]),...targets];
    }
    function hitRay(pointer,targets){
        let best=null;
        for(const item of targets){
            if(!item.part?.visible)continue;
            item.part.updateWorldMatrix(true,true);
            const hit=pointer.intersectObject(item.part,true).find(value=>value.object.visible);
            if(hit&&hit.distance<(best?.distance??3.2))best={...item,distance:hit.distance};
        }
        return best;
    }
    let pinchArmed=false,litButton=null;
    const uiButton=item=>item&&(item.kind.startsWith('comfort-')||item.kind.startsWith('finale-')||['back','future','replay'].includes(item.kind));
    const localRay=new T.Ray(),plane=new T.Plane(new T.Vector3(0,0,1),0),pointOnButton=new T.Vector3(),inverseButton=new T.Matrix4();
    function updateAim(frame,pose){
        const sources=Array.from(frame.session.inputSources);
        const gaze=sources.find(s=>s.targetRayMode==='gaze')??
            sources.find(s=>s.targetRayMode==='transient-pointer');
        const indicated=gaze&&frame.getPose(gaze.targetRaySpace,ref);
        const transform=indicated?.transform??pose.transform;
        gazeDirection.copy(forward).applyQuaternion(gazeRotation.copy(transform.orientation));
        gazeRay.set(posePoint.copy(transform.position),gazeDirection);
        const targets=availableTargets(read());
        let buttonHit=null,nearest=Infinity;
        for(const item of targets.filter(uiButton)){
            const part=item.part;if(!part?.visible)continue;
            part.updateWorldMatrix(true,false);
            localRay.copy(gazeRay.ray).applyMatrix4(inverseButton.copy(part.matrixWorld).invert());
            if(!localRay.intersectPlane(plane,pointOnButton))continue;
            const size=part.geometry.parameters;
            if(Math.abs(pointOnButton.x)>size.width*.60||Math.abs(pointOnButton.y)>size.height*.66)continue;
            const distance=part.localToWorld(pointOnButton).distanceTo(gazeRay.ray.origin);
            if(distance<nearest){nearest=distance;buttonHit={...item,distance};}
        }
        if(litButton!==buttonHit?.part){
            if(litButton?.userData.focus)litButton.userData.focus(false);
            else if(litButton)litButton.material.color.setHex(0xffffff);
            litButton=buttonHit?.part;
            if(litButton?.userData.focus)litButton.userData.focus(true);
            else if(litButton)litButton.material.color.setHex(0xffdf96);
        }
        const hit=buttonHit??hitRay(gazeRay,targets);
        const depth=Math.max(.18,(hit?.distance??.95)-.008);
        gazeRay.ray.at(depth,dot.position);
        dot.scale.setScalar(depth*(hit?.0052:.0034));
        dot.material.color.setHex(hit?0xffcf69:0xfff4d7);
        const right=sources.find(source=>source.handedness==='right'&&source.hand);
        const finger=right?.hand.get('index-finger-tip'),thumb=right?.hand.get('thumb-tip');
        const a=finger&&frame.getJointPose(finger,ref),b=thumb&&frame.getJointPose(thumb,ref);
        if(!a||!b||frame.session.visibilityState!=='visible'){pinchArmed=false;return false;}
        const gap=shape.copy(a.transform.position).distanceTo(b.transform.position);
        if(gap>.046)pinchArmed=true;
        if(gap>.031||!pinchArmed)return false;
        pinchArmed=false;
        if(!buttonHit)return false;
        const kind=buttonHit.kind;
        if(!kind.startsWith('finale-')&&(held||hands.busy))return false;
        if(kind.startsWith('comfort-'))actions.comfort(kind.slice(8));
        else if(kind.startsWith('finale-'))actions.finale(kind.slice(7));
        else if(kind==='back')actions.press(kind);
        else actions[kind]();
        return true;
    }
    function choose(targets){
        let near=null,min=.095;
        for(const item of targets){
            if(!item.part?.visible)continue;
            item.part.updateWorldMatrix(true,true);
            const distance=crop.setFromObject(item.part).distanceToPoint(gripPoint);
            if(distance<min){min=distance;near=item}
        }
        if(near)return {...near,distance:null};
        return hitRay(ray,targets);
    }
    function release(cancelled){
        if(!held)return;
        const item=held;held=null;
        if(item.kind==='photo'){
            item.part.getWorldPosition(shape);
            const placed=trayDistance(shape)<1;
            item.part.position.copy(item.home);
            if(!cancelled&&placed){actions.placed();actions.open(item.entry)}
        }else{
            const carried=item.kind==='carry'&&carriedTo(item.part.getWorldPosition(shape),item.pickup);
            actions.release(item.kind,cancelled,carried);
        }
    }
    function placeHeld(frame){
        if(!sample(frame,held.source)){release(true);return}
        shape.copy(held.distance===null?gripPoint:ray.ray.at(held.distance,clearance));
        if(held.kind==='photo'||held.kind==='carry'){
            held.part.position.copy(held.part.parent.worldToLocal(shape.add(held.offset)));
        }else{
            const x=shape.x-start.x,y=shape.y-start.y;
            actions.move(held.kind,x,y,shape.x-held.lastX,shape.z-start.z);
            if(held)held.lastX=shape.x;
        }
    }
    function onStart(event){
        const input=event.inputSource;
        if(input.hand||!anchored||held||hands.busy||event.frame.session.visibilityState!=='visible'||!sample(event.frame,input))return;
        const state=read(),mode=state.mode;
        const selected=choose(availableTargets(state));
        if(!selected)return;
        const {part,kind,distance}=selected;
        if(kind.startsWith('comfort-')){actions.comfort(kind.slice(8));return}
        if(kind.startsWith('finale-')){actions.finale(kind.slice(7));return}
        if(kind==='future'||kind==='replay'){actions[kind]();return}
        if(input.targetRayMode!=='tracked-pointer'&&kind!=='back')return;
        if(selected.quiet&&selected.hand?.gesture==='press'){actions.press(kind);return}
        if(kind==='back'||kind==='lamp'||kind==='knock'||kind==='shutter'||kind==='bell'){
            actions.press(kind);return;
        }
        start.copy(distance===null?gripPoint:ray.ray.at(distance,shape));
        held={...selected,source:event.inputSource,mode,home:part.position.clone(),
            offset:part.getWorldPosition(new T.Vector3()).sub(start),lastX:start.x};
        if(kind==='carry'){held.pickup=part.getWorldPosition(new T.Vector3());anchorPocket()}
        actions.begin(kind);
    }
    function panel(plate,text,level=1){
        if(text)plate.userData.paint(text);
        const target=text?level:0;
        plate.material.opacity+=(target-plate.material.opacity)*.13;
        plate.visible=plate.material.opacity>.013;
        plate.scale.setScalar(.96+plate.material.opacity*.04);
    }
    for(const plate of [toast,back,end]){plate.visible=false;plate.material.opacity=0}
    let sessionMode=null, stereoSeen=false, visibleFrames=0;
    async function enter(){
        if(!sessionMode||selectLock||active||read().mode!=='desk')return;
        selectLock=true;button.disabled=launchButton.disabled=true;
        let session;
        try{
            report('requesting');
            message.textContent='请戴好头显，如出现系统提示，请确认进入空间。';
            if(headsetLaunch){
                renderer.xr.useProjectionLayers=false;
                renderer.xr.setFramebufferScaleFactor(.85);
            }
            session=await navigator.xr.requestSession(sessionMode,{optionalFeatures:['hand-tracking']});
            actions.enableAudio();
            
            session.addEventListener('end',()=>{
                release(true);hands.cancel();updateHands(null,null,false);pocket.visible=contactLight.visible=false;
                active=anchored=false;ref=null;cards.visible=outcome.visible=false;
                room.group.position.copy(original);room.group.scale.copy(originalScale);
                overlay.removeFromParent();desk.environment=deskEnvironment;desk.background=deskBackground;
                visibleFrames=0;pendingDeskReport=false;
                delete document.body.dataset.spatial;
                button.disabled=launchButton.disabled=false;stereoSeen=false;launchButton.hidden=false;
                message.textContent='已退出沉浸空间。';report('ended');actions.exit();
            },{once:true});
            session.addEventListener('selectstart',onStart);
            session.addEventListener('selectend',event=>{
                if(held?.source!==event.inputSource)return;
                placeHeld(event.frame);release(false);
            });
            session.addEventListener('inputsourceschange',event=>{
                if(held&&event.removed.includes(held.source))release(true);
            });
            session.addEventListener('visibilitychange',()=>{
                if(session.visibilityState!=='visible'){release(true);hands.cancel();if(visibleFrames>0)actions.trackingLost?.()}
            });
            renderer.xr.setReferenceSpaceType('local');renderer.xr.enabled=true;
            await renderer.xr.setSession(session);
            // In metres relative to the seated eye: the tabletop is below the photos;
            // the front edge is within reach and the first row is directly ahead.
            room.group.position.set(0,-.37,-.72);room.group.scale.setScalar(.20);
            desk.environment=world.environment;
            if(session.environmentBlendMode==='opaque')desk.background=new T.Color(0x233140);
            pendingDeskReport=true;deskEyes=0;
            active=true;document.body.dataset.spatial='active';
            report('session');
        }catch(error){
            await session?.end().catch(()=>{});
            const permission=error.name==='SecurityError'||error.name==='NotAllowedError';
            message.textContent=permission?'请点下方按钮，在头显中确认进入。':'未能启动沉浸空间，请戴好头显后重试。';
            status.textContent=message.textContent;
            launchButton.hidden=false;button.disabled=launchButton.disabled=false;
            report(permission?'gesture':'failed');
            console.warn('TimeMachineXR',error.name,error.message);
        }finally{selectLock=false}
    }
    (async()=>{
        if(native){
            room.group.position.set(0,-.44,-.48);room.group.scale.setScalar(.20);
            desk.environment=world.environment;desk.background=null;renderer.setClearColor(0x000000,0);
            renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);
            active=true;pendingDeskReport=true;document.body.dataset.spatial='active';
            report('session');return;
        }
        for(const mode of headsetLaunch?['immersive-vr','immersive-ar']:['immersive-ar','immersive-vr']){
            if(!await navigator.xr.isSessionSupported(mode).catch(()=>false))continue;
            sessionMode=mode;button.hidden=false;launchButton.hidden=false;report('ready');
            if(headsetLaunch)await enter();
            return;
        }
        if(headsetLaunch)unavailable();
    })();
    launchButton.addEventListener('click',enter);
    button.addEventListener('click',enter);
    return {
        get active(){return active},listener,
        cancel(){release(true);hands.cancel();pocket.visible=contactLight.visible=false},
        recenter(){if(active){this.cancel();anchored=false;menuMode=null}},
        nearGrip(targets){return hands.nearGrip(targets)},
        fingertipDistance(box){return hands.fingertipDistance(box)},
        get manipulating(){return Boolean(held||hands.busy)},
        get holdingPhoto(){return held?.kind==='photo'||Boolean(hands.photo)},
        get photoEntry(){return held?.kind==='photo'?held.entry:hands.grip?.kind==='photo'?hands.grip.entry:null},
        photoFocus(){
            const part=held?.kind==='photo'?held.part:hands.photo;
            if(!part)return 0;
            const distance=trayDistance(part.getWorldPosition(shape));
            return 1-T.MathUtils.smoothstep(distance,.64,1.16);
        },
        frame(frame){
            if(native)frame=native.read();
            if(native&&!frame){hands.cancel();updateHands(null,null,false);return false;}
            if(!frame||!active)return false;
            if(!anchored){
                const base=native?native.identity:renderer.xr.getReferenceSpace();
                const initial=frame.getViewerPose(base);
                if(!initial)return false;
                normal.copy(forward).applyQuaternion(aim.copy(initial.transform.orientation));
                const yaw=Math.atan2(-normal.x,-normal.z);
                aim.setFromAxisAngle(up,yaw);
                if(native){
                    ref=native.center(initial.transform.position,aim);
                    actions.enableAudio();
                }else{
                    ref=base.getOffsetReferenceSpace(new XRRigidTransform(initial.transform.position,{x:aim.x,y:aim.y,z:aim.z,w:aim.w}));
                    renderer.xr.setReferenceSpace(ref);
                }
                anchored=true;
                return false;
            }
            const pose=frame.getViewerPose(ref);
            if(!pose){pinchArmed=false;release(true);hands.cancel();updateHands(null,null,false);if(visibleFrames>0)actions.trackingLost?.();return false}
            if(frame.session.visibilityState==='visible')visibleFrames++;
            if(!stereoSeen&&pose.views.some(v=>v.eye==='left')&&pose.views.some(v=>v.eye==='right')){
                stereoSeen=true;
            }
            updateHands(frame,ref,read().mode==='memory'?world:desk);
            listener.position.copy(pose.transform.position);listener.quaternion.copy(pose.transform.orientation);
            listener.updateMatrixWorld(true);
            if(updateAim(frame,pose))return true;
            if(held){
                if(read().mode!==held.mode)release(true);
                else placeHeld(frame);
            }else{
                const state=read();
                hands.frame(frame,ref,state.mode,availableTargets(state));
            }
            return true;
        },
        draw(){
            const {mode,opening,kept,ending,firstPhoto,finalePhase,future:unlocked,replay:canReplay}=read();
            cards.visible=mode==='desk'&&!finalePhase;
            const showFinale=mode==='desk'&&finalePhase==='menu';
            if(showFinale&&!outcome.visible){
                this.cancel();
                zonePoint.set(0,0,-1).applyQuaternion(listener.quaternion);
                outcome.rotation.y=Math.atan2(-zonePoint.x,-zonePoint.z);
                outcome.position.set(0,-.07,-.75).applyQuaternion(outcome.quaternion).add(listener.position);
            }
            outcome.visible=showFinale;
            title.visible=cards.visible&&firstPhoto&&!canReplay&&!read().comfort?.paused;
            if(title.visible){
                const photo=held?.kind==='photo'?held.part:hands.photo;
                const ready=photo&&trayDistance(photo.getWorldPosition(shape))<1;
                title.userData.paint(photo?(ready?'松手进入':'移到玻璃托盘'):'捏起任一张照片');
                title.scale.setScalar(photo?.63:1);
                title.position.set(0,photo?1.57:2.54,photo?-.79:-.57);
            }
            future.visible=cards.visible&&unlocked&&!read().comfort?.paused;
            replay.visible=cards.visible&&canReplay&&!read().comfort?.paused;
            if(replay.visible)replay.userData.paint(unlocked?'重看片尾':'看完片尾去东京');
            menuControls(read());showGrip();
            const line=mode==='memory'?read().subtitle:'';
            subtitle.visible=Boolean(line);
            if(line){
                subtitle.userData.paint(line);
                subtitle.position.copy(listener.position).add(subtitleOffset.set(0,-.23,-1.15).applyQuaternion(listener.quaternion));
                subtitle.quaternion.copy(listener.quaternion);
            }
            const prior=renderer.autoClear;
            renderer.autoClear=false;
            try{
                menu.visible=!showFinale||!!read().comfort?.paused;
                panel(back,!read().comfort?.paused&&['memory','opening','ending'].includes(mode)?'返回':'');
                panel(toast,kept);
                panel(end,ending?'有些日子，\n听见一声就回来了。':'',ending);
                const scene=mode==='memory'?world:desk;
                if(overlay.parent!==scene)scene.add(overlay);
                const drawEye=eye=>{
                    renderer.clear(true,true,true);
                    renderer.render(scene,eye);
                    if(mode==='opening'||mode==='returning'){
                        renderer.clearDepth();
                        rift(renderer,eye,room.group.localToWorld(dock.copy(room.riftCenter)),opening);
                    }
                };
                if(native)native.draw(renderer,drawEye,camera.far,scene===desk);else drawEye(camera);
                if(pendingDeskReport&&deskEyes===3){
                    report('desk-both-eyes');pendingDeskReport=false;
                    if(native){
                        if(window.MemoryDevice.captureRequested()){
                            const copy=document.createElement('canvas');
                            copy.width=1024;copy.height=Math.round(1024*renderer.domElement.height/renderer.domElement.width);
                            const canvas=renderer.domElement;
                            copy.getContext('2d').drawImage(canvas,0,0,canvas.width,canvas.height*.75,0,0,copy.width,copy.height);
                            window.MemoryDevice.tableCapture(copy.toDataURL('image/jpeg',.88).split(',')[1]);
                        }
                        window.MemoryDevice.tableReady();
                    }
                }
                if(stereoSeen===true){report('stereo');stereoSeen='reported'}
            }finally{renderer.autoClear=prior}
        }
    };
}

