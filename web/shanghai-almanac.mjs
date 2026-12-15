import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const width=.390, height=.484, head=.225, faceZ=.036;
const font='"SimSun","Songti SC","Noto Serif CJK SC",serif';
const red='#9b2a20', ink='#3c2b21';
const sheets=new Map();
const board=new T.MeshStandardMaterial({color:0xa72f20,roughness:.86});
const edges=new T.MeshStandardMaterial({color:0xded2b8,roughness:.98});
const cord=new T.MeshStandardMaterial({color:0x9d6231,roughness:1});
const eyelet=new T.MeshStandardMaterial({color:0xaa8350,metalness:.62,roughness:.58});
const cardEdge=new T.MeshStandardMaterial({color:0xb28c61,roughness:1});

function printedSurface(kind){
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=1280;
    const {width:w,height:h}=canvas, g=canvas.getContext('2d');
    let seed=312055;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    const kraft=kind==='back'||kind==='easel';
    const paper=g.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,kraft?'#a2774c':'#eedcaa');
    paper.addColorStop(.38,kraft?'#c7a477':'#f5e9c9');
    paper.addColorStop(1,kraft?'#ab7e51':'#e6cda0');
    g.fillStyle=paper;g.fillRect(0,0,w,h);
    g.textAlign='center';g.lineJoin='round';
    function letter(value,size,y,color=ink,family=font,x=w/2){
        g.fillStyle=color;g.font=`700 ${size}px ${family}`;g.fillText(value,x,y);
    }
    function rule(y,color,margin=102,weight=2){
        g.fillStyle=color;g.fillRect(margin,y,w-2*margin,weight);
    }
    if(kind==='back'){
        g.strokeStyle='#6f5339';g.lineWidth=3;g.strokeRect(84,106,856,1068);
        g.strokeStyle='rgba(94,64,38,.48)';g.lineWidth=2;g.strokeRect(100,122,824,1036);
        letter('二〇〇〇年',104,320,'#71472e');
        letter('撕  页  日  历',62,419,'#633c2b');
        rule(475,'#846045',150,3);
        letter('公历闰年  ·  全年三百六十六日',40,552,'#654931');
        letter('上缘挂绳',38,773,'#745137',font,253);
        letter('背折支架',38,773,'#745137',font,779);
        rule(1094,'#87674c',132);
    }else if(kind==='easel'){
        rule(94,'rgba(82,58,37,.37)',28,8);
        rule(105,'rgba(250,216,158,.58)',28,5);
        rule(1173,'rgba(82,58,37,.29)',28,5);
    }else if(kind==='blank'){
        g.strokeStyle='rgba(128,83,48,.24)';g.lineWidth=3;g.strokeRect(64,53,896,1170);
    }else{
        const january=kind==='2000';
        g.strokeStyle=red;g.lineWidth=5;g.strokeRect(36,40,952,1200);
        g.strokeStyle='#be7548';g.lineWidth=2;g.strokeRect(53,57,918,1166);
        g.fillStyle=red;g.fillRect(71,75,882,202);
        letter(january?'二〇〇〇年':'一九九九年',65,160,'#f8e7bb');
        letter(january?'元  月':'十 二 月',59,234,'#f8e7bb');
        for(const x of [147,w-147]){
            g.save();g.translate(x,178);
            for(let i=0;i<4;i++){
                g.rotate(Math.PI/2);g.fillStyle='#e6b46f';
                g.beginPath();g.ellipse(0,23,9,17,0,0,Math.PI*2);g.fill();
            }
            g.fillStyle='#f9ebc0';g.beginPath();g.arc(0,0,6,0,Math.PI*2);g.fill();
            g.restore();
        }
        letter(january?'1':'31',614,749,red,'Georgia,serif');
        rule(795,red,88,4);rule(805,'#b66d43',88);
        letter(january?'星 期 六':'星 期 五',88,919);
        letter(january?'己卯年  冬月廿五':'己卯年  冬月廿四',68,1019);
        rule(1052,'#b66d43',129,3);
        letter(january?'元  旦':'岁  末',59,1152,red);
        for(const x of [198,826]){
            g.strokeStyle='#a8492c';g.lineWidth=3;g.beginPath();
            g.moveTo(x-26,1133);g.quadraticCurveTo(x,1109,x+26,1133);
            g.quadraticCurveTo(x,1157,x-26,1133);g.stroke();
        }
    }
    // Fine fibres and edge darkening also break up the printed ink.
    for(let i=0;i<19500;i++){
        const x=random()*w,y=random()*h;
        g.fillStyle=random()<.6?'rgba(92,53,30,.13)':'rgba(252,236,195,.24)';
        g.fillRect(x,y,.32+random()*3.4,.32+random()*1.6);
    }
    const wear=g.createRadialGradient(w*.5,h*.48,h*.32,w*.5,h*.48,h*.64);
    wear.addColorStop(0,'rgba(108,66,41,0)');wear.addColorStop(1,'rgba(108,66,41,.34)');
    g.fillStyle=wear;g.fillRect(0,0,w,h);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return new T.MeshStandardMaterial({
        map,roughness:.97,
        emissive:kraft?0x1d100a:0x514738,emissiveMap:map,emissiveIntensity:.22
    });
}

