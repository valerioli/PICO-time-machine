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
    function choose(targets,finger){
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
            if(distance>=spec.radius||(best&&distance>=best.distance))continue;
            if(spec.gesture==='grip'&&(!finger.closing||span>.039)||spec.gesture==='turn'&&(span<.025||span>.079))continue;
            if(spec.gesture==='press'){
                if(spec.openHand&&span<.044)continue;
                const inward=normal(spec.relay??target.part,spec.axis);
                const previous=finger.previous[digit];
                if(!previous||offset.copy(contact).sub(previous).dot(inward)<(spec.approach??.0018))continue;
                if(spec.faceRadius){
                    const depth=offset.copy(contact).sub(origin).dot(inward);
                    if(depth>spec.travel||offset.addScaledVector(inward,-depth).length()>spec.faceRadius)continue;
                    if(offset.copy(previous).sub(origin).dot(inward)>.001)continue;
                }
            }
            best={...target,spec,origin,contact:contact.clone(),distance,digit};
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
        callbacks.begin(kind);
    }
    function track(finger){
        const s=held,{kind,part,spec}=s;
        const span=finger.index.distanceTo(finger.thumb);
        center.copy(finger.index).add(finger.thumb).multiplyScalar(.5);
        if(spec.gesture==='grip'){
            if(span>.054){drop(false);return}
            if(kind==='photo'||kind==='carry'){
                part.position.copy(part.parent.worldToLocal(center.add(s.offset)));
            }else{
                const change=center.sub(s.contact);
                const travel=spec.axis?change.dot(s.axis):change.x;
                s.progress=clamp(travel/(spec.travel??.11));
                callbacks.progress(kind,s.progress);
            }
            return;
        }
        if(spec.gesture==='turn'){
            if(span<.018||span>.090||center.distanceTo(s.origin)>.078){drop(false);return}
            chord.copy(finger.index).sub(finger.thumb);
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
            if(depth<-.034||offset.addScaledVector(s.axis,-depth).length()>spec.faceRadius){drop(true);return}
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
        finger.closing=Boolean(finger.previous.index)&&oldSpan>.039&&finger.index.distanceTo(finger.thumb)<=.039;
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
        nearGrip(targets){
            let near=null,best=.10;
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
                if(held){if(held.source===source)track(finger);continue}
                const target=choose(targets,finger);
                if(target)begin(source,mode,target,finger);
            }
        }
    };
}
