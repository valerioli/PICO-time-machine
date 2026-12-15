import * as T from 'three';

const indexTip='index-finger-tip';
const thumbTip='thumb-tip';
const defaults=new Map([
    ['photo',{gesture:'grip',radius:.088}],
    ['carry',{gesture:'grip',radius:.084}],
    ['tear',{gesture:'grip',radius:.075}],
    ['tune',{gesture:'turn',radius:.061,axis:[0,0,1]}],
    ['lamp',{gesture:'press',radius:.065,axis:[0,0,-1],travel:.018}],
    ['knock',{gesture:'press',radius:.085,axis:[0,0,-1],travel:.022}],
    ['shutter',{gesture:'press',radius:.032,axis:[0,-1,0],travel:.010,atSurface:true,openHand:true,faceRadius:.016,releaseRadius:.042}],
    ['bell',{gesture:'press',radius:.038,axis:[0,-1,0],travel:.004,atSurface:true,
        openHand:true,faceRadius:.025,approach:.00035,releaseRadius:.048}],
    ['back',{gesture:'press',radius:.071,axis:[0,0,-1],travel:.025}],
    ['future',{gesture:'press',radius:.12,axis:[0,0,-1],travel:.025}],
    ['replay',{gesture:'press',radius:.085,axis:[0,0,-1],travel:.025}]
]);
const clamp=value=>T.MathUtils.clamp(value,0,1);
const point=(part,local)=>part.localToWorld(new T.Vector3(...(local??[0,0,0])));
const normal=(part,axis)=>new T.Vector3(...axis).transformDirection(part.matrixWorld);

export function signedHandTurn(from,to,axis){
    const a=from.clone().addScaledVector(axis,-from.dot(axis));
    const b=to.clone().addScaledVector(axis,-to.dot(axis));
    if(a.lengthSq()<.00012||b.lengthSq()<.00012)return 0;
    return Math.atan2(axis.dot(a.clone().cross(b)),a.dot(b));
}

