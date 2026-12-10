import * as T from 'three';
import {riftShape} from '/memory-rift.mjs';
import {naturalHands} from '/memory-hands.mjs';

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
        gloss.addColorStop(0,capsule?'#8fbbd8d8':reading?'#233342f5':'#344c63eb');
        gloss.addColorStop(.51,capsule?'#405b80b9':reading?'#1d2936f5':'#25364bd1');
        gloss.addColorStop(1,capsule?'#243954ed':reading?'#121a24f2':'#101e2bea');
        ctx.clearRect(0,0,w,h);
        ctx.beginPath();ctx.roundRect(4,4,w-8,h-8,capsule?h*.47:Math.min(48,h*.20));
        ctx.fillStyle=gloss;ctx.fill();ctx.strokeStyle='#c8e4fa93';ctx.lineWidth=4;ctx.stroke();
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
        ctx.font=`500 ${fontSize}px ${font}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f2f7ff';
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
                'tokyo-relay':'按开通信盘',extract:xr?'捏住向身前拉':'按住向下拖',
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

function trackedHands(world){
    const chains=['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].map(digit=>
        [digit+'-metacarpal',digit+'-phalanx-proximal',...(digit==='thumb'?[]:[digit+'-phalanx-intermediate']),
            digit+'-phalanx-distal',digit+'-tip']);
    const names=['wrist',...chains.flat()],ids=new Map(names.map((name,i)=>[name,i]));
    const edges=chains.flatMap(chain=>chain.map((name,i)=>[i?ids.get(chain[i-1]):0,ids.get(name)]));
    const palmIds=[0,...chains.map(chain=>ids.get(chain[1]))];
    const skin=new T.MeshStandardMaterial({color:0xc7a78d,roughness:.86,side:T.DoubleSide});
    const sphere=new T.SphereGeometry(1,10,7),bone=new T.CylinderGeometry(.87,1,1,10);
    const scale=new T.Vector3(),middle=new T.Vector3(),axis=new T.Vector3(),rotation=new T.Quaternion(),matrix=new T.Matrix4();
    const rigs=Array.from({length:2},()=>{
        const group=new T.Group();group.name='Tracked memory hand';group.visible=false;world.add(group);
        const joints=new T.InstancedMesh(sphere,skin,25),bones=new T.InstancedMesh(bone,skin,24);
        for(const part of [joints,bones]){part.frustumCulled=false;part.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(part)}
        const palm=new T.BufferGeometry(),vertices=new T.Float32BufferAttribute(new Float32Array(18),3);
        vertices.setUsage(T.DynamicDrawUsage);palm.setAttribute('position',vertices);
        palm.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]);
        const mesh=new T.Mesh(palm,skin);mesh.frustumCulled=false;group.add(mesh);
        return {group,joints,bones,palm,mesh,vertices,positions:names.map(()=>new T.Vector3()),radii:new Float32Array(25)};
    });
    return (frame,reference,visible)=>{
        for(const rig of rigs)rig.group.visible=false;
        if(!visible||!frame?.getJointPose||frame.session.visibilityState!=='visible')return;
        let count=0;
        for(const source of frame.session.inputSources){
            if(!source.hand||count===2)continue;
            const r=rigs[count++];r.joints.count=r.bones.count=0;
            names.forEach((name,i)=>{
                const joint=source.hand.get(name),pose=joint&&frame.getJointPose(joint,reference);
                if(!pose){r.radii[i]=0;return}
                const p=r.positions[i].copy(pose.transform.position);
                const radius=T.MathUtils.clamp(pose.radius||.007,.003,.022);r.radii[i]=radius;
                r.joints.setMatrixAt(r.joints.count++,matrix.makeScale(radius,radius,radius).setPosition(p));
            });
            for(const [a,b] of edges){
                if(!r.radii[a]||!r.radii[b])continue;
                axis.subVectors(r.positions[b],r.positions[a]);const length=axis.length();
                if(length<.001)continue;
                const radius=(r.radii[a]+r.radii[b])*.5;
                middle.addVectors(r.positions[a],r.positions[b]).multiplyScalar(.5);
                rotation.setFromUnitVectors(up,axis.multiplyScalar(1/length));
                r.bones.setMatrixAt(r.bones.count++,matrix.compose(middle,rotation,scale.set(radius,length,radius)));
            }
            r.mesh.visible=palmIds.every(i=>r.radii[i]>0);
            if(r.mesh.visible){
                palmIds.forEach((i,j)=>{const p=r.positions[i];r.vertices.setXYZ(j,p.x,p.y,p.z)});
                r.vertices.needsUpdate=true;r.palm.computeVertexNormals();
            }
            r.joints.instanceMatrix.needsUpdate=r.bones.instanceMatrix.needsUpdate=true;
            r.group.visible=r.joints.count>0;
        }
    };
}

export function memorySpatial({renderer,camera,desk,world,room,album,read,actions,button,status}){
    const listener=new T.Object3D();
    let active=false,ref=null,anchored=false,held=null;
    if(!window.isSecureContext||!navigator.xr)return {active,listener};

    const updateHands=trackedHands(world);
    const view=new T.Scene();
    const cards=new T.Group();
    cards.visible=false;room.group.add(cards);
    const outcome=new T.Group();outcome.name='Finale glass buttons';outcome.visible=false;room.group.add(outcome);
    const congratulation=glassPlate(1.72,.35,83,false,true);
    congratulation.userData.paint('Congratulations');congratulation.position.set(0,2.78,.12);outcome.add(congratulation);
    const finaleButtons=['replay','finish'].map((choice,index)=>{
        const part=glassPlate(.78,.28,136,false,true);
        part.name='Finale '+choice;part.position.set(index?.455:-.455,2.33,.19);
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
    const back=glassPlate(.12,.083,290),end=glassPlate(1.16,.25,47);
    const future=glassPlate(1.59,.36,62),replay=glassPlate(1.32,.32,71);
    back.userData.paint('↩');
    end.userData.paint('有些日子，\n听见一声就回来了。');
    const subtitle=glassPlate(.70,.145,48,true),subtitleOffset=new T.Vector3();
    subtitle.name='Spoken subtitle';subtitle.visible=false;
    const hud=new T.Group();view.add(hud);hud.add(toast,back,end,subtitle);
    future.position.set(.85,2.38,-.36);replay.position.set(-.87,2.38,-.36);
    future.userData.paint('2048 · 去看看未来');replay.userData.paint('重看片尾');cards.add(future,replay);
    future.visible=replay.visible=false;
    back.position.set(-.36,.16,-.62);toast.position.set(0,.03,-1.36);
    end.position.set(0,.02,-1.34);

    const menu=new T.Group();view.add(menu);
    const menuText={pause:'Ⅱ',resume:'继续',mute:'静音',subtitles:'字幕',recenter:'视角归中',again:'重看这一幕',desk:'返回书桌',reset:'清空书桌'};
    const controls=Object.entries(menuText).map(([action,text],i)=>{
        const part=glassPlate(action==='pause'?.051:.109,.042,action==='pause'?230:112,true);
        part.position.set(i?((i-1)%2-.5)*.124:.19,i?.084-Math.floor((i-1)/2)*.059:.095,0);
        part.name='Comfort '+action;part.visible=false;part.userData.paint(text);menu.add(part);
        return {part,action,kind:'comfort-'+action,hand:{gesture:'press',axis:[0,0,-1],radius:.033,travel:.014}};
    });
    let menuMode=null;
    function menuControls(state){
        const c=state.comfort;if(!c)return [];
        if(menuMode!==c.paused){
            menuMode=c.paused;menu.quaternion.copy(listener.quaternion);
            menu.position.set(0,-.035,-.41).applyQuaternion(menu.quaternion).add(listener.position);
        }
        for(const control of controls){
            const {action,part}=control;part.visible=c.paused?action!=='pause':action==='pause';
            if(action==='desk')part.visible&&=c.canReturn;
            if(action==='again')part.visible&&=c.canRepeat;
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
    const clearance=new T.Vector3();
    const landing=new T.Vector3();
    let selectLock=false;
    const pocket=glassPlate(.19,.064,140);
    pocket.position.set(0,-.29,-.31);pocket.visible=false;world.add(pocket);
    const contactLight=new T.Mesh(new T.RingGeometry(.009,.013,32),
        new T.MeshBasicMaterial({color:0xf9db9a,side:T.DoubleSide,depthTest:true,depthWrite:false,transparent:true,opacity:.88}));
    contactLight.visible=false;contactLight.name='Grip contact';desk.add(contactLight);
    function carriedTo(body,location,origin){
        return location.distanceTo(origin)>.072&&Math.hypot((location.x-pocket.position.x)/.125,
            (location.y-pocket.position.y)/.073,(location.z-pocket.position.z)/.095)<=1;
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
        let ready=grip.kind==='photo'?trayDistance(grip.part.getWorldPosition(shape))<1:grip.progress>=(grip.kind==='work'?.86:1);
        if(pocket.visible){
            ready=carriedTo(listener,grip.part.getWorldPosition(shape),grip.origin??start);
            pocket.userData.paint(ready?'松手收好':'带回书桌');
            pocket.material.color.setHex(ready?0xc6ffce:0xf2deb1);
        }
        contactLight.material.color.setHex(ready?0xc6ffce:0xf9db9a);
    }
    function trayDistance(location){
        room.group.worldToLocal(landing.copy(location)).sub(room.center);
        if(landing.y<-.14||landing.y>.75)return Infinity;
        return Math.hypot(landing.x/.69,landing.z/.43);
    }
    const hands=naturalHands({
        begin:actions.begin,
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
                actions.release(item.kind,cancelled,carriedTo(listener,location,item.origin));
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
        if(finalePhase&&mode==='desk')return finalePhase==='menu'?[...buttons,...finaleButtons]:buttons;
        if(mode==='desk')return [...buttons,...photos,...targets,
            ...(state.future?[{part:future,kind:'future'}]:[]),...(state.replay?[{part:replay,kind:'replay'}]:[])];
        return [...buttons,...(back.visible?[{part:back,kind:'back'}]:[]),...targets];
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
        let best=null;
        for(const item of targets){
            if(!item.part?.visible)continue;
            const hit=ray.intersectObject(item.part,true).find(value=>value.object.visible);
            if(hit&&hit.distance<(best?.distance??3.2))best={...item,distance:hit.distance};
        }
        return best;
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
            const carried=item.kind==='carry'&&carriedTo(listener,item.part.getWorldPosition(shape),start);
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
    let sessionMode='immersive-ar';
    async function enter(){
        if(selectLock||active||read().mode!=='desk')return;
        selectLock=true;button.disabled=true;
        let session;
        try{
            actions.enableAudio();
            session=await navigator.xr.requestSession(sessionMode,{optionalFeatures:['hand-tracking']});
            
            session.addEventListener('end',()=>{
                release(true);hands.cancel();updateHands(null,null,false);pocket.visible=contactLight.visible=false;
                active=anchored=false;ref=null;cards.visible=outcome.visible=false;
                room.group.position.copy(original);room.group.scale.copy(originalScale);
                delete document.body.dataset.spatial;
                button.disabled=false;actions.exit();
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
                if(session.visibilityState!=='visible'){release(true);hands.cancel();actions.trackingLost?.()}
            });
            renderer.xr.setReferenceSpaceType('local');renderer.xr.enabled=true;
            await renderer.xr.setSession(session);
            room.group.position.set(0,-.57,-.45);room.group.scale.setScalar(.25);
            active=true;document.body.dataset.spatial='active';
        }catch{
            await session?.end().catch(()=>{});
            status.textContent='空间模式未启动，可继续使用桌面预览';button.disabled=false;
        }finally{selectLock=false}
    }
    (async()=>{for(const mode of ['immersive-ar','immersive-vr']){
        if(await navigator.xr.isSessionSupported(mode).catch(()=>false)){sessionMode=mode;button.hidden=false;break}
    }})();
    button.addEventListener('click',enter);
    return {
        get active(){return active},listener,
        cancel(){release(true);hands.cancel();pocket.visible=contactLight.visible=false},
        recenter(){if(active){this.cancel();anchored=false;menuMode=null}},
        nearGrip(targets){return hands.nearGrip(targets)},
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
            if(!frame||!active)return false;
            if(!anchored){
                const base=renderer.xr.getReferenceSpace();
                const initial=frame.getViewerPose(base);
                if(!initial)return false;
                normal.copy(forward).applyQuaternion(aim.copy(initial.transform.orientation));
                const yaw=Math.atan2(-normal.x,-normal.z);
                aim.setFromAxisAngle(up,yaw);
                ref=base.getOffsetReferenceSpace(new XRRigidTransform(initial.transform.position,{x:aim.x,y:aim.y,z:aim.z,w:aim.w}));
                renderer.xr.setReferenceSpace(ref);anchored=true;
                return false;
            }
            const pose=frame.getViewerPose(ref);
            if(!pose){release(true);hands.cancel();updateHands(null,null,false);actions.trackingLost?.();return false}
            updateHands(frame,ref,read().mode==='memory');
            listener.position.copy(pose.transform.position);listener.quaternion.copy(pose.transform.orientation);
            listener.updateMatrixWorld(true);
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
            outcome.visible=mode==='desk'&&finalePhase==='menu';
            title.visible=cards.visible&&firstPhoto;
            if(title.visible){
                const photo=held?.kind==='photo'?held.part:hands.photo;
                const ready=photo&&trayDistance(photo.getWorldPosition(shape))<1;
                title.userData.paint(photo?(ready?'松手进入':'移到玻璃托盘'):'捏起任一张照片');
                title.scale.setScalar(photo?.63:1);
                title.position.set(0,photo?1.57:2.54,photo?-.79:-.57);
            }
            future.visible=cards.visible&&unlocked;
            replay.visible=cards.visible&&canReplay;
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
                renderer.clear(true,true,true);
                if(mode==='memory')renderer.render(world,camera);
                else{
                    renderer.render(desk,camera);
                    if(mode==='opening'||mode==='returning'){
                        renderer.clearDepth();
                        rift(renderer,camera,room.group.localToWorld(dock.copy(room.riftCenter)),opening);
                    }
                }
                panel(back,['memory','opening','ending'].includes(mode)?'↩':'');
                panel(toast,kept);
                panel(end,ending?'有些日子，\n听见一声就回来了。':'',ending);
                if(hud.children.some(plate=>plate.visible)||controls.some(c=>c.part.visible)){
                    renderer.clearDepth();renderer.render(view,camera);
                }
            }finally{renderer.autoClear=prior}
        }
    };
}

