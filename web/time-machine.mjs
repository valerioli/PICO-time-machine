import * as T from 'three';
import {expose,emptyRoll} from './negative.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildDesk} from '/desk-scene.mjs';
import {chapters,chapterMusic,dialogueFile,futureMemory} from '/chapters.mjs';
import {openPanorama} from '/panorama.mjs';
import {buildDepthStudy,buildMemorySet} from '/memory-sets.mjs';
import {createShanghai} from '/shanghai.mjs';
import {almanac} from '/shanghai-almanac.mjs';
import {filmedMidnight} from '/shanghai-film.mjs';
import {sceneSound} from '/scene-sound.mjs';
import {memoryAmbience} from '/memory-ambience.mjs';
import {orientListener,audioOutput,comfortAudio} from '/festival-audio.mjs';
import {albumEnding} from '/memory-ending.mjs';
import {optionalProps} from '/memory-optional.mjs';
import {desktopRift} from '/memory-rift.mjs';
import {memorySpatial,objectPrompt} from '/memory-spatial.mjs';

const el=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const catalogUrl=query.get('music')==='reference'?'/memory-catalog.json?music=reference':'/memory-catalog.json';
const {available,future,scores={}}=await fetch(catalogUrl).then(response=>{
    if(!response.ok)throw Error('The memory catalog is unavailable');
    return response.json();
});
const album=chapters.filter(chapter=>available.includes(chapter.id));
const studyYear=query.get('depth-scene'),studyMode=query.get('depth-ab');
const studyEntry=['mesh','splat'].includes(studyMode)?studyYear==='2008'?album.find(c=>c.id==='beijing'):studyYear==='2048'&&future?futureMemory:null:null;
let depthStudy=null,leanX=0,leanY=0;
const body=document.body;
const rift=desktopRift(el('aperture'),el('riftLight'));
const cursor=new T.Vector2(), deskPointer=new T.Vector2(), ray=new T.Raycaster();
const loader=new GLTFLoader();
const models=new Map();
const shelf=new Map();
const inventory=new Set();
let pendingPad=null;

const desk=new T.Scene(), world=new T.Scene();
const deskCamera=new T.PerspectiveCamera(48,1,.035,100);
const camera=new T.PerspectiveCamera(62,1,.035,115);
const deskRenderer=renderer(el('deskView'),desk,.91);
const worldRenderer=renderer(el('aperture'),world,.99);
const room=await buildDesk(desk,deskCamera);
import {deskEcho} from './desk-echo.mjs';
const memoryEcho=deskEcho(room);
const coda=albumEnding(desk,shelf);
deskRenderer.shadowMap.autoUpdate=false;
deskRenderer.shadowMap.needsUpdate=true;
const promptObject=objectPrompt(world);
let hoveredGrip=null;
const root=new T.Group();
world.add(root);
world.background=new T.Color(0x071019);
const rim=new T.DirectionalLight(0xffe6c8,1.7);
rim.position.set(-2,3.6,1.2);
rim.target.position.set(.1,-.61,-1.53);
rim.shadow.mapSize.set(1024,1024);
rim.shadow.camera.left=-2.7;rim.shadow.camera.right=2.7;
rim.shadow.camera.top=2.3;rim.shadow.camera.bottom=-2.45;
rim.shadow.camera.near=.3;rim.shadow.camera.far=10;
rim.shadow.bias=-.00016;rim.shadow.normalBias=.023;
world.add(rim,rim.target);
const fill=new T.HemisphereLight(0xc8daec,0x684d39,1.25);
world.add(fill);
const glassGlow=new T.PointLight(0x76cddd,1.25,5,2);
glassGlow.position.set(1.8,.9,-2);
world.add(glassGlow);

function renderer(host,scene,exposure){
    const r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:true,stencil:true});
    r.setClearColor(0x10151e,0);
    r.setPixelRatio(Math.min(devicePixelRatio,1.65));
    r.toneMapping=T.ACESFilmicToneMapping;
    r.toneMappingExposure=exposure;
    r.shadowMap.enabled=true;
    r.shadowMap.type=T.PCFShadowMap;
    host.append(r.domElement);
    const studio=new RoomEnvironment(), pmrem=new T.PMREMGenerator(r);
    scene.environment=pmrem.fromScene(studio,.05).texture;
    studio.dispose();pmrem.dispose();
    return r;
}
function resize(){
    for(const c of [deskCamera,camera]){
        c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();
    }
    deskRenderer.setSize(innerWidth,innerHeight);
    if(!worldRenderer.xr.isPresenting)worldRenderer.setSize(innerWidth,innerHeight);
}
window.addEventListener('resize',resize);resize();

let firstPhoto=true;
let mode='desk',phaseAt=0,revision=0,chapter=null,chosen=null,glassReady=false;
let panorama=null,yard=null,set=null,scenery=null,calendarPage=null,reward=null,ambience=null,frames=[];
let intent=null,yaw=0,pitch=0,dragged=null,opening=0,hot=0,paperSoundAt=0;
let actionProgress=0,triggeredAt=0,voiceAt=0,cocked=false,finished=false;
let paused=false,muted=false,subtitles=true,pauseAt=0,confirmReset=false;
const pausedMedia=new Set(),priorMute=new WeakMap();
let arrived=false,finishPending=false,returnAfterLine=false,fireworksPending=false,lineDeadline=0,lastSpeechTime=-1;
let speaking=false,lineVersion=0,closingQueued=false,futureUnlocked=false;
let finalePhase='',finaleHeadset=null;
let music=sceneSound(),audioContext,speaker;
const talk=new Audio();
talk.id='memory-dialogue';talk.hidden=true;talk.preload='auto';document.body.append(talk);
// The existing dialogue element owns at most one arrival file and hands its buffer to playback.
let anticipatedPhoto=null,voiceTimer=0;
let afterLandingFrame=null;
function releaseDialogue(){
    if(talk.hasAttribute('src')){talk.removeAttribute('src');talk.load()}
}
function anticipatePhoto(entry){
    if(entry===anticipatedPhoto)return;
    clearTimeout(voiceTimer);voiceTimer=0;
    if(anticipatedPhoto)releaseDialogue();
    anticipatedPhoto=entry;
    if(entry?.arrival){
        voiceTimer=setTimeout(()=>{
            if(mode==='desk'&&anticipatedPhoto===entry&&!document.hidden){
                talk.src='/'+dialogueFile(entry,'arrival');
            }
        },180);
    }
}
function consumeArrival(entry){
    clearTimeout(voiceTimer);voiceTimer=0;anticipatedPhoto=null;
    if(!entry.arrival){releaseDialogue();return}
    const src='/'+dialogueFile(entry,'arrival');
    if(talk.getAttribute('src')!==src||talk.error)talk.src=src;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='desk')anticipatePhoto(null)});
