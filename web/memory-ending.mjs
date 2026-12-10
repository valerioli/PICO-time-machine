import * as T from 'three';

const cuts=[
    {id:'shanghai',from:1.0,to:3.25,key:0xffac77},
    {id:'beijing',from:3.25,to:5.5,key:0xffe0a5},
    {id:'bled',from:5.5,to:7.85,key:0xdbeaaf},
    {id:'kamakura',from:7.85,to:10.35,key:0xffd1a8,lateral:-.04,elevation:.60,fov:27,tabletopTilt:.99}
];
const duration=16.1;
const ease=x=>T.MathUtils.smoothstep(x,0,1);

export function albumEnding(scene,shelf){
    const camera=new T.PerspectiveCamera(34,1,.03,50);
    const light=new T.PointLight(0xffcf97,0,3.0,1.9);
    scene.add(light);
    const panel=document.getElementById('memoryEnding');
    const caption=document.getElementById('albumEnding');
    const score=new Audio('/memory-ending-beijing.wav');
    score.id='memory-ending-score';score.hidden=true;document.body.append(score);
    score.preload='none';
    score.volume=.78;
    let began=0,spatial=false,animated=null;
    const targets=new Map(), poses=new Map(), aim=new T.Vector3();
    const bounds=new T.Box3();
    const display=new T.Vector3(0,1.80,.28);
    const lampOffset=new T.Vector3(-.26,.48,.45);
    function restore(){
        if(!animated)return;
        const original=poses.get(animated);
        animated.position.copy(original.position);
        animated.rotation.copy(original.rotation);
        animated.scale.copy(original.scale);
        animated=null;
    }
    function start(now,inSpace=false){
        spatial=inSpace;
        for(const shot of cuts){
            const item=shelf.get(shot.id);
            if(!item)continue;
            if(spatial){
                poses.set(item,{position:item.position.clone(),rotation:item.rotation.clone(),scale:item.scale.clone()});
            }else targets.set(shot.id,bounds.setFromObject(item).getCenter(new T.Vector3()));
        }
        light.distance=spatial?.84:3;
        began=now;
        panel.hidden=false;caption.hidden=false;
        score.currentTime=0;score.play().catch(()=>{});
    }
    function stop(){
        restore();
        light.intensity=0;
        score.pause();
        panel.hidden=true;caption.hidden=true;
        targets.clear();poses.clear();
    }
    function tabletop(shot,t){
        const item=shot?shelf.get(shot.id):null;
        if(item!==animated)restore();
        if(!item){light.intensity=0;return}
        const original=poses.get(item);
        if(!original)return;
        animated=item;
        const q=(t-shot.from)/(shot.to-shot.from);
        const amount=ease(q/.24)*(1-ease((q-.75)/.25));
        item.position.copy(original.position).lerp(display,amount);
        item.position.y+=.24*Math.sin(Math.PI*amount);
        item.rotation.copy(original.rotation);
        item.rotation.y+=((shot.tabletopYaw??0)+.19*Math.sin(q*Math.PI))*amount;
        item.rotation.x+=((shot.tabletopTilt??0)-.08)*amount;
        item.scale.copy(original.scale).multiplyScalar(1+.17*amount);
        light.position.copy(item.position).add(lampOffset);
        item.parent.localToWorld(light.position);
        light.color.setHex(shot.key);
        light.intensity=.38*amount;
    }
    function update(now,aspect){
        const t=Math.max(0,(now-began)/1000);
        const shot=cuts.find(entry=>t>=entry.from&&t<entry.to);
        const target=targets.get(shot?.id);
        let shade;
        if(spatial){
            tabletop(shot,t);
            shade=0;
        }else if(target){
            const q=(t-shot.from)/(shot.to-shot.from);
            aim.copy(target);
            camera.fov=shot.fov??31;
            camera.position.set(target.x+(shot.lateral??.27)-q*.26,target.y+(shot.elevation??.29)-q*.10,target.z+1.13-q*.10);
            light.position.set(target.x-.27,target.y+.48,target.z+.38);
            light.color.setHex(shot.key);light.intensity=4.38;
            shade=.10+.62*ease((Math.abs(q-.5)-.398)/.102);
        }else{
            aim.set(-.12,1.34,.4);
            camera.fov=44;
            camera.position.set(.14,1.99,4.02);
            light.intensity=0;
            shade=t<1?.85-.50*ease(t):.98*ease((t-10.25)/.70)-.98*ease((t-15.38)/.72);
        }
        if(!spatial){
            camera.aspect=aspect;camera.updateProjectionMatrix();
            camera.lookAt(aim);camera.updateMatrixWorld();
        }
        const title=ease((t-10.70)/1.20)*(1-ease((t-14.84)/.91));
        panel.style.setProperty('--coda-shade',shade.toFixed(3));
        panel.style.setProperty('--coda-title',title.toFixed(3));
        panel.dataset.part=t<1?'desk':shot?.id??'title';
        return t>=duration;
    }
    return {camera,start,stop,update,delay(ms){began+=ms}};
}