function paper(kind){
    if(!sheets.has(kind))sheets.set(kind,printedSurface(kind));
    return sheets.get(kind);
}
function part(parent,geometry,material,x=0,y=0,z=0){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function roundBlock(group,w,h,d,r,material,x,y,z){
    return part(group,new RoundedBoxGeometry(w,h,d,2,r),material,x,y,z);
}
function bindingTube(group,points,r,material){
    return part(group,new T.TubeGeometry(new T.CatmullRomCurve3(
        points.map(point=>new T.Vector3(...point))),22,r,6),material);
}

function sheetGeometry(progress=0){
    const shape=new T.PlaneGeometry(width,height,12,22);
    bendSheet(shape,progress);
    return shape;
}
function bendSheet(shape,progress){
    const dots=shape.attributes.position,uv=shape.attributes.uv;
    for(let i=0;i<dots.count;i++){
        const x=(uv.getX(i)-.5)*width, down=1-uv.getY(i);
        const length=height*down;
        const curl=down*down*(.008+.019*Math.pow(Math.abs(x)*2/width,3));
        const peel=1.50*progress*down;
        dots.setXYZ(i,x,head-length*Math.cos(peel)-progress*.182,
            faceZ+curl+length*.42*Math.sin(peel));
    }
    dots.needsUpdate=true;shape.computeVertexNormals();shape.computeBoundingSphere();
}

export function tearOffSheet(){
    const page=new T.Group();page.name='1999-12-31 tear-off sheet';
    const geometry=sheetGeometry();
    part(page,geometry,paper('1999'));
    const verso=paper('blank');
    // The same animated surface is visible from the unprinted underside.
    const blank=part(page,geometry,verso,0,0,-.0007);
    verso.side=T.BackSide;
    blank.receiveShadow=false;
    page.userData.peel=progress=>bendSheet(geometry,progress);
    return page;
}

export function almanac(mounted=false){
    const item=new T.Group();item.name='2000 tear-off almanac';
    const clamp=new T.MeshStandardMaterial({color:0x8e391e,roughness:.68,metalness:.26});
    roundBlock(item,.448,.574,.025,.007,board,0,.004,-.010);
    roundBlock(item,.422,.524,.016,.004,edges,0,-.019,.010);
    for(let i=0;i<8;i++){
        const layer=.0012*i;
        roundBlock(item,.399-i%2*.0015,.499,.0022,.001,edges,0,-.018+layer*.16,.018+layer);
    }
    const date=part(item,sheetGeometry(),paper('2000'),0,0,-.004);
    date.name='2000-01-01 Saturday • 己卯年冬月廿五';
    roundBlock(item,.407,.040,.020,.005,clamp,0,.229,.028);
    for(const x of [-.151,.151]){
        part(item,new T.TorusGeometry(.0065,.0019,8,18),eyelet,x,.230,.039);
        bindingTube(item,[[x-.008,.218,.040],[x-.008,.242,.041],[x+.003,.250,.040],
            [x+.010,.238,.037]],.0020,cord);
    }
    for(const side of [1,-1]){
        const hole=part(item,new T.TorusGeometry(.013,.0030,8,26),eyelet,0,.262,side===1?.005:-.0235);
        if(side===-1)hole.rotation.y=Math.PI;
    }
    bindingTube(item,[[-.008,.260,.009],[-.032,.299,.005],[-.023,.332,-.004],
        [.024,.332,-.004],[.034,.298,.002],[.007,.260,.008]],.0036,cord);
    const rear=part(item,new T.PlaneGeometry(.427,.550),paper('back'),0,.003,-.023);
    rear.name='Printed kraft backing';rear.rotation.y=Math.PI;
    if(!mounted){
        const easel=new T.Group();easel.name='Folded kraft easel';
        easel.position.set(0,.026,-.028);item.add(easel);easel.rotation.x=.53;
        roundBlock(easel,.168,.327,.010,.004,cardEdge,0,-.1635,0);
        const inside=part(easel,new T.PlaneGeometry(.165,.322),paper('easel'),0,-.1635,-.006);
        inside.rotation.y=Math.PI;
        roundBlock(easel,.169,.014,.014,.004,board,0,-.328,0);
        bindingTube(item,[[0,-.16,-.023],[0,-.18,-.097],[0,-.197,-.146]],.0049,cord);
        item.rotation.x=-.105;
    }
    return item;
}