document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&mode!=='desk'&&!paused)pauseScene(true);
});
const chamberScore=new Audio();
chamberScore.id='memory-score';chamberScore.hidden=true;chamberScore.loop=true;chamberScore.preload='auto';
document.body.append(chamberScore);
let chamberGain;
function prepareScore(entry){
    const source=scores[entry.id];
    if(!source)return;
    if(!chamberGain){
        chamberGain=audioContext.createGain();
        audioContext.createMediaElementSource(chamberScore).connect(chamberGain).connect(audioOutput(audioContext));
    }
    const time=audioContext.currentTime;
    chamberGain.gain.cancelScheduledValues(time);
    chamberGain.gain.setValueAtTime(0,time);
    chamberScore.src=source;
}
function mixScore(speech){
    if(!chapter||!chamberScore.hasAttribute('src'))return;
    const time=audioContext.currentTime,gain=chamberGain.gain,level=chapterMusic[chapter.id].level;
    if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(time);
    else gain.cancelScheduledValues(time);
    gain.setTargetAtTime(level*(speech?.24:1),time,speech?.055:.32);
}
const paperSound=new Audio('/beijing-ticket-paper.wav');
paperSound.preload='auto';paperSound.volume=.24;
let captions=[],captionStarted=0,captionDuration=1,captionText='';
function captionPhrases(line){
    const phrases=[];let text='';
    for(const clause of line.match(/[^，。！？、；：…]+[，。！？、；：…]*/gu)??[line]){
        if(text&&text.length+clause.length>18){phrases.push(text);text=''}
        text+=clause;
        if(/[。！？]$/u.test(clause)){phrases.push(text);text=''}
    }
    if(text)phrases.push(text);
    return phrases.map((text,i)=>({text,weight:text.length+(/[。！？]$/u.test(text)?2:1)}));
}
function setCaption(text){
    if(text===captionText)return;
    captionText=text;el('caption').textContent=text;
}
function updateCaption(now){
    if(!speaking||!captions.length)return;
    const elapsed=talk.error?Math.max(0,(now-captionStarted)/1000):!talk.paused?talk.currentTime:Math.max(0,(now-captionStarted)/1000);
    const duration=Number.isFinite(talk.duration)&&talk.duration>0&&!talk.error?talk.duration:captionDuration;
    const at=Math.min(.999999,elapsed/duration);
    const segment=captions.find(part=>at<part.end)??captions[captions.length-1];
    setCaption(segment.text);
}
function finishLine(token){
    if(token!==lineVersion||mode!=='memory')return;
    if(!speaking)return;
    speaking=false;lineDeadline=0;talk.pause();
    captions=[];setCaption('');
    panorama?.setGain?.(1);
    ambience?.dialogue(false);
    if(chapter?.id==='shanghai')shanghaiMix();
    else mixScore(false);
    if(fireworksPending){fireworksPending=false;startFireworks()}
    if(finishPending){finishPending=false;say('finish')}
    else if(returnAfterLine){returnAfterLine=false;returnToDesk()}
}
function startArrival(){
    if(arrived||mode!=='memory')return;
    arrived=true;voiceAt=0;
    if(chapter.arrival)say('arrival');
}
function emotionalFinish(){
    startArrival();
    if(speaking)finishPending=true;
    else say('finish');
}
function startFireworks(){
    yard.tear();shanghaiMix();triggeredAt=performance.now();ambience?.celebrate();
    writeNote('抬头看，四面屋檐上都有烟花');
}
const dockScreen={x:innerWidth*.5,y:innerHeight*.42,r:innerHeight*.15};
const riftScreen={x:dockScreen.x,y:dockScreen.y};
const projected=new T.Vector3();

