const tracks=['shanghai-theme','beijing-theme','phuket-theme'];
export function sceneSound(onSpeech=()=>{}){
 const music=new Audio(),voice=new Audio();music.id='scene-score';voice.id='scene-dialogue';music.hidden=voice.hidden=true;document.body.append(music,voice);music.loop=true;music.preload='auto';
 let current=-1,vol=.2,speech=false,mix=1,override='';
 function level(){music.volume=vol*mix*(speech?.22:1)}
 function say(id){voice.pause();voice.src='/cosy-'+id+'.wav';voice.volume=.95;speech=true;onSpeech(true);level();voice.play().catch(()=>{speech=false;onSpeech(false);level()})}
 voice.onended=voice.onerror=()=>{speech=false;onSpeech(false);level()};
 return {start(i,originalAmbience=false,initialGain=1){current=i;mix=initialGain;speech=false;vol=i===0?.42:i===1?.29:.26;if(!tracks[i]||originalAmbience&&!override)return;
 const src=new URL(override||'/'+tracks[i]+'.mp3',location.href).href;
 if(music.src!==src)music.src=src;
 level();music.play().catch(()=>{});
 if(i!==0&&!originalAmbience)say(i===1?'beijing-seat':'phuket-cast')},
 say,duck(v){mix=v;level()},custom(url){override=url;if(current>=0&&current<=2){music.src=url;music.play().catch(()=>{})}},
 stop(){current=-1;music.pause();voice.pause();speech=false}};
}

