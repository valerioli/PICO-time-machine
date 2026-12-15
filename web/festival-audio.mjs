const outputs=new Map();
let quiet=false,stopped=false;
export function audioOutput(ctx){
  if(outputs.has(ctx))return outputs.get(ctx);
  for(const context of outputs.keys())if(context.state==='closed')outputs.delete(context);
  const gain=ctx.createGain();gain.gain.value=quiet||stopped?0:1;gain.connect(ctx.destination);outputs.set(ctx,gain);return gain;
}
export function comfortAudio(mute,pause){
  quiet=mute;stopped=pause;
  for(const [ctx,gain] of outputs){
    if(ctx.state==='closed'){outputs.delete(ctx);continue}
    gain.gain.setTargetAtTime(mute||pause?0:1,ctx.currentTime,.012);
    if(pause)ctx.suspend().catch(()=>{});else if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
}
﻿const clips = new Map();
export function orientListener(context,camera) {
  if(!context)return;
  const listener=context.listener, e=camera.matrixWorld.elements;
  if(!listener.forwardX)return;
  for(const [param,value] of [
    [listener.positionX,e[12]],[listener.positionY,e[13]],[listener.positionZ,e[14]],
    [listener.forwardX,-e[8]],[listener.forwardY,-e[9]],[listener.forwardZ,-e[10]],
    [listener.upX,e[4]],[listener.upY,e[5]],[listener.upZ,e[6]]
  ])param.value=value;
}
function clipBytes(name) {
  if (!clips.has(name)) clips.set(name, fetch('/'+name+'.wav').then(r => {
    if (!r.ok) throw Error('Missing sound '+name);
    return r.arrayBuffer();
  }).catch(e => {clips.delete(name); throw e;}));
  return clips.get(name);
}
const propFoley={
  zipper:[[0,.032,3200,920,.32,true],[.035,.032,3500,970,.32,true],[.07,.032,3400,810,.34,true],[.105,.050,2800,660,.35,true]],
  'lantern-click':[[0,.024,1050,440,.48],[.052,.030,700,215,.30]],
  'map-rustle':[[0,.12,2350,590,.42,true],[.065,.087,2980,410,.24,true]],
  'flask-twist':[[0,.052,945,400,.34,true],[.045,.045,1270,680,.25,true],[.089,.056,905,245,.42]],
  'pump-hiss':[[0,.022,525,196,.39],[.024,.27,3700,610,.61,true]],
  'shift-radio':[[0,.037,970,420,.37],[.034,.22,2820,1380,.52,true],[.233,.042,690,310,.27]],
  'shift-roster':[[0,.16,2450,540,.38,true],[.128,.044,720,265,.33]],
  'shift-tea':[[0,.09,1380,720,.62],[.038,.21,2660,455,.36,true]],
  'shift-warmer':[[0,.10,1920,580,.58,true],[.088,.082,1010,355,.64]],
  'picnic-bento':[[0,.038,780,360,.54],[.050,.060,459,222,.34]],
  'picnic-flask':[[0,.043,1710,970,.48],[.049,.065,1120,660,.42],[.102,.14,1510,355,.27,true]],
  'picnic-origami':[[0,.065,3250,690,.30,true],[.091,.078,2860,801,.33,true]],
  'picnic-album':[[0,.073,1520,420,.48,true],[.062,.135,1740,338,.35,true]],
  'tokyo-relay':[[0,.034,610,280,.61],[.036,.052,1330,740,.44],[.094,.25,205,112,.40],[.26,.095,1760,580,.22,true]],
  'tokyo-kettle':[[0,.049,1030,465,.47],[.048,.067,1870,590,.28,true],[.116,.32,2860,850,.32,true]],
  'tokyo-lens':[[0,.13,2300,560,.29,true],[.102,.124,941,589,.26],[.237,.086,1307,1022,.20]]
};
export class VenueAudio {
  constructor(names) {
    this.names=names; this.generation=0; this.buffers=new Map();this.sources=new Set();
    for (const name of names) clipBytes(name).catch(console.warn);
  }
  start() {
    if (!this.ctx) {
      this.ctx=new AudioContext();
      const a=this.ctx;
      this.master=a.createDynamicsCompressor();
      this.master.threshold.value=-13; this.master.ratio.value=5; this.master.connect(audioOutput(a));
      this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      for(const name of this.names) clipBytes(name).then(bytes=>a.decodeAudioData(bytes.slice(0))).then(b=>this.buffers.set(name,b)).catch(console.warn);
    }
    this.ctx.resume().catch(()=>{});
  }
  reset() {
    this.start(); this.generation++;this.stopSources();
    this.bus?.disconnect(); this.bus=this.ctx.createGain(); this.bus.gain.value=.76; this.bus.connect(this.master);
    this.zero=this.ctx.currentTime+.04; return this.zero;
  }
  listener(camera) {orientListener(this.ctx,camera)}
  playSource(source,when,offset=0){
    this.sources.add(source);
    source.addEventListener('ended',()=>this.sources.delete(source),{once:true});
    source.start(when,offset);
  }
  stopSources(){
    for(const source of this.sources)source.stop();
    this.sources.clear();
  }
  place(x,y,z,bus=this.bus) {
    const p=this.ctx.createPanner(); p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=3;p.rolloffFactor=.48;
    p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;p.connect(bus);return p;
  }
  sound(at,length,pos,hz,endHz,volume,noisy=false,filter='lowpass',bus=this.bus){
    const a=this.ctx,when=Math.max(a.currentTime,this.zero+at),p=this.place(...pos,bus),g=a.createGain(),f=a.createBiquadFilter();
    const s=noisy?a.createBufferSource():a.createOscillator();
    if(noisy){s.buffer=this.noise;s.loop=true;f.type=filter;f.frequency.setValueAtTime(hz,when);f.frequency.exponentialRampToValueAtTime(endHz,when+length)}
    else{s.frequency.setValueAtTime(hz,when);s.frequency.exponentialRampToValueAtTime(endHz,when+length);f.frequency.value=6000}
    g.gain.setValueAtTime(.0001,when);g.gain.exponentialRampToValueAtTime(volume,when+.009);g.gain.exponentialRampToValueAtTime(.0001,when+length);
    s.connect(f).connect(g).connect(p);this.playSource(s,when);s.stop(when+length+.03);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();p.disconnect()};
  }
  async voice(name,at,pos,volume,rate=1,cutoff=7500,bus=this.bus){
    const a=this.ctx,version=this.generation;let b=this.buffers.get(name);
    if(!b){try{b=await a.decodeAudioData((await clipBytes(name)).slice(0));this.buffers.set(name,b)}catch{return}}
    if(version!==this.generation||a.state==='closed')return;
    const s=a.createBufferSource(),g=a.createGain(),f=a.createBiquadFilter(),p=this.place(...pos,bus);
    s.buffer=b;s.playbackRate.value=rate;g.gain.value=volume;f.type='lowpass';f.frequency.value=cutoff;
    s.connect(f).connect(g).connect(p);this.playSource(s,Math.max(a.currentTime,this.zero+at));s.onended=()=>{s.disconnect();g.disconnect();f.disconnect();p.disconnect()};
  }
  async loop(name,pos,volume,rate=1,cutoff=4200){
    const a=this.ctx,version=this.generation;
    let buffer=this.buffers.get(name);
    if(!buffer){
      try{buffer=await a.decodeAudioData((await clipBytes(name)).slice(0));this.buffers.set(name,buffer)}catch{return}
    }
    if(version!==this.generation||a.state==='closed')return;
    const player=a.createBufferSource(),tone=a.createBiquadFilter(),gain=a.createGain();
    player.buffer=buffer;player.loop=true;player.playbackRate.value=rate;
    tone.type='lowpass';tone.frequency.value=cutoff;
    gain.gain.setValueAtTime(0,a.currentTime);
    gain.gain.linearRampToValueAtTime(volume,a.currentTime+1.2);
    player.connect(tone).connect(gain).connect(this.place(...pos));
    this.playSource(player,a.currentTime,buffer.duration*.12);
  }
  roomNoise(pos,hz,volume,pulse){
    const a=this.ctx,source=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();
    source.buffer=this.noise;source.loop=true;
    filter.type='lowpass';filter.frequency.value=hz;
    gain.gain.value=volume;
    source.connect(filter).connect(gain).connect(this.place(...pos));
    if(pulse){
      const rhythm=a.createOscillator(),depth=a.createGain();
      rhythm.frequency.value=pulse;depth.gain.value=volume*.39;
      rhythm.connect(depth).connect(gain.gain);this.playSource(rhythm,a.currentTime);
    }
    this.playSource(source,a.currentTime,a.sampleRate%7*.12);
  }
  mix(level,duckUntil=0){
    if(!this.bus)return;
    const gain=this.bus.gain,t=this.ctx.currentTime;
    gain.cancelScheduledValues(t);
    if(duckUntil>t){
      gain.setTargetAtTime(level*.45,t,.025);gain.setTargetAtTime(level,duckUntil,.13);
    }else gain.setTargetAtTime(level,t,.10);
  }
  effect(name,pos,volume){
    const a=this.ctx,at=a.currentTime-this.zero;
    if(this.buffers.has(name)){this.voice(name,at,pos,volume,1,8500,this.master);return}
    if(propFoley[name]){
      for(const [offset,length,hz,end,gain,noisy] of propFoley[name]){
        this.sound(at+offset,length,pos,hz,end,volume*gain,Boolean(noisy),'lowpass',this.master);
      }
      return;
    }
    // An immediate physical transient also covers a clip still downloading.
    const bell=name==='bicycle-bell',paper=name==='beijing-ticket-paper',click=name==='shutter-click';
    const length=bell?.18:paper?.14:click?.046:.032;
    this.sound(at,length,pos,bell?1540:paper?2650:click?1900:660,bell?1120:paper?610:185,
      volume*(bell?.27:paper?.4:.34),paper||click,'lowpass',this.master);
  }
  cheers(at,count=5){
    for(let j=0;j<count;j++){const x=Math.sin(j*2.4)*6,z=Math.cos(j*2.4)*6;
      this.voice('stand-cheer',at+j*.16,[x,1,z],.21,.84+(j%4)*.12);
      for(let k=0;k<7;k++)this.sound(at+j*.17+k*.19,.09,[x,1,z],2100,560,.18,true,'bandpass')}
  }
  close(){this.generation++;this.stopSources();this.bus?.disconnect();this.ctx?.close().catch(()=>{})}
}