function mediaMuted(media){
    if(muted){
        if(!priorMute.has(media))priorMute.set(media,media.muted);
        media.muted=true;
    }else if(priorMute.has(media)){media.muted=priorMute.get(media);priorMute.delete(media)}
}
function soundMedia(){return new Set([...document.querySelectorAll('audio,video'),paperSound,...(yard?.media?.()??[])])}
document.addEventListener('play',event=>{
    const media=event.target;if(!(media instanceof HTMLMediaElement))return;
    mediaMuted(media);
    if(paused){pausedMedia.add(media);media.pause()}
},true);
function menuState(){
    return {paused,muted,subtitles,confirmReset,canReturn:mode!=='desk',canRepeat:['memory','ending'].includes(mode)};
}
function refreshMenu(){
    el('comfortMenu').hidden=!paused;el('comfortOpen').setAttribute('aria-expanded',String(paused));
    for(const button of el('comfortMenu').querySelectorAll('button')){
        const action=button.dataset.comfort;
        button.hidden=(action==='desk'&&mode==='desk')||(action==='again'&&!menuState().canRepeat);
        if(action==='reset')button.textContent=confirmReset?'确认清空':'清空书桌';
        if(action==='mute'||action==='subtitles'){
            const enabled=action==='mute'?muted:subtitles;
            button.textContent=(action==='mute'?'静音':'字幕')+(enabled?' · 开':' · 关');
            button.setAttribute('aria-pressed',String(enabled));
        }
    }
}
function pauseScene(on,resumeMedia=true){
    if(paused===on)return;
    if(on)stopShelfSound();
    const now=performance.now();paused=on;confirmReset=false;
    for(const id of ['deskUi','sceneUi','memoryEnding','finaleMenu'])el(id).inert=on;
    if(on){
        pauseAt=now;body.dataset.paused='true';spatial.cancel?.();
        if(intent)release({pointerId:intent.id,clientX:-1,clientY:-1},true);
        for(const media of soundMedia())if(!media.paused&&!media.ended){pausedMedia.add(media);media.pause()}
        anticipatePhoto(null);room.photograph.preview(null,0);body.classList.remove('over-dock');
    }else{
        delete body.dataset.paused;const gap=now-pauseAt;
        phaseAt+=gap;captionStarted+=gap;if(lineDeadline)lineDeadline+=gap;if(voiceAt)voiceAt+=gap;
        if(triggeredAt)triggeredAt+=gap;if(paperSoundAt)paperSoundAt+=gap;if(mode==='ending')coda.delay(gap);
        previousFrame=now;
        if(resumeMedia)for(const media of pausedMedia)if(media.getAttribute('src')&&!media.ended)media.play().catch(()=>{});
        pausedMedia.clear();
    }
    comfortAudio(muted,on);refreshMenu();
    if(!spatial.active)(on?el('comfortMenu').querySelector('button'):finalePhase==='menu'?el('playAgain'):el('comfortOpen')).focus({preventScroll:true});
}
function comfortAction(action){
    if(action==='pause'){pauseScene(true);return}
    if(!paused)return;
    if(action==='reset'){
        if(confirmReset){spatial.cancel?.();location.reload();return}
        confirmReset=true;refreshMenu();return;
    }
    confirmReset=false;
    if(action==='resume')pauseScene(false);
    if(action==='mute'){muted=!muted;for(const media of soundMedia())mediaMuted(media);comfortAudio(muted,true)}
    if(action==='subtitles'){subtitles=!subtitles;body.dataset.subtitles=subtitles?'on':'off'}
    if(action==='recenter'){yaw=pitch=0;deskPointer.set(0,0);spatial.recenter?.()}
    if(action==='desk'){
        pauseScene(false,false);
        if(mode==='ending')finishEnding();else if(mode==='memory')returnToDesk();else abortOpening('');
    }
    if(action==='again'&&menuState().canRepeat){
        const old=chapter,isEnding=mode==='ending';pauseScene(false,false);
        if(isEnding){finishEnding();showEnding()}else{abortOpening('');openChapter(old)}
    }
    refreshMenu();
}
el('comfortOpen').addEventListener('click',()=>comfortAction('pause'));
el('comfortMenu').addEventListener('click',e=>{const action=e.target.closest('button')?.dataset.comfort;if(action)comfortAction(action)});
function setMode(next){
    stopShelfSound();
    hoveredGrip=null;promptObject(null,false,false,false,0);
    mode=next;delete body.dataset.grip;delete body.dataset.carryReady;body.dataset.mode=next;phaseAt=performance.now();
    if(next==='desk'){
        anticipatePhoto(null);releaseDialogue();
        if(pendingPad){
            room.lightPad(pendingPad);
            if(shelf.has(pendingPad)&&!closingQueued&&!finalePhase&&!speaking)memoryEcho.play(pendingPad,performance.now(),reducedMotion.matches);
            pendingPad=null
        }
        if(finalePhase==='arrival'){
            setFinalePhase('menu');
            playShelfSound('beijing',room.group.localToWorld(room.center.clone()),true);
        }
    }
    if(next!=='opening')room.photograph.clear();
    el('visitFuture').hidden=next!=='desk'||!futureUnlocked||!future||Boolean(finalePhase);
}
function setFinalePhase(next){
    finalePhase=next;
    if(next)body.dataset.finale=next;else delete body.dataset.finale;
    el('finaleMenu').hidden=next!=='menu';
    if(next==='menu'&&!spatial.active)el('playAgain').focus({preventScroll:true});
}
function finaleChoice(choice){
    if(paused||mode!=='desk'||finalePhase!=='menu')return;
    if(choice==='finish'){
        setFinalePhase('done');
        if(window.MemoryDevice?.exitGame){window.MemoryDevice.exitGame();return;}
        el('comfortOpen').focus({preventScroll:true});
        return;
    }
    if(choice!=='replay')return;
    spatial.cancel?.();
    if(finaleHeadset){finaleHeadset.part.removeFromParent();finaleHeadset.dispose();finaleHeadset=null;}
    for(const item of shelf.values())item.removeFromParent();
    memoryEcho.clear();shelf.clear();inventory.clear();emptyRoll();
    room.lightPad();room.photograph.clear();
    closingQueued=futureUnlocked=false;pendingPad=null;chapter=null;
    toastAnimation?.cancel();toast.hidden=true;toast.textContent='';
    el('replayEnding').hidden=true;
    setFinalePhase('');setMode('desk');
    firstPhoto=true;photoCue.hidden=false;delete body.dataset.photoCue;
    mark(null);deskRenderer.shadowMap.needsUpdate=true;
    if(!spatial.active)el('names').querySelector('button')?.focus({preventScroll:true});
}
el('playAgain').addEventListener('click',()=>finaleChoice('replay'));
el('finishExperience').addEventListener('click',()=>finaleChoice('finish'));
const textAnimations=new WeakMap();
const toast=el('keepsakeToast');
let toastAnimation;
function floatText(id,text){
    const element=el(id);
    if(element.textContent===text)return;
    textAnimations.get(element)?.cancel();
    if(!text){
        const fade=element.animate([{opacity:1},{opacity:0,filter:'blur(8px)'}],{duration:260,fill:'forwards'});
        textAnimations.set(element,fade);
        fade.onfinish=()=>{if(textAnimations.get(element)===fade){element.textContent='';fade.cancel()}};
        return;
    }
    element.textContent=text;
    textAnimations.set(element,element.animate([
        {opacity:0,filter:'blur(8px)',translate:'0 5px'},
        {opacity:1,filter:'blur(0)',translate:'0 0'}
    ],{duration:460,easing:'ease-out'}));
}
function writeNote(text){floatText('insideNote',text)}
function announceKeepsake(name){
    toastAnimation?.cancel();
    toast.textContent='已带回 · '+name;
    toast.hidden=false;
    toastAnimation=toast.animate([
        {opacity:0,scale:.91,filter:'blur(12px)',offset:0},
        {opacity:1,scale:1,filter:'blur(0)',offset:.19},
        {opacity:1,scale:1,filter:'blur(0)',offset:.71},
        {opacity:0,scale:1.04,filter:'blur(10px)',offset:1}
    ],{duration:3350,fill:'both',easing:'ease-in-out'});
    const current=toastAnimation;
    current.onfinish=()=>{if(toastAnimation===current){toast.hidden=true;toast.textContent='';current.cancel()}};
}
const albumComplete=()=>album.length>=4&&album.every(entry=>inventory.has(entry.id));
async function showEnding(){
    if(mode!=='desk'||finalePhase||!albumComplete())return;
    await Promise.all(album.map(showShelf));
    if(mode!=='desk'||shelf.size!==album.length)return;
    setMode('ending');coda.start(phaseAt,spatial.active);
}
function finishEnding(playedThrough=false){
    if(mode!=='ending')return;
    if(playedThrough&&albumComplete())futureUnlocked=true;
    coda.stop();setMode('desk');
}
el('replayEnding').addEventListener('click',showEnding);
el('leaveEnding').addEventListener('click',()=>finishEnding());
function openFuture(){
    if(future&&((futureUnlocked&&albumComplete())||studyEntry===futureMemory))openChapter(futureMemory);
}
el('visitFuture').addEventListener('click',openFuture);
function soundCue(pitch=300,seconds=.09){
    audioContext??=new AudioContext();
    audioContext.resume().catch(()=>{});
    const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
    const time=audioContext.currentTime;
    oscillator.type='triangle';
    oscillator.frequency.setValueAtTime(pitch,time);
    oscillator.frequency.exponentialRampToValueAtTime(pitch*.57,time+seconds);
    gain.gain.setValueAtTime(.039,time);
    gain.gain.exponentialRampToValueAtTime(.001,time+seconds);
    oscillator.connect(gain).connect(audioOutput(audioContext));
    oscillator.start(time);oscillator.stop(time+seconds+.03);
}
function say(stage){
    if(mode!=='memory'||!chapter)return;
    if(!speaker&&audioContext){
        speaker=audioContext.createPanner();
        speaker.panningModel='HRTF';speaker.refDistance=.8;speaker.rolloffFactor=.35;
        audioContext.createMediaElementSource(talk).connect(speaker).connect(audioOutput(audioContext));
    }
    if(speaker){
        speaker.positionX.value=-.53;
        speaker.positionY.value=chapter.id==='shanghai'?-.36:-.14;
        speaker.positionZ.value=-.58;
    }
    const token=++lineVersion;
    talk.pause();
    const src='/'+dialogueFile(chapter,stage);
    if(talk.getAttribute('src')!==src||talk.error)talk.src=src;
    else if(talk.ended)talk.currentTime=0;
    talk.onended=()=>finishLine(token);
    lastSpeechTime=-1;
    const fallbackMs=Math.max(3200,chapter[stage].length*270);
    lineDeadline=performance.now()+fallbackMs+4500;
    const fallback=()=>{if(token===lineVersion)lineDeadline=performance.now()+fallbackMs};
    talk.onerror=fallback;
    talk.volume=.87;
    speaking=true;
    captionStarted=performance.now();captionDuration=fallbackMs/1000;
    captions=captionPhrases(chapter[stage]);
    const total=captions.reduce((sum,part)=>sum+part.weight,0);let sum=0;
    for(const part of captions){sum+=part.weight;part.end=sum/total}
    setCaption(captions[0]?.text??'');
    panorama?.setGain?.(.41);
    ambience?.dialogue(true);
    if(chapter.id==='shanghai')shanghaiMix();
    else mixScore(true);
    talk.play().catch(error=>{if(error.name!=='AbortError')fallback()});
}
function shanghaiMix(){
    music.duck(speaking?.64:1);
    mixScore(speaking);
    yard?.dialogue(speaking);
}

