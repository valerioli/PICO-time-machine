import * as T from 'three';
import {VenueAudio} from './festival-audio.mjs';
const palette=[0xffb344,0xff506c,0x71daff,0xd595ff,0xffe36f,0x88ffd5];
export function midnight(parent,flash,wetGlow) {
  const audio=new VenueAudio(['tv',...'abcdefghijk'].map(s=>'cosy-'+s));
  const events=[];let t=-.28;
  for(let i=0;i<78;i++){
    const kind=[0,2,1,2,0,1,2][i%7],x=Math.sin(i*2.39+.25)*6.7,z=-4.5-(i%4)*.67;
    events.push({t,kind,x,z,y:7.45+(i%5)*.82,color:new T.Color(kind===1?0xffb14b:palette[i%6]),duration:kind===1?2.85:kind===0?1.98:1.32});
    t+=kind===2?.23:.43;
  }
  const primaries=events.slice();
  for(const [i,b] of primaries.entries())for(let j=1;j<=9;j++){
    const phase=i*2.399+j*1.91;
    events.push({...b,small:true,t:b.t+j*.072,x:Math.sin(phase)*13,y:7.2+3.6*(1+Math.sin(phase*2.7)),z:-6.2-j%4,kind:(i+j)%3,color:new T.Color(palette[(i+j)%6])});
  }
  events.sort((a,b)=>a.t-b.t);
  const vectors=[],origins=[],details=[],tints=[];
  for(const [i,b] of events.entries()){
    const count=b.small?32:b.kind===2?62:142,trail=b.small?4:b.kind===1?15:b.kind===0?8:5;
    for(let j=0;j<count;j++){
      const a=j*2.399963+i,vertical=1-2*(j+.5)/count,rad=Math.sqrt(1-vertical*vertical);
      for(let k=0;k<trail;k++){vectors.push(Math.cos(a)*rad,vertical,Math.sin(a)*rad);origins.push(b.x,b.y,b.z);details.push(b.t,b.kind,k/(trail-1),b.duration);tints.push(b.color.r,b.color.g,b.color.b)}
    }
  }
  const geo=new T.BufferGeometry();
  for(const [name,arr,n] of [['position',vectors,3],['origin',origins,3],['eventData',details,4],['tint',tints,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
  const mat=new T.ShaderMaterial({uniforms:{playhead:{value:-20}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 origin,tint; attribute vec4 eventData;uniform float playhead;varying vec3 hue;varying float alpha;
    void main(){float age=playhead-eventData.x;float kind=eventData.y;float tail=eventData.z;float life=eventData.w;
    float u=max(0.,age-tail*(kind==1.?.49:.21));float speed=kind==0.?2.45:kind==1.?2.04:1.08;
    vec3 pos=origin+position*(1.-exp(-u*2.1))*speed;
    pos.y-=u*u*(kind==1.?.53:.16);pos.x+=u*u*.076;
    if(kind==2.)pos.y+=sin(origin.x*22.)*.29;
    vec4 mv=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*mv;
    alpha=step(0.,age-tail*.17)*max(0.,1.-age/life)*(1.-tail*.76);
    gl_PointSize=clamp((kind==2.?51.:70.)/-mv.z,1.5,11.)*(1.-tail*.49);
    hue=mix(tint,vec3(1.),.54*exp(-u*5.))*(1.5+exp(-u*8.));}`,
    fragmentShader:`varying vec3 hue;varying float alpha;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(hue,alpha*pow(max(0.,1.-r),1.3));}`});
  const points=new T.Points(geo,mat);points.frustumCulled=false;parent.add(points);
  const side=new T.PointLight(0xffffdd,0,20,1.3);parent.add(side);
  let start=-Infinity;const mix=new T.Color(),left=new T.Color();
  return {prepare:()=>audio.start(),begin(){
    start=performance.now()/1000;audio.reset();
    audio.voice('cosy-tv',0,[-4,.8,-4.6],.52,.93,1700);
    audio.sound(.05,5.3,[-4,1,-5],1700,790,.09,true,'bandpass');
    for(const [n,id] of Array.from('abcdefghijk').entries()){const a=n*2.4;audio.voice('cosy-'+id,1.4+n*2.95,[Math.sin(a)*3,.7+n%2,Math.cos(a)*3],n%2?.65:.85,1,n%2?4800:7600)}
    for(const [i,b] of primaries.entries()){const at=Math.max(0,b.t)+.12+(i%4)*.078,pos=[b.x,b.y,b.z];audio.sound(at,.71,pos,94-i%4*6,31,.36);audio.sound(at,.8,pos,2700,140,.32,true);
      if(i%3===0)for(let k=0;k<6;k++)audio.sound(at+k*.064,.1,[b.x*.6,1,-2.3],5900,500,.28,true)}
  },update(camera){
    const age=performance.now()/1000-start;audio.listener(camera);
    if(!Number.isFinite(age)||age>events.at(-1).t+3){points.visible=false;flash.intensity=side.intensity=wetGlow.opacity=0;return}
    points.visible=true;mat.uniforms.playhead.value=age;mix.setRGB(0,0,0);left.setRGB(0,0,0);let total=0,other=0;
    for(const b of events){const u=age-b.t;if(u<0||u>b.duration)continue;const w=(b.small?.13:1)*(Math.exp(-u*3.2)+.13*(1-u/b.duration));if(b.x>=0){mix.r+=b.color.r*w;mix.g+=b.color.g*w;mix.b+=b.color.b*w;total+=w}else{left.r+=b.color.r*w;left.g+=b.color.g*w;left.b+=b.color.b*w;other+=w}}
    flash.position.set(1.8,1.45,-1.8);side.position.set(-2.6,1.6,-2.9);
    if(total>.001)flash.color.copy(mix).multiplyScalar(1/total);if(other>.001)side.color.copy(left).multiplyScalar(1/other);
    flash.intensity=total*14;side.intensity=other*14;wetGlow.color.copy(mix).add(left).multiplyScalar(1/Math.max(.01,total+other));wetGlow.opacity=Math.min(.86,(total+other)*.74);
  },dispose(){audio.close()}};
}



