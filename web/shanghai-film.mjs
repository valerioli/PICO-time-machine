import * as T from 'three';
import {VenueAudio} from './festival-audio.mjs';

export function filmedMidnight(parent, flash, wetGlow) {
    const film=document.createElement('video');
    film.id='shanghai-sky-video';
    film.hidden=true;
    film.preload='auto';
    film.playsInline=true;
    film.src='/shanghai-fireworks-window.mp4';
    film.loop=true;
    document.body.append(film);
    const footage=new T.VideoTexture(film);
    footage.colorSpace=T.SRGBColorSpace;
    const surface=new T.MeshBasicMaterial({map:footage,toneMapped:false});
    const sky=new T.Mesh(new T.PlaneGeometry(30.6,17.21),surface);
    sky.name='Continuous real fireworks over the courtyard opening';
    sky.rotation.x=Math.PI/2;
    sky.position.set(0,6.12,.70);
    sky.visible=false;
    parent.add(sky);

    const audio=new VenueAudio(['tv','a','b','c','d','e','f','g','h','i','j','k'].map(name=>'cosy-'+name));
    const neighbours=[
        ['tv',0,[-4,.8,-4.6],.53,.96,2400],
        ['a',3,[-2.4,.9,-2.5],.61,.98,6200],
        ['b',8.6,[3.1,1.2,.8],.58,1,6600],
        ['h',14.2,[-3.6,.6,1.6],.56,.98,4400],
        ['c',21.1,[-2.8,.82,3.5],.53,.98,4550],
        ['d',24.5,[3.9,1.34,2.1],.51,1,3300],
        ['e',31.7,[2.3,.66,-2.35],.45,1,6300],
        ['f',38.5,[-3.1,1.24,.4],.55,1,4100],
        ['i',45.1,[3.3,.78,2.3],.55,.99,3800],
        ['g',51.2,[1.26,1.45,-3.5],.62,.97,5600],
        ['j',57.6,[-3.34,.9,-1.7],.51,1.01,5300],
        ['k',60.3,[2.9,.7,-.5],.60,.96,5300]
    ];
    const sample=document.createElement('canvas');sample.width=24;sample.height=12;
    const pixels=sample.getContext('2d',{willReadFrequently:true});
    let started=false,lastSample=-1,intensity=0,elapsed=0;
    return {
        prepare(){audio.start()},
        begin(){
            started=true;
            elapsed=0;lastSample=-1;film.currentTime=0;
            film.volume=.40;
            film.play().catch(()=>{
                film.muted=true;
                return film.play();
            }).catch(()=>{started=false});
            audio.reset();
            for(const [voice,...settings] of neighbours)audio.voice('cosy-'+voice,...settings);
            for(const at of [15,32,49,59])audio.cheers(at,3);
        },
        dialogue(speaking){film.volume=speaking?.22:.40;audio.mix(speaking?.40:.76)},
        silence(){film.volume=0;audio.mix(0)},
        get time(){return elapsed},
        update(camera){
            audio.listener(camera);
            const playing=started&&!film.paused&&film.readyState>=2;
            if(playing)sky.visible=true;
            if(playing&&Math.abs(film.currentTime-lastSample)>.11){
                const now=film.currentTime;
                const advance=now>=lastSample?now-lastSample:film.duration-lastSample+now;
                if(lastSample>=0)elapsed+=Math.min(.75,advance);
                lastSample=now;
                pixels.drawImage(film,0,0,24,12);
                const frame=pixels.getImageData(0,0,24,12).data;
                let r=0,g=0,b=0;
                for(let i=0;i<frame.length;i+=4){r+=frame[i];g+=frame[i+1];b+=frame[i+2]}
                const luma=(r*.2126+g*.7152+b*.0722)/(24*12*255);
                intensity=Math.min(3.6,23*Math.max(0,luma-.018));
                flash.color.setRGB(.96,Math.max(.38,g/Math.max(1,r)),Math.max(.20,b/Math.max(1,r)));
                wetGlow.color.copy(flash.color);
            }
            flash.intensity+=(Number(playing)*intensity-flash.intensity)*.18;
            wetGlow.opacity=Math.min(.62,flash.intensity*.14);
        },
        dispose(){
            audio.close();
            film.pause();
            film.removeAttribute('src');film.load();film.remove();
            sky.removeFromParent();
            sky.geometry.dispose();
            footage.dispose();surface.dispose();
        }
    };
}