function loadKeepsake(model){
    if(!models.has(model)){
        const source=model==='calendar'?Promise.resolve({scene:almanac()}):model==='picnic-train-ticket-tripo'
            ?import('/spring-pass.mjs').then(({loadSpringTicket})=>loadSpringTicket())
            :loader.loadAsync('/'+model+'.glb');
        models.set(model,source.then(async ({scene})=>{
            if(model==='keepsake-beijing-ticket'){
                const {finishTicketModel}=await import('/beijing-opening.mjs');
                const {springTicketTexture}=await import('/spring-pass.mjs');
                finishTicketModel(scene,springTicketTexture());
            }
            const b=new T.Box3().setFromObject(scene);
            const size=b.getSize(new T.Vector3()), center=b.getCenter(new T.Vector3());
            if(!Number.isFinite(size.length())||Math.max(size.x,size.y,size.z)<.0001)throw Error('Empty keepsake');
            scene.position.set(-center.x,-b.min.y,-center.z);
            scene.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true}});
            const pivot=new T.Group();
            pivot.add(scene);
            pivot.scale.setScalar(.58/Math.max(size.x,size.y,size.z));
            return pivot;
        }).catch(error=>{models.delete(model);throw error}));
    }
    return models.get(model).then(asset=>asset.clone(true));
}
const shelfCues={shanghai:'beijing-ticket-paper',beijing:'shutter-click',bled:'bicycle-bell',kamakura:'beijing-ticket-paper'};
const deskBuffers=new Map(),touchBox=new T.Box3(),touchCenter=new T.Vector3();
let touchLatch=true,deskVoice=null,deskCueId=0;
function stopShelfSound(){
    memoryEcho.stop();
    deskCueId++;touchLatch=true;
    if(deskVoice){deskVoice.stop();deskVoice=null}
}
function playShelfSound(id,position,final=false){
    if(!audioContext||paused||muted||mode!=='desk'||!shelfCues[id])return;
    const cue=++deskCueId,name=shelfCues[id],ctx=audioContext;
    if(!deskBuffers.has(name))deskBuffers.set(name,fetch('/'+name+'.wav')
        .then(response=>response.arrayBuffer()).then(data=>ctx.decodeAudioData(data))
        .catch(()=>{deskBuffers.delete(name);return null}));
    deskBuffers.get(name).then(buffer=>{
        if(!buffer||cue!==deskCueId||mode!=='desk'||paused||muted||(!final&&spatial.manipulating))return;
        deskVoice?.stop();
        const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createPanner();
        source.buffer=buffer;source.playbackRate.value=id==='kamakura'?1.16:1;
        pan.panningModel='HRTF';pan.refDistance=.65;
        pan.positionX.value=position.x;pan.positionY.value=position.y;pan.positionZ.value=position.z;
        gain.gain.value=final?.28:.46;
        source.connect(gain).connect(pan).connect(audioOutput(ctx));
        source.onended=()=>{source.disconnect();gain.disconnect();pan.disconnect();if(source===deskVoice)deskVoice=null};
        deskVoice=source;source.start();
    });
}
function touchShelf(){
    if(spatial.manipulating||speaking||finalePhase||closingQueued){touchLatch=true;return}
    let nearest=.055,id=null;
    for(const [key,stand] of shelf){
        touchBox.copy(stand.userData.touchBounds).applyMatrix4(stand.matrixWorld);
        const d=spatial.fingertipDistance(touchBox);
        if(d<nearest){nearest=d;id=key;touchBox.getCenter(touchCenter)}
    }
    if(!id){touchLatch=false;return}
    if(touchLatch||nearest>.009)return;
    touchLatch=true;room.lightPad(id);playShelfSound(id,touchCenter.clone());
    memoryEcho.play(id,performance.now(),reducedMotion.matches);
}
async function showShelf(entry){
    if(shelf.has(entry.id))return;
    try{
        const asset=await loadKeepsake(entry.model);
        if(shelf.has(entry.id)||!inventory.has(entry.id))return;
        const stand=new T.Group();
        asset.scale.multiplyScalar(.83);
        stand.name=entry.keepsake;stand.add(asset);
        stand.userData.touchBounds=new T.Box3().setFromObject(asset);
        stand.position.copy(room.pads.get(entry.id).home);
        stand.rotation.y=(entry.souvenirYaw??0)+(entry.id==='shanghai'?-.13:.25);
        room.group.add(stand);shelf.set(entry.id,stand);deskRenderer.shadowMap.needsUpdate=true;
    }catch{el('deskStatus').textContent='收藏正在重新载入'}
}
const photoCue=el('firstPhotoCue');
const photoCueText={choose:'任选一张照片',selected:'点玻璃托盘进入',holding:'移到玻璃托盘',ready:'松手进入'};
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function guidePhoto(state){
    if(!firstPhoto||body.dataset.photoCue===state)return;
    body.dataset.photoCue=state;
    photoCue.textContent=photoCueText[state];
}
guidePhoto('choose');
function mark(entry){
    chosen=entry;guidePhoto(entry?'selected':'choose');
    for(const tile of el('names').children)tile.setAttribute('aria-pressed',String(tile.dataset.id===entry?.id));
    el('portalTarget').disabled=!chosen;
    el('deskStatus').textContent=entry?entry.title:'';
}
function button(entry){
    const tile=document.createElement('button');
    tile.type='button';tile.className='memory-card';tile.dataset.id=entry.id;
    const thumb=document.createElement('span');thumb.className='thumb';thumb.setAttribute('aria-hidden','true');
    if(entry.artwork){
        thumb.classList.add('chapter-artwork');
        thumb.style.backgroundImage=`url("${entry.artwork}")`;
    }else{
        thumb.style.setProperty('--icon-x',[3,50,97][entry.icon[0]]+'%');
        thumb.style.setProperty('--icon-y',[4,96][entry.icon[1]]+'%');
    }
    const text=document.createElement('span');text.className='card-text';
    const year=document.createElement('span');year.className='year';year.textContent=entry.year;
    const place=document.createElement('span');place.className='place';place.textContent=entry.place;
    text.append(year,place);tile.append(thumb,text);tile.title=entry.title;
    tile.setAttribute('aria-pressed','false');
    tile.addEventListener('pointerdown',event=>{
        if(paused||mode!=='desk'||event.button!==0)return;
        event.preventDefault();
        mark(entry);
        intent={kind:'card',id:event.pointerId,entry,tile,x:event.clientX,y:event.clientY};
        tile.classList.add('held');
        tile.setPointerCapture(event.pointerId);
        anticipatePhoto(entry);
    });
    tile.addEventListener('click',event=>{mark(entry);if(event.detail===0)anticipatePhoto(entry)});
    tile.addEventListener('keydown',event=>{
        if(event.key!=='Enter'&&event.key!==' ')return;
        event.preventDefault();mark(entry);el('portalTarget').focus();anticipatePhoto(entry);
    });
    el('names').append(tile);
}
el('portalTarget').disabled=true;
for(const entry of album)button(entry);
el('portalTarget').addEventListener('click',()=>{if(chosen&&mode==='desk')openChapter(chosen)});