export function naturalHands(callbacks){
    let held=null;
    const fingers=new Map();
    const center=new T.Vector3(), chord=new T.Vector3(),offset=new T.Vector3();

    function drop(cancelled){
        if(!held)return;
        const state=held;held=null;
        if(state.kind==='photo'||state.kind==='carry'){
            const location=state.part.getWorldPosition(new T.Vector3());
            state.part.position.copy(state.home);
            callbacks.drop(state,location,cancelled);
        }else if(state.kind!=='tune'){
            callbacks.finish(state.kind,cancelled,state.progress??0);
        }
    }
    // Beijing shutter only. Validate a sustained approach near the face, never add frame noise.
    function slowShutter(previous,part,contact,depth,tracking){
        const now=performance.now();
        let path=previous;
        if(!path||path.part!==part||now-path.at>50||now<path.at){
            if(tracking||depth>.001||depth<-.034)return null;
            return {part,at:now,start:now,moved:now,p:contact.clone(),d:depth,base:depth,steps:0,side:0};
        }
        const advance=depth-path.d;
        const travel2=contact.distanceToSquared(path.p);
        const side=Math.sqrt(Math.max(0,travel2-advance*advance));
        if(advance<-.00045||advance>=.0018||side>.0025||now-path.moved>55)return null;
        if(advance>.00009){path.steps++;path.moved=now}
        path.at=now;path.p.copy(contact);path.d=depth;path.side+=side;
        const net=depth-path.base,elapsed=now-path.start;
        if(path.side>.0015+Math.max(0,net)*.85)return null;
        path.ready=elapsed>=32&&path.steps>=3&&net>=.0023&&advance>0;
        if(elapsed>=100){
            if(tracking&&net<.002)return null;
            path.start=now;path.base=depth;path.steps=0;path.side=0;
        }
        return path;
    }
    function choose(targets,finger){
        const approach=finger.shutterPath;
        if(approach)finger.shutterPath=null;
        let best=null;
        const span=finger.index.distanceTo(finger.thumb);
        center.copy(finger.index).add(finger.thumb).multiplyScalar(.5);
        for(const target of targets){
            if(!target.part?.visible||target.part.userData.actionDisabled)continue;
            const spec={...defaults.get(target.kind),...target.hand};
            if(!spec.gesture)continue;
            const origin=point(spec.relay??target.part,spec.point);
            const grip=spec.gesture==='grip'||spec.gesture==='turn';
            const digit=grip?null:spec.digit==='thumb'?'thumb':'index';
            const contact=grip?center:finger[digit];
            if(finger.latch?.part===target.part)continue;
            const distance=contact.distanceTo(origin);
            if(distance>=spec.radius*1.42||(best&&distance>=best.distance))continue;
            if(spec.gesture==='grip'&&((!finger.closing&&target.kind!=='tear'&&!spec.acceptClosed)||span>.045))continue;
            if(spec.gesture==='turn'&&(span>(target.kind==='tune'?.060:.079)||(span<.025&&!(target.kind==='tune'&&finger.knuckles))))continue;
            let continuous=null;
            if(spec.gesture==='press'){
                if(spec.openHand&&span<.044)continue;
                const inward=normal(spec.relay??target.part,spec.axis);
                const previous=finger.previous[digit];
                if(!previous)continue;
                const fast=offset.copy(contact).sub(previous).dot(inward)>=(spec.approach??.0018);
                if(!fast&&target.kind!=='shutter')continue;
                if(spec.faceRadius){
                    const depth=offset.copy(contact).sub(origin).dot(inward);
                    if(depth>spec.travel||offset.addScaledVector(inward,-depth).length()>spec.faceRadius*1.5)continue;
                    if(offset.copy(previous).sub(origin).dot(inward)>.001)continue;
                    if(!fast){
                        const path=slowShutter(approach,target.part,contact,depth,false);
                        if(!path?.ready||depth<-.004){finger.shutterPath=path;continue}
                        if(fingers.size>1&&[...fingers.values()].some(f=>f.latch?.part===target.part))continue;
                        continuous=path;
                    }
                }
            }
            best={...target,spec,origin,contact:contact.clone(),distance,digit};
            if(continuous)best.shutterStroke=continuous;
        }
        return best;
    }
    function begin(source,mode,target,finger){
        const {part,kind,spec}=target;
        const pivot=spec.pivot?.getWorldPosition(new T.Vector3());
        const axis=spec.axis?normal(spec.relay??part,spec.axis):null;
        held={...target,source,mode,axis,pivot,progress:0,totalTurn:0,
            home:part.position.clone(),
            offset:part.getWorldPosition(new T.Vector3()).sub(target.contact),
            before:finger.index.clone().sub(finger.thumb)};
        if(pivot){
            held.before.copy(target.contact).sub(pivot);
            held.sweepHeight=held.before.dot(axis);
            held.sweepRadius=held.before.clone().addScaledVector(axis,-held.sweepHeight).length();
        }
        if(kind==='carry')held.pickup=part.getWorldPosition(new T.Vector3());
        callbacks.begin(kind);
        if(kind==='tune'&&finger.knuckles){
            held.useKnuckles=true;
            held.before.copy(finger.knuckles);
        }
    }
    function track(finger){
        const s=held,{kind,part,spec}=s;
        const span=finger.index.distanceTo(finger.thumb);
        center.copy(finger.index).add(finger.thumb).multiplyScalar(.5);
        if(spec.gesture==='grip'){
            if(span>.064){drop(false);return}
            if(kind==='photo'||kind==='carry'){
                part.position.copy(part.parent.worldToLocal(center.add(s.offset)));
            }else{
                const change=center.sub(s.contact);
                const travel=spec.axis?change.dot(s.axis):change.x;
                s.progress=clamp(travel/(spec.travel??.11));
                callbacks.progress(kind,s.progress);
                if(kind==='tear'&&s.progress>=1)drop(false);
            }
            return;
        }
        if(spec.gesture==='turn'){
            if((!s.useKnuckles&&span<.018)||span>.090||center.distanceTo(s.origin)>(kind==='tune'?.11:.078)){drop(false);return}
            if(s.useKnuckles){
                if(!finger.knuckles){drop(true);return}
                chord.copy(finger.knuckles);
            }else chord.copy(finger.index).sub(finger.thumb);
            const angle=signedHandTurn(s.before,chord,s.axis);
            if(Math.abs(angle)<.75)callbacks.turn(angle,kind);
            s.before.copy(chord);
            return;
        }
        const contact=finger[s.digit];
        if(contact.distanceTo(s.origin)>spec.radius+.055){drop(true);return}
        if(spec.openHand&&span<.039){drop(true);return}
        if(spec.faceRadius){
            const depth=offset.copy(contact).sub(s.origin).dot(s.axis);
            if(depth<-.034||offset.addScaledVector(s.axis,-depth).length()>spec.faceRadius*1.5){drop(true);return}
            if(s.shutterStroke){
                const prior=s.shutterStroke.d;
                // An ordinary fast approach still wins inside its original start limits.
                if(prior<=.001&&depth<=spec.travel&&depth-prior>=(spec.approach??.0018))s.shutterStroke=null;
                else if(!slowShutter(s.shutterStroke,part,contact,depth,true)){drop(true);return}
            }
        }
        if(spec.gesture==='sweep'){
            chord.copy(contact).sub(s.pivot);
            const axial=chord.dot(s.axis),radial=chord.lengthSq()-axial*axial;
            if(Math.abs(axial-s.sweepHeight)>.024||Math.abs(Math.sqrt(Math.max(0,radial))-s.sweepRadius)>.022){drop(true);return}
            const angle=signedHandTurn(s.before,chord,s.axis);
            if(Math.abs(angle)<.87)s.totalTurn+=angle;
            s.before.copy(chord);
            s.progress=clamp(s.totalTurn/spec.sweep);
        }else{
            s.progress=clamp(chord.copy(contact).sub(spec.atSurface?s.origin:s.contact).dot(s.axis)/spec.travel);
        }
        callbacks.progress(kind,s.progress);
        if(s.progress>=1){
            finger.latch={part,digit:s.digit,origin:s.origin,releaseRadius:spec.releaseRadius};
            drop(false);
        }
    }
    function read(frame,reference,source){
        const index=source.hand?.get(indexTip), thumb=source.hand?.get(thumbTip);
        const tip=index&&frame.getJointPose(index,reference), pad=thumb&&frame.getJointPose(thumb,reference);
        if(!tip||!pad){fingers.delete(source);return null}
        let finger=fingers.get(source);
        if(!finger){
            finger={index:new T.Vector3(),thumb:new T.Vector3(),previous:{},latch:null};
            fingers.set(source,finger);
        }else{
            finger.previous.index=finger.index.clone();
            finger.previous.thumb=finger.thumb.clone();
        }
        const oldSpan=finger.index.distanceTo(finger.thumb);
        finger.index.copy(tip.transform.position);finger.thumb.copy(pad.transform.position);
        const inner=source.hand.get('index-finger-phalanx-proximal'),outer=source.hand.get('pinky-finger-phalanx-proximal');
        const i=inner&&frame.getJointPose(inner,reference),o=outer&&frame.getJointPose(outer,reference);
        if(i&&o)(finger.knuckles??=new T.Vector3()).copy(i.transform.position).sub(o.transform.position);
        else finger.knuckles=null;
        finger.closing=Boolean(finger.previous.index)&&oldSpan>.045&&finger.index.distanceTo(finger.thumb)<=.045;
        if(finger.latch){
            const {part,digit,origin,releaseRadius}=finger.latch;
            if(releaseRadius){
                if(finger[digit].distanceTo(origin)>releaseRadius)finger.latch=null;
            }else{
                const p=part.getWorldPosition(new T.Vector3());
                if(Math.min(finger.index.distanceTo(p),finger.thumb.distanceTo(p))>.085)finger.latch=null;
            }
        }
        return finger;
    }
    return {
        // Passive proximity only. Never capture a hand or displace a photo gesture.
        fingertipDistance(box){
            let nearest=Infinity;
            for(const finger of fingers.values())nearest=Math.min(nearest,box.distanceToPoint(finger.index));
            return nearest;
        },
        nearGrip(targets){
            let near=null,best=.14;
            for(const target of targets){
                if(!target.part?.visible)continue;
                const origin=point(target.hand?.relay??target.part,target.hand?.point);
                for(const finger of fingers.values()){
                    const distance=Math.min(finger.index.distanceTo(origin),finger.thumb.distanceTo(origin));
                    if(distance<best){near=target;best=distance}
                }
            }
            return near;
        },
        get busy(){return Boolean(held)},
        get grip(){return held},
        get photo(){return held?.kind==='photo'?held.part:null},
        cancel(){drop(true);fingers.clear()},
        frame(frame,reference,mode,targets){
            if(!frame.getJointPose||frame.session.visibilityState!=='visible'){drop(true);fingers.clear();return}
            const sources=Array.from(frame.session.inputSources).filter(source=>source.hand);
            for(const source of fingers.keys())if(!sources.includes(source))fingers.delete(source);
            if(held&&(!sources.includes(held.source)||held.mode!==mode))drop(true);
            for(const source of sources){
                const finger=read(frame,reference,source);
                if(!finger){if(held?.source===source)drop(true);continue}
                if(held){if(finger.shutterPath)finger.shutterPath=null;if(held.source===source)track(finger);continue}
                const target=choose(targets,finger);
                if(target)begin(source,mode,target,finger);
            }
        }
    };
}
