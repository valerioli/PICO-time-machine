import {VenueAudio} from './festival-audio.mjs';

export function memoryAmbience(chapter) {
    const recordings={
        shanghai:['beijing-ticket-paper','lane-near','lane-far','lane-laugh','lane-tv','stand-cheer','cosy-e','cosy-f','cosy-i','cosy-j'],
        seoul:['stand-cheer','lane-far','shutter-click'],
        bled:['lake-shore','bicycle-bell'],
        beijing:['shutter-click','lane-far'],
        kamakura:['beijing-ticket-paper']
    };
    const audio=new VenueAudio(recordings[chapter.id]??[]);
    let loudness=0,speech=false,duckUntil=0,lastDial=-10,paused=false;
    audio.reset();
    audio.mix(0);
    const mix=()=>audio.mix(paused?0:loudness*.72*(speech?.53:1),duckUntil);
    if(chapter.id==='shanghai'){
        audio.loop('lane-near',[-2,.16,-2.8],.14,.97,4900);
        audio.loop('lane-far',[3.8,1.57,2.7],.15,.96,2700);
        audio.loop('lane-tv',[-3.8,1.58,-3.1],.085,1,2200);
        audio.loop('lane-laugh',[2.71,.66,-2.8],.09,1.03,5200);
        audio.roomNoise([0,3,-4],410,.036,.26);
    }else if(chapter.id==='seoul'){
        audio.loop('stand-cheer',[-3.3,0,2.5],.13,.95,3900);
        audio.loop('lane-far',[4.1,.2,.4],.073,1.02,2500);
        audio.roomNoise([-1.2,1.2,-4.7],670,.043,.23);
    }else if(chapter.id==='metro'){
        audio.roomNoise([-1.04,-.55,-3.3],194,.11,1.6);
        audio.roomNoise([0,-.65,2.8],350,.066,2.7);
    }else if(chapter.id==='bled'){
        audio.loop('lake-shore',[1.1,-.55,-3.2],.56,1,4700);
        audio.roomNoise([-2.45,1.8,1.7],1690,.038,.27);
        audio.roomNoise([3.6,1.03,2.7],930,.028,.19);
    }else if(chapter.id==='beijing'){
        audio.loop('lane-far',[2.3,-.27,-4.8],.085,.99,2600);
        audio.roomNoise([-1.1,.24,-4.5],1120,.049,.42);
    }else if(chapter.id==='kamakura'){
        audio.roomNoise([-3.5,2.6,.95],1554,.027,.33);
    }else if(chapter.id==='future'){
        audio.roomNoise([0,-1.8,-8.5],212,.071,.42);
        audio.roomNoise([-4.6,.91,-5.7],970,.042,.30);
    }else if(chapter.variant==='lighthouse'){
        audio.roomNoise([-.67,-.55,-5.9],725,.19,.24);
        audio.roomNoise([4.2,.52,-1.9],412,.082,.31);
        audio.roomNoise([-4,.11,1.2],1270,.056,.13);
    }
    return {
        level(value){loudness=value;mix()},
        dialogue(value){speech=value;mix()},
        listener:camera=>audio.listener(camera),
        openingCue(){
            const time=audio.ctx.currentTime-audio.zero+8.1;
            audio.sound(time,.81,[0,-3,-18],99,47,.55);
            audio.sound(time+.24,.62,[.3,-3,-17],160,64,.25);
        },
        actionSound(name,position,level){
            if(paused||audio.ctx.state==='closed')return;
            const t=audio.ctx.currentTime;
            if(name==='radio-detent'){if(t-lastDial<.14)return;lastDial=t}
            duckUntil=t+(name==='bicycle-bell'?.46:.30);mix();
            audio.effect(name,position,level);
        },
        pause(value){
            paused=value;duckUntil=0;mix();
            if(audio.ctx.state!=='closed')(value?audio.ctx.suspend():audio.ctx.resume()).catch(()=>{});
        },
        celebrate(){
            if(chapter.id!=='shanghai')return;
            const now=audio.ctx.currentTime-audio.zero;
            audio.sound(now+.04,.38,[-.6,4.8,-3.5],360,1450,.16,true,'bandpass',audio.master);
            audio.cheers(now+.62,7);
            audio.voice('cosy-e',now+2.8,[-2.9,.62,-1.71],.42,1.01,6900);
            audio.voice('cosy-f',now+4.65,[2.9,1.2,-2.6],.48,1.02,7200);
            audio.voice('cosy-i',now+7.5,[2.47,1.66,2.6],.44,.99,4200);
            audio.voice('cosy-j',now+9.8,[-3.10,1.1,1.6],.56,1.02,2700);
            audio.cheers(now+10.57,5);
        },
        close:()=>audio.close()
    };
}