function inDock(x,y){return Math.abs(x-dockScreen.x)<=dockScreen.r&&Math.abs(y-dockScreen.y)<=dockScreen.r*.69}
function moveGhost(event){
    const state=intent;
    if(!state||state.kind!=='card')return;
    if(!state.ghost&&Math.hypot(event.clientX-state.x,event.clientY-state.y)<7)return;
    if(!state.ghost){
        state.ghost=state.tile.cloneNode(true);
        state.ghost.classList.remove('held');state.ghost.classList.add('drag-card');
        state.ghost.tabIndex=-1;
        state.ghost.setAttribute('aria-hidden','true');
        state.tile.classList.add('held');body.append(state.ghost);
    }
    const reach=Math.max(Math.abs(event.clientX-dockScreen.x)/dockScreen.r,Math.abs(event.clientY-dockScreen.y)/(dockScreen.r*.69));
    state.trayApproach=1-T.MathUtils.smoothstep(reach,.70,1.65);
    const inside=inDock(event.clientX,event.clientY);
    body.classList.toggle('over-dock',inside);
    guidePhoto(inside?'ready':'holding');
    const lift=state.trayApproach;
    const x=(inside?T.MathUtils.lerp(event.clientX,dockScreen.x,.33):event.clientX)+Math.min(35,dockScreen.r*.38)*lift;
    const y=(inside?T.MathUtils.lerp(event.clientY,dockScreen.y,.33):event.clientY)+Math.min(30,dockScreen.r*.31)*lift;
    const angle=inside?0:T.MathUtils.clamp((event.clientX-state.x)*.014,-8,8);
    state.ghost.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${angle}deg) scale(${1.04-.32*lift})`;
}
function removeGhost(state){
    state?.ghost?.remove();state?.tile?.classList.remove('held');body.classList.remove('over-dock');
}

function clearWorld(){
    artifacts.cancel();
    depthStudy?.dispose();depthStudy=null;leanX=leanY=0;camera.position.set(0,0,0);
    if(afterLandingFrame){afterLandingFrame();afterLandingFrame=null}
    ambience?.close();ambience=null;
    panorama?.dispose();panorama=null;
    yard?.dispose();yard=null;
    set?.dispose?.();set=null;
    scenery=null;
    reward?.removeFromParent();reward=null;
    root.traverse(object=>{
        object.geometry?.dispose();
        if(Array.isArray(object.material))object.material.forEach(material=>material.dispose());
        else object.material?.dispose();
    });
    root.clear();frames=[];
    calendarPage=null;dragged=null;
    music.stop();chamberScore.pause();chamberScore.removeAttribute('src');chamberScore.load();
    lineVersion++;arrived=finishPending=returnAfterLine=fireworksPending=false;lineDeadline=0;talk.onended=talk.onerror=null;talk.pause();speaking=false;
    captions=[];setCaption('');
    worldRenderer.shadowMap.autoUpdate=true;
}
async function openChapter(entry){
    if(mode!=='desk'||finalePhase)return;
    firstPhoto=false;photoCue.hidden=true;delete body.dataset.photoCue;
    removeGhost(intent);intent=null;
    clearWorld();
    const token=++revision;
    chapter=entry;
    setMode('opening');
    room.photograph.begin(entry);
    paperSoundAt=phaseAt+370;
    opening=0;glassReady=false;finished=cocked=false;actionProgress=0;triggeredAt=0;voiceAt=0;
    yaw=!spatial.active&&entry.id==='future'?.09:0;
    pitch=spatial.active?0:entry.id==='bled'?-.27:entry.variant==='great-wall'?-.34:entry.id==='kamakura'?-.14:entry.id==='future'?-.12:0;
    camera.position.set(0,0,entry.id==='bled'&&!spatial.active?.18:0);camera.rotation.set(0,0,0);
    camera.far=entry.variant==='arena'?680:entry.id==='future'?480:115;
    camera.fov=entry.variant==='great-wall'?68:62;
    camera.updateProjectionMatrix();
    soundCue(205,.26);
    consumeArrival(entry);
    if(entry.variant==='courtyard'){
        // Submit the seated photograph before generating the almanac and courtyard geometry.
        await new Promise(resolve=>{afterLandingFrame=resolve});
        if(token!==revision||mode!=='opening')return;
    }
    ambience=memoryAmbience(entry);
    if(entry.model)loadKeepsake(entry.model).catch(()=>{});
    prepareScore(entry);
    if(entry.variant==='courtyard'){
        rim.castShadow=false;rim.color.setHex(0xffe6c8);
        rim.intensity=.46;fill.intensity=.48;glassGlow.intensity=0;
        world.environmentIntensity=.21;
        worldRenderer.shadowMap.autoUpdate=false;
        worldRenderer.shadowMap.needsUpdate=true;
        yard=createShanghai(root,frames,camera,filmedMidnight,spatial.active);
        yard.prepare();
        if(!chamberScore.hasAttribute('src'))music.start(0,false,0);
        calendarPage=yard.calendarPage;
        glassReady=true;
    }else{
        rim.castShadow=true;
        rim.position.set(entry.id==='beijing'?-2.2:2.8,4.1,1.25);
        rim.color.setHex(entry.id==='bled'?0xffe2b9:0xffead0);
        rim.intensity=entry.id==='beijing'?1.20:entry.id==='kamakura'?1.94:2.15;
        fill.intensity=1.19;
        glassGlow.intensity=.62;
        world.environmentIntensity=entry.id==='future'?.32:.5;
        if(entry.id==='future'){
            rim.castShadow=false;rim.color.setHex(0xadb9ed);
            rim.intensity=.91;fill.intensity=.54;glassGlow.intensity=.31;
        }else if(entry.variant==='arena'){
            rim.color.setHex(0xdac0bb);rim.intensity=.56;
            fill.intensity=.77;glassGlow.intensity=.15;
            world.environmentIntensity=.28;
        }else if(entry.photo||entry.video){
            panorama=openPanorama(root,entry,message=>{if(revision===token)writeNote(message)},spatial.active);
            panorama.play?.(0);
        }
        const props=new T.Group();
        try{
            const environment=new T.Group();
            const prepared=await buildMemorySet(props,entry,loadKeepsake,environment);
            if(token!==revision){prepared.dispose?.();return}
            if(spatial.active&&entry.id!=='future'){
                props.scale.setScalar(.49);
                if(entry.variant!=='great-wall')props.position.set(0,.08,.25);
                prepared.seatedLayout?.();
                if(entry.id==='bled')props.position.set(0,.16,.13);
                if(entry.id==='kamakura')props.position.set(-.08,.075,.13);
                if(entry.variant==='great-wall')props.position.y=.11;
            }
            if(studyEntry?.id===entry.id){
                const study=await buildDepthStudy(environment,entry,studyMode);
                if(token!==revision){study.dispose();prepared.dispose?.();return}
                depthStudy=study;
            }
            root.add(environment,props);
            scenery=props;
            set=prepared;
            if(set.step)frames.push(set.step);
            glassReady=true;
        }catch(error){
            console.warn('Memory set assembly failed',entry.id,error);
            if(token===revision)abortOpening('这一幕的场景暂时没有打开');
        }
    }
}
function abortOpening(message){
    revision++;
    clearWorld();
    setMode('desk');opening=0;
    el('deskStatus').textContent=message;
}
function returnToDesk(){
    if(mode==='opening'){abortOpening('');return}
    if(mode!=='memory')return;
    removeGhost(intent);intent=null;
    const contact=yard?.paperContact??set?.souvenirContact;
    if(contact)contact.visible=false;
    dragged=null;
    talk.pause();ambience?.pause(true);music.stop();chamberScore.pause();yard?.silence();panorama?.setGain?.(0);
    ambience?.level(0);
    setMode('returning');
    soundCue(190,.15);
}
el('back').addEventListener('click',returnToDesk);

function pullHeadset(amount){
    if(!set?.headset?.exposed)return;
    actionProgress=T.MathUtils.clamp(amount,0,1);
    set.headset.pull(actionProgress);
    body.dataset.workReady=String(actionProgress>=.98);
}
function bringHeadsetHome(){
    if(mode!=='memory'||finaleHeadset||!set?.headset?.exposed)return;
    finaleHeadset=set.headset.take();
    const {part}=finaleHeadset;
    room.group.add(part);
    part.position.copy(room.center);part.position.y+=.004;
    part.rotation.set(0,.32,0);part.scale.setScalar(4);
    deskRenderer.shadowMap.needsUpdate=true;
    setFinalePhase('arrival');
    finished=true;
    soundCue(586,.17);
    if(speaking)returnAfterLine=true;
    else returnToDesk();
}

function pick(event,view,part){
    if(!part?.visible)return false;
    cursor.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
    view.updateMatrixWorld(true);part.updateWorldMatrix(true,true);
    ray.setFromCamera(cursor,view);
    return ray.intersectObject(part,true).some(hit=>{
        for(let object=hit.object;object;object=object.parent){
            if(!object.visible)return false;
            if(object===part)return true;
        }
        return false;
    });
}
function gripPosition(event,plane,output){
    cursor.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
    camera.updateMatrixWorld(true);
    ray.setFromCamera(cursor,camera);
    return ray.ray.intersectPlane(plane,output);
}

function localAction(name,part,volume){
    if(part)ambience?.actionSound(name,part.getWorldPosition(new T.Vector3()).toArray(),volume);
}
const artifacts=optionalProps(()=>set?.extras??[],localAction);
function ringBell(part){
    if(!part)return;
    localAction('bicycle-bell',part,.83);
}

function completeAction(){
    if(finished)return;
    if(chapter.variant==='great-wall')expose(panorama?.negativeSource,spatial.active?spatial.listener:camera,performance.now(),set?.windAngle);
    finished=true;set?.finish?.();
    startArrival();
    if(chapter.id==='bled'){
        ringBell(set.bellTap);
    }else if(chapter.variant==='great-wall'){
        ambience.actionSound('shutter-click',set.shutter.getWorldPosition(new T.Vector3()).toArray(),.83);
    }else if(chapter.id==='kamakura'){
        const hand=set.handle.getWorldPosition(new T.Vector3()).toArray();
        ambience?.actionSound('beijing-ticket-paper',hand,.75);
    }
    if(chapter.id==='shanghai'){
        if(speaking)fireworksPending=true;else startFireworks();
    }else{
        emotionalFinish();showReward();
    }
}
async function showReward(){
    if(reward)return;
    const token=revision,entry=chapter;
    try{
        const asset=await loadKeepsake(entry.model);
        if(token!==revision||mode!=='memory')return;
        const item=new T.Group();item.name=entry.keepsake;item.add(asset);
        if(entry.id==='bled'){
            // Set the bell down on its side so the ribbon can rest on the shore.
            asset.rotation.x=-1.02;
            asset.position.y-=new T.Box3().setFromObject(asset,true).min.y;
            const dome=new T.Object3D();
            const bounds=new T.Box3().setFromObject(asset);
            bounds.getCenter(dome.position);dome.position.y=bounds.max.y;
            item.add(dome);item.userData.bellDome=dome;
        }
        const home=yard?.souvenirPos??set?.souvenirPos??new T.Vector3(-.28,-.65,-1.41);
        if(spatial.active&&entry.id==='shanghai')asset.scale.multiplyScalar(.44);
        item.position.copy(home);
        item.userData.home=home.clone();
        item.userData.arrival=performance.now();
        if(set?.groundedSouvenir){
            item.userData.grounded=true;
            item.scale.setScalar(entry.souvenirScale??1);
            item.rotation.y=entry.souvenirYaw??0;
        }
        (scenery??root).add(item);reward=item;
        set?.revealSouvenir?.();
        writeNote(spatial.active?`捏住${entry.keepsake}，拉到身前下方松手`:`抓住${entry.keepsake}，拖到画面下缘带回书桌`);
    }catch{
        writeNote('轻点信物区域重新载入收藏');
    }
}

function startMemoryPointer(event){
    if(paused||mode!=='memory'||(event.button!==0&&event.button!==2)||intent)return;
    const state={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,dy:0};
    if(event.button===2){
        event.preventDefault();state.kind='look';
    }else if(!finished&&set?.headset?.exposed&&pick(event,camera,set.headset.part)){
        state.kind='extract';pullHeadset(0);writeNote('把头显向身前拉，松手带回书桌');
    }else if(pick(event,camera,reward)){
        state.kind='carry';dragged=reward;
        state.plane=new T.Plane().setFromNormalAndCoplanarPoint(
            camera.getWorldDirection(new T.Vector3()),reward.getWorldPosition(new T.Vector3()));
        state.grip=new T.Vector3();
        gripPosition(event,state.plane,state.grip);
        state.offset=reward.position.clone().sub(reward.parent.worldToLocal(state.grip));
        writeNote('把信物带到画面下缘');
    }else if(!finished&&pick(event,camera,set?.bellTap)){
        completeAction();return;
    }else if(yard&&pick(event,camera,yard.knob)){
        state.kind='tune';
    }else if(yard&&pick(event,camera,yard.knocker)){
        yard.knock(!speaking&&!voiceAt);return;
    }else if(yard&&calendarPage&&!finished&&pick(event,camera,calendarPage)){
        state.kind='tear';
    }else if(cocked&&!finished&&set?.shutter&&pick(event,camera,set.shutter)){
        completeAction();return;
    }else if(!finished&&!cocked&&pick(event,camera,set?.handle)){
        state.kind='work';
    }else{
        const extra=artifacts.targets().find(({part})=>pick(event,camera,part));
        if(extra){
            state.kind='optional';state.propId=extra.kind;state.propPress=extra.hand.gesture==='press';
            artifacts.begin(extra.kind);
            if(state.propPress)artifacts.progress(extra.kind,.45);
        }else{
            if(finished&&!reward&&chapter.model&&chapter.id!=='shanghai')showReward();
            state.kind='look';
        }
    }
    state.lean=event.button===0;intent=state;
    if(state.kind!=='look'){
        body.dataset.grip=state.kind;
        body.dataset.workReady='false';
    }
    worldRenderer.domElement.setPointerCapture(event.pointerId);
}
worldRenderer.domElement.addEventListener('pointerdown',startMemoryPointer);
worldRenderer.domElement.addEventListener('pointerleave',()=>{hoveredGrip=null});
worldRenderer.domElement.addEventListener('contextmenu',event=>{if(mode==='memory')event.preventDefault()});
deskRenderer.domElement.addEventListener('pointerdown',event=>{
    if(paused||mode!=='desk'||finalePhase||event.button!==0)return;
    if(pick(event,deskCamera,room.lamp)){room.switchLamp();soundCue(275);return}
    for(const [id,item] of shelf){
        if(!pick(event,deskCamera,item))continue;
        const entry=album.find(value=>value.id===id);
        if(!entry)break;
        memoryEcho.play(id,performance.now(),reducedMotion.matches);
        mark(entry);intent={kind:'shelf',id:event.pointerId,entry,item,x:event.clientX,y:event.clientY};
        deskRenderer.domElement.setPointerCapture(event.pointerId);
        anticipatePhoto(entry);
        break;
    }
});
document.addEventListener('pointermove',event=>{
    deskPointer.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
    if(!intent&&mode==='memory'&&event.target===worldRenderer.domElement){
        const grips=spatialTargets();
        const hover=grips.find(({part})=>pick(event,camera,part));
        hoveredGrip=hover&&!hover.quiet?hover.part:null;
        worldRenderer.domElement.style.cursor=hover?(hover.hand?.gesture==='press'?'pointer':'grab'):'';
    }
    if(!intent||intent.id!==event.pointerId)return;
    const state=intent;
    if(state.kind==='card'){moveGhost(event);return}
    if(state.kind==='shelf'){
        state.item.rotation.y+=(event.clientX-state.x)*.008;state.x=event.clientX;
        body.classList.toggle('over-dock',inDock(event.clientX,event.clientY));return;
    }
    const dx=event.clientX-state.x,dy=event.clientY-state.y;
    state.x=event.clientX;state.y=event.clientY;state.dx+=dx;state.dy+=dy;
    if(state.kind==='look'&&depthStudy&&state.lean){leanX=T.MathUtils.clamp(leanX+dx*.0015,-.18,.18);leanY=T.MathUtils.clamp(leanY-dy*.001,-.09,.09);}else if(state.kind==='look'){
        yaw-=dx*.004;
        pitch=T.MathUtils.clamp(pitch-dy*.004,-Math.PI/2+.001,Math.PI/2-.001);
    }else if(state.kind==='optional'&&!state.propPress){
        artifacts.move(state.propId,state.dx,-state.dy,1/65);
    }else if(state.kind==='tune'){
        tuneRadio(dx);
    }else if(state.kind==='tear'){
        tearPage(state.dy/48);body.dataset.workReady=String(actionProgress>=1);
    }else if(state.kind==='work'){
        actionProgress=T.MathUtils.clamp(Math.max(state.dx,Math.abs(state.dy)*.58)/(chapter.stroke??120),0,1);
        set.progress(actionProgress);body.dataset.workReady=String(actionProgress>=.86);
    }else if(state.kind==='extract'){
        pullHeadset(state.dy/Math.max(48,innerHeight*.084));
    }else if(state.kind==='carry'&&gripPosition(event,state.plane,state.grip)){
        reward.position.copy(reward.parent.worldToLocal(state.grip).add(state.offset));
        body.dataset.carryReady=String(carryReady(event,state));
    }
});
function tuneRadio(delta){applyTuning(yard.tune(delta))}
function applyTuning(result){
    if(result.changed)localAction('radio-detent',yard.knob,.35);
}
function tearPage(progress){
    actionProgress=T.MathUtils.clamp(progress,0,1);
    calendarPage.userData.peel(actionProgress);

}
function releaseProp(kind,cancelled){
    if(finished)return;
    if(!cancelled&&['work','extract','tear'].includes(kind)&&actionProgress<(kind==='work'?.86:kind==='extract'?.98:1))
        promptObject(null,false,false,false,0);
    if(kind==='extract'){
        if(!cancelled&&actionProgress>=.98)bringHeadsetHome();
        else pullHeadset(0);
        delete body.dataset.workReady;
        return;
    }
    if(kind==='tear'){
        if(!cancelled&&actionProgress>=1){localAction('beijing-ticket-paper',calendarPage,.76);calendarPage.visible=false;completeAction();return}
        actionProgress=0;
        calendarPage?.userData.peel(0);
    }
    if(kind==='work'&&set){
        if(!cancelled&&actionProgress>=.86){
            set.progress(1);
            if(set.shutter){
                cocked=true;writeNote('底片到位，按相机上方的快门');localAction('film-lever',set.hand?.relay??set.handle,.52);
            }else completeAction();
        }else if(!cocked){actionProgress=0;set.progress(0)}
    }
}
function keepReward(){
    if(mode!=='memory'||!reward||returnAfterLine)return;
    soundCue(510,.12);
    const wasComplete=albumComplete();
    if(!inventory.has(chapter.id))pendingPad=chapter.id;
    inventory.add(chapter.id);showShelf(chapter);
    closingQueued=!wasComplete&&albumComplete();
    el('replayEnding').hidden=!albumComplete();
    announceKeepsake(chapter.keepsake);
    if(speaking||finishPending){
        returnAfterLine=true;reward.visible=false;
        const contact=yard?.paperContact??set?.souvenirContact;if(contact)contact.visible=false;
    }else returnToDesk();
}
function carryReady(event,state){
    const area=el('carryPocket').getBoundingClientRect();
    return Math.hypot(state.dx,state.dy)>12&&event.clientX>=area.left&&event.clientX<=area.right&&event.clientY>=area.top&&event.clientY<=area.bottom;
}
function release(event, cancelled=false){
    if(!intent||intent.id!==event.pointerId)return;
    const state=intent;
    const broughtHome=state.kind==='carry'&&!cancelled&&carryReady(event,state);
    intent=null;delete body.dataset.grip;delete body.dataset.carryReady;
    delete body.dataset.workReady;
    const dropped=!cancelled&&inDock(event.clientX,event.clientY);
    if(state.kind==='card'){
        removeGhost(state);guidePhoto(chosen?'selected':'choose');
        if(state.ghost&&dropped){soundCue(360,.10);openChapter(state.entry)}
        else if(cancelled||state.ghost)anticipatePhoto(null);
        return;
    }
    if(state.kind==='shelf'){
        body.classList.remove('over-dock');
        if(dropped)openChapter(state.entry);
        else anticipatePhoto(null);
        return;
    }
    if(state.kind==='optional'){
        if(state.propPress&&!cancelled&&Math.hypot(state.dx,state.dy)<15)artifacts.progress(state.propId,1);
        artifacts.finish(state.propId,cancelled);
        return;
    }
    releaseProp(state.kind,cancelled);
    if(state.kind==='carry'&&reward){
        dragged=null;
        if(broughtHome){
            keepReward();
        }else{
            reward.position.copy(reward.userData.home);
            if(!cancelled&&Math.hypot(state.dx,state.dy)<7)ringBell(reward.userData.bellDome);
        }
    }
}
document.addEventListener('pointerup',event=>release(event));
document.addEventListener('pointercancel',event=>release(event,true));
document.addEventListener('lostpointercapture',event=>{if(intent?.id===event.pointerId)release(event,true)});
window.addEventListener('blur',()=>{if(intent&&!paused)pauseScene(true)});
window.addEventListener('keydown',event=>{
    if(event.repeat)return;
    if(event.code==='KeyP'||paused&&event.code==='Escape'){event.preventDefault();pauseScene(!paused);return}
    if(paused)return;
    if(event.code==='Escape'&&mode!=='desk'){
        event.preventDefault();
        if(mode==='ending')finishEnding();else returnToDesk();
    }
    if(event.code==='Home'&&mode==='memory'){event.preventDefault();yaw=pitch=0}
});

function spatialTargets(){
    if(mode==='desk')return finalePhase?[]:[{part:room.lamp,kind:'lamp'}];
    if(mode!=='memory')return [];
    if(returnAfterLine)return [];
    const extras=artifacts.targets();
    if(reward){
        const targets=[{part:reward,kind:'carry',hand:chapter.variant==='great-wall'?{radius:.13,acceptClosed:true}:undefined}];
        if(reward.userData.bellDome)targets.push({part:reward.userData.bellDome,kind:'bell'});
        return targets.concat(extras);
    }
    if(yard)return [
        {part:yard.knob,kind:'tune'}, {part:yard.knocker,kind:'knock'},
        {part:finished?null:calendarPage,kind:'tear',hand:{gesture:'grip',point:[0,-.16,.038],
            axis:[0,-1,.12],travel:.045,radius:.105}}
    ];
    if(finished)return extras;
    if(set?.headset){
        if(set.headset.exposed)return [{part:set.headset.part,kind:'extract',hand:set.headset.hand},...extras];
        const latch=extras.find(target=>target.kind==='tokyo-relay');
        if(latch)latch.quiet=false;
        return extras;
    }
    if(cocked)return [{part:set.shutter,kind:'shutter'},...extras];
    const targets=[{part:set?.handle,kind:'work',hand:set?.hand}];
    if(set?.bellTap)targets.push({part:set.bellTap,kind:'bell'});
    return targets.concat(extras);
}
const spatial=memorySpatial({
    renderer:worldRenderer,camera,desk,world,room,album,button:el('enterSpatial'),status:el('deskStatus'),
    read:()=>({mode,opening,firstPhoto,finalePhase,comfort:menuState(),subtitle:subtitles&&!paused?captionText:'',targets:spatialTargets(),
        kept:toast.hidden?'':toast.textContent,replay:albumComplete(),future:!!future&&(futureUnlocked||studyEntry===futureMemory),
        ending:mode==='ending'?Number(el('memoryEnding').style.getPropertyValue('--coda-title')):0}),
    actions:{
        comfort:comfortAction,
        trackingLost(){if(!paused)pauseScene(true)},
        enableAudio(){
            audioContext??=new AudioContext();
            audioContext.resume().catch(()=>{});
        },
        placed(){soundCue(360,.10)},
        open:openChapter,
        finale:finaleChoice,
        future:openFuture,replay:showEnding,
        exit(){
            if(paused)pauseScene(false,false);
            if(mode==='desk')anticipatePhoto(null);
            if(mode==='ending')finishEnding();
            else if(mode!=='desk')abortOpening('');
            resize();
        },
        press(kind){
            if(artifacts.press(kind))return;
            if(kind==='back'){
                if(mode==='ending')finishEnding();else returnToDesk();
            }else if(kind==='lamp'){room.switchLamp();soundCue(275)}
            else if(kind==='knock')yard.knock(!speaking&&!voiceAt);
            else if(kind==='shutter'&&cocked)completeAction();
            else if(kind==='bell'){
                if(!finished)completeAction();
                else ringBell(reward?.userData.bellDome);
            }
        },
        begin(kind){
            if(artifacts.begin(kind))return;
            if(kind==='carry')dragged=reward;
            if(kind==='work')actionProgress=0;
            if(kind==='extract')pullHeadset(0);
        },
        move(kind,x,y,dx,z){
            const prop=artifacts.find(kind);
            if(prop)artifacts.move(kind,x,y,1/Math.max(.035,(prop.hand.travel??.12)*.72));
            else if(kind==='tune')tuneRadio(dx*625);
            else if(kind==='tear'&&!finished)tearPage(-y/.045);
            else if(kind==='extract')pullHeadset(z/set.headset.hand.travel);
            else if(kind==='work'&&!finished){
                actionProgress=T.MathUtils.clamp(Math.max(x,Math.abs(y)*.55)/.16,0,1);
                set.progress(actionProgress);
            }
        },
        progress(kind,amount){
            if(artifacts.find(kind))artifacts.progress(kind,amount);
            else if(kind==='tear'&&!finished)tearPage(amount);
            else if(kind==='extract')pullHeadset(amount);
            else if(kind==='work'&&!finished){actionProgress=amount;set.progress(amount)}
            else if(kind==='shutter'&&!finished)set?.shutterDepth?.(amount);
        },
        turn(radians,kind){
            if(kind==='tune'&&yard)applyTuning(yard.turnKnob(radians));
            else artifacts.turn(kind,radians);
        },
        finish(kind,cancelled,amount){
            if(artifacts.finish(kind,cancelled))return;
            releaseProp(kind,cancelled);
            if(kind==='shutter'){
                if(!cancelled&&amount>=1&&cocked)completeAction();
                else if(!finished)set?.shutterDepth?.(0);
            }else if(!cancelled&&amount>=1&&['back','lamp','knock','future','replay','bell'].includes(kind)){
                if(kind==='future')openFuture();
                else if(kind==='replay')showEnding();
                else this.press(kind);
            }
        },
        release(kind,cancelled,carried){
            if(artifacts.finish(kind,cancelled))return;
            releaseProp(kind,cancelled);
            if(kind==='carry'&&reward){
                dragged=null;
                if(!cancelled&&carried)keepReward();
                else reward.position.copy(reward.userData.home);
            }
        }
    }
});

const ease=u=>u*u*(3-2*u);
const screen=(x,y)=>[(x+1)*innerWidth*.5,(1-y)*innerHeight*.5];
const openFor=5200;
const settleFor=930;
let previousFrame=performance.now();
function render(now,frame){
    const xr=spatial.active;
    const xrTracking=!xr||spatial.frame(frame);
    if(paused){
        if(xr&&xrTracking)spatial.draw();
        return;
    }
    const time=now/1000;
    const frameStart=previousFrame;
    previousFrame=now;
    const aiming=xr?spatial.photoFocus():Number(body.classList.contains('over-dock'));
    if(mode==='desk'){
        if(xr){
            anticipatePhoto(xrTracking?(spatial.photoEntry??null):null);
            if(xrTracking&&audioContext){orientListener(audioContext,spatial.listener);touchShelf()}
            else touchLatch=true;
        }
        const card=intent?.kind==='card'&&intent.ghost?intent:null;
        room.photograph.preview(xr?spatial.photoEntry:card?.entry,xr?aiming:(card?.trayApproach??0));
    }
    const guidingTray=firstPhoto&&mode==='desk'&&(xr?spatial.holdingPhoto:chosen);
    const trayGlow=guidingTray?(reducedMotion.matches?.23:.24+.10*Math.sin(time*2.5)):0;
    hot+=(Math.max(aiming,trayGlow)-hot)*.12;
    if(mode!=='memory'){
        memoryEcho.step(now,spatial.manipulating||speaking||finalePhase||closingQueued||document.hidden||intent?.kind==='card');
        room.update(time,deskPointer,hot,opening,mode==='opening'?Math.max(0,(now-phaseAt)/1000):0);
        if(mode==='ending'&&coda.update(now,deskCamera.aspect))finishEnding(true);
        if(!xr){
            deskCamera.updateMatrixWorld();
            projected.copy(room.center).project(deskCamera);
            const [x,y]=screen(projected.x,projected.y);
            projected.copy(room.center).add(new T.Vector3(room.radius,0,0)).project(deskCamera);
            const radius=Math.max(43,Math.abs(screen(projected.x,projected.y)[0]-x)*.92);
            dockScreen.x=x;dockScreen.y=y;dockScreen.r=radius;
            projected.copy(room.riftCenter).project(deskCamera);
            [riftScreen.x,riftScreen.y]=screen(projected.x,projected.y);
            body.style.setProperty('--portal-x',x.toFixed(1)+'px');
            body.style.setProperty('--portal-y',y.toFixed(1)+'px');
            body.style.setProperty('--target-r',radius.toFixed(1)+'px');
            deskRenderer.render(desk,mode==='ending'?(coda.camera??deskCamera):deskCamera);
        }
    }
    if(mode==='opening'){
        const playback=glassReady&&(!panorama||panorama.ready);
        const unfolding=T.MathUtils.clamp(now-Math.max(frameStart,phaseAt+settleFor),0,1200);
        opening=Math.min(playback?1:.29,opening+unfolding/(openFor-settleFor));
        if(paperSoundAt&&now>=paperSoundAt){
            paperSoundAt=0;paperSound.currentTime=0;paperSound.play().catch(()=>{});
        }
        if(!playback&&now-phaseAt>30000){abortOpening('场景未载入，可以重新放好照片');return}
        if(opening>=1){
            setMode('memory');
            panorama?.setGain?.(1);
            ambience?.level(1);
            if(chamberScore.hasAttribute('src')){
                chamberScore.play().catch(()=>{});
                if(chapter.id!=='shanghai')mixScore(false);
            }
            set?.enter?.(time);
            if(chapter.id==='shanghai')shanghaiMix();
            voiceAt=chapter.arrival?now+1800:0;
            writeNote(chapter.action??'');
        }
    }else if(mode==='returning'){
        opening=1-Math.min(1,(now-phaseAt)/900);
        if(opening<=0){
            clearWorld();setMode('desk');
            if(closingQueued){closingQueued=false;showEnding()}
        }
    }
    if(!xr&&(mode==='opening'||mode==='returning'))rift.draw(riftScreen,opening);
    else rift.clear();
    if(mode!=='desk'&&mode!=='ending'){
        if(depthStudy){if(!intent?.lean){leanX*=.86;leanY*=.86}camera.position.set(xr?0:leanX*Math.cos(yaw),xr?0:leanY,xr?0:-leanX*Math.sin(yaw));}
        camera.rotation.set(xr?0:pitch,xr?0:yaw,0,'YXZ');
        camera.updateMatrixWorld();
        const listener=xr?spatial.listener:camera;
        panorama?.step?.(time);
        orientListener(audioContext,listener);
        ambience?.listener(listener);
        for(const step of frames)step(time,listener);
        if(mode==='memory'){
            const targets=spatialTargets().filter(target=>!target.quiet);
            const focus=xr?spatial.nearGrip(targets):hoveredGrip&&targets.find(t=>t.part===hoveredGrip);
            const primary=reward?targets[0]:finished?null:(targets.find(t=>t.kind==='bell')??targets.find(t=>['tear','shutter','work','extract','tokyo-relay'].includes(t.kind)&&t.part));
            const busy=Boolean(intent||dragged||(xr&&spatial.manipulating));
            const ready=busy&&(primary?.kind==='tear'?actionProgress>=1:primary?.kind==='extract'?actionProgress>=.98:primary?.kind==='work'&&!cocked&&actionProgress>=.86);
            promptObject(focus??primary,Boolean(focus),busy,xr,now,chapter.id,ready);
            if(voiceAt&&(now>=voiceAt||focus&&now>=phaseAt+280||intent&&intent.kind!=='look'))startArrival();
            updateCaption(now);
            if(!document.hidden&&speaking&&lineDeadline&&now>=lineDeadline){
                if(!talk.paused&&!talk.ended&&Number.isFinite(talk.duration)&&talk.currentTime>lastSpeechTime+.02){
                    lastSpeechTime=talk.currentTime;lineDeadline=now+Math.max(1000,(talk.duration-talk.currentTime)*1000+1000);
                }else finishLine(lineVersion);
            }
            if(triggeredAt&&!reward&&(yard.showTime>=11||now-triggeredAt>=19000)){
                triggeredAt=0;emotionalFinish();showReward();
            }
            const contact=yard?.paperContact??set?.souvenirContact;
            if(contact)contact.visible=Boolean(reward?.visible&&!dragged);
            if(reward&&!dragged&&!reward.userData.grounded){
                const age=(now-reward.userData.arrival)/700;
                const arise=ease(Math.min(1,age));
                reward.scale.setScalar((chapter.souvenirScale??1)*(.42+.58*arise));
                reward.rotation.y=(chapter.souvenirYaw??0)+.28+(1-arise)*-.41;
            }
        }
        if(!xr)worldRenderer.render(world,camera);
    }
    if(xr&&xrTracking){camera.rotation.set(0,0,0);spatial.draw()}
    if(afterLandingFrame&&xrTracking){
        const resume=afterLandingFrame;afterLandingFrame=null;
        setTimeout(resume,0);
    }
}
worldRenderer.setAnimationLoop(render);

// Direct replay arms its own normal opening with a user gesture for media audio.
if(studyEntry){
 const replay=document.createElement('button');replay.type='button';
 replay.textContent=studyEntry.year+' · '+studyEntry.place+' · 进入';
 replay.style.cssText='position:fixed;left:50%;top:32%;transform:translateX(-50%);z-index:40;color:#fff;background:#263743ed;border:1px solid #98acb8;border-radius:8px;padding:.7em 1.1em;font:inherit;cursor:pointer';
 const hint=document.createElement('small');hint.textContent='按住空白处左右拖动探身 · 右键环顾 · 头显自然侧身';
 hint.style.cssText='display:block;margin-top:.4em;font-size:.78em;color:#c3d5db';
 replay.append(hint);document.body.append(replay);
 replay.onclick=()=>{replay.remove();openChapter(studyEntry)};
}
