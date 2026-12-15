import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {materialFiles} from '/memory-foregrounds.mjs';

function material(color, options={}) {
    return new T.MeshStandardMaterial({color, roughness:.65, ...options});
}

function mesh(parent, geometry, finish, x=0, y=0, z=0) {
    const object = new T.Mesh(geometry, finish);
    object.position.set(x,y,z);
    object.castShadow = object.receiveShadow = true;
    parent.add(object);
    return object;
}

function box(parent, width, height, depth, finish, x, y, z, edge=.016) {
    return mesh(parent, new RoundedBoxGeometry(width,height,depth,2,edge), finish,x,y,z);
}

function lathe(parent, points, finish, x=0, y=0, z=0) {
    return mesh(parent,new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),64),finish,x,y,z);
}

function curve(parent, points, radius, finish) {
    const path = new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    return mesh(parent,new T.TubeGeometry(path,30,radius,9,false),finish);
}

function texture(width,height,paint){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    paint(canvas.getContext('2d'),width,height);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return map;
}

function stitches(parent,width,depth,y,thread){
    const lengths=[Math.round(width/.043),Math.round(depth/.043)];
    const sewn=new T.InstancedMesh(new T.BoxGeometry(.025,.006,.007),thread,2*(lengths[0]+lengths[1]));
    const knot=new T.Object3D();
    let index=0;
    for(const edge of [-1,1]){
        for(let i=0;i<lengths[0];i++){
            knot.position.set(width*((i+.5)/lengths[0]-.5),y,edge*depth/2);
            knot.rotation.y=edge*.19;knot.updateMatrix();sewn.setMatrixAt(index++,knot.matrix);
        }
        for(let i=0;i<lengths[1];i++){
            knot.position.set(edge*width/2,y,depth*((i+.5)/lengths[1]-.5));
            knot.rotation.y=Math.PI/2+edge*.19;knot.updateMatrix();sewn.setMatrixAt(index++,knot.matrix);
        }
    }
    sewn.receiveShadow=true;parent.add(sewn);
}

function analogAlbum(parent,leather,paper,brass,thread){
    const album=new T.Group();
    album.position.set(-1.71,.978,.51);album.rotation.y=.26;
    album.name='Clothbound album with underset pages and a loose letter';parent.add(album);
    box(album,.97,.041,.72,leather,0,.021,0,.021);
    box(album,.94,.102,.68,paper,0,.083,0,.013);
    for(let i=0;i<14;i++){
        box(album,.935,.0018,.681,i%3*.0009,.040+i*.007,0,.0007);
    }
    box(album,.082,.144,.727,leather,-.451,.075,.002,.026);
    const cover=new T.Group();
    cover.position.set(-.454,.140,0);cover.rotation.z=.075;album.add(cover);
    box(cover,.94,.032,.72,leather,.455,.016,0,.016);
    const seam=new T.Group();seam.position.x=.455;cover.add(seam);
    stitches(seam,.857,.637,.035,thread);
    const corner=new T.MeshStandardMaterial({color:0xa17b49,roughness:.42,metalness:.64});
    for(const z of [-.32,.32]){
        box(cover,.075,.007,.019,corner,.895,.037,z,.003);
        box(cover,.018,.007,.061,corner,.925,.037,z*.95,.003);
    }
    const ribbon=box(album,.067,.006,.31,material(0x79372b,{roughness:.91}),.118,.108,.375,.002);
    ribbon.rotation.x=.089;ribbon.rotation.y=-.23;

    const note=box(parent,.34,.016,.233,paper,-1.52,1.000,.999,.006);
    note.rotation.y=-.23;
    const crease=new T.MeshStandardMaterial({color:0x9b7755,roughness:.94});
    const fold=box(parent,.321,.003,.007,crease,-1.52,1.010,1.000,.001);
    fold.rotation.y=-.23;
    const wax=mesh(parent,new T.CylinderGeometry(.029,.033,.006,24),material(0x75332b),-1.548,1.013,.955);
    wax.rotation.x=.025;
    const bookmark=box(album,.034,.006,.241,brass,-.062,.147,-.259,.003);
    bookmark.rotation.y=.17;
}

function readingGlasses(parent,brass,leather){
    const caseShell=new T.Group();
    caseShell.position.set(1.77,.978,.787);caseShell.rotation.y=-.29;
    parent.add(caseShell);
    const caseTrim=material(0x4b2822,{roughness:.74});
    box(caseShell,.64,.067,.237,leather,0,.034,0,.032);
    box(caseShell,.61,.011,.221,caseTrim,0,.064,0,.005);
    const glasses=new T.Group();
    glasses.position.set(-.011,.086,-.007);glasses.rotation.y=.13;
    glasses.name='Folded brass reading glasses';caseShell.add(glasses);
    const rim=material(0x815636,{roughness:.38,metalness:.66});
    const lens=new T.MeshPhysicalMaterial({color:0xc6d9d4,transparent:true,opacity:.15,
        roughness:.12,metalness:.18,depthWrite:false,clearcoat:.75,side:T.DoubleSide});
    for(const side of [-1,1]){
        const frame=mesh(glasses,new T.TorusGeometry(.081,.0086,10,38),rim,side*.100,0,0);
        frame.rotation.x=Math.PI/2;frame.scale.set(1.05,.78,1);
        const glass=mesh(glasses,new T.CircleGeometry(.074,40),lens,side*.100,.002,0);
        glass.rotation.x=-Math.PI/2;glass.scale.set(1.11,.79,1);
        glass.castShadow=false;
        box(glasses,.027,.020,.023,brass,side*.190,0,.004,.004);
        curve(glasses,[[side*.194,-.003,.006],[side*.165,-.006,-.033],
            [side*.010,-.010,-.069],[-side*.124,-.008,-.025]],.0062,rim);
    }
    curve(glasses,[[-.023,0,-.014],[0,.007,-.023],[.023,0,-.014]],.008,rim);
}

function ceramicGlaze(){
    return texture(512,512,(ctx,w,h)=>{
        const wash=ctx.createLinearGradient(0,h*.99,0,h*.07);
        wash.addColorStop(0,'#5d7370');wash.addColorStop(.26,'#8ca88e');
        wash.addColorStop(.64,'#bdcbb1');wash.addColorStop(1,'#d7d7b7');
        ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
        let seed=4322;
        for(let i=0;i<21000;i++){
            seed=(Math.imul(1664525,seed)+1013904223)>>>0;
            ctx.fillStyle=i%4===0?'#f7e5be23':'#22463d19';
            ctx.fillRect(seed%w,(seed>>>13)%h,1+i%2,1);
        }
    });
}

function landingLight(){
    const map=texture(128,128,(ctx,w,h)=>{
        const pool=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
        pool.addColorStop(0,'#9ae0eac4');pool.addColorStop(.44,'#91d1dc55');
        pool.addColorStop(1,'#78b6d000');ctx.fillStyle=pool;ctx.fillRect(0,0,w,h);
    });
    return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        opacity:0,toneMapped:false});
}

// The folds share the glass tray's coordinate system, including its MR scale.
const trayCutouts={
    shanghai:[
        [[0,.10],[.10,.12],[.17,.38],[.28,.21],[.37,.26],[.46,.54],[.56,.33],[.63,.30],[.73,.48],[.89,.20],[1,.21]],
        [[0,.11],[.14,.13],[.14,.26],[.20,.35],[.25,.25],[.25,.12],[.64,.11],[.64,.22],[.72,.31],[.81,.22],[.81,.10],[1,.09]]],
    beijing:[
        [[0,.18],[.13,.34],[.25,.30],[.41,.66],[.53,.39],[.62,.44],[.75,.29],[.88,.43],[1,.28]],
        [[0,.15],[.22,.22],[.22,.40],[.25,.40],[.25,.34],[.28,.34],[.28,.40],[.31,.40],[.31,.21],[.57,.19],[.76,.29],[.76,.45],[.80,.45],[.80,.39],[.83,.39],[.83,.45],[.86,.45],[.86,.26],[1,.22]]],
    bled:[
        [[0,.20],[.12,.34],[.26,.29],[.42,.57],[.49,.48],[.61,.62],[.76,.34],[.87,.42],[1,.23]],
        [[0,.08],[.26,.08],[.37,.14],[.43,.20],[.45,.20],[.45,.33],[.48,.50],[.51,.33],[.51,.22],[.57,.27],[.64,.19],[.69,.12],[.80,.08],[1,.07]]],
    kamakura:[
        [[0,.22],[.11,.33],[.23,.34],[.32,.48],[.43,.53],[.57,.46],[.70,.41],[.80,.33],[.91,.32],[1,.24]],
        [[0,.09],[.14,.12],[.14,.26],[.17,.26],[.17,.15],[.47,.18],[.47,.37],[.43,.37],[.43,.40],[.54,.40],[.54,.37],[.50,.37],[.50,.19],[.77,.22],[.77,.35],[.80,.35],[.80,.23],[1,.25]]]
};
function trayDiorama(dock,map){
    const folds=new T.Group();folds.name='Desk tray paper diorama';folds.visible=false;
    folds.position.set(-.075,.069,-.01);dock.add(folds);
    const cardMaterial=new T.MeshBasicMaterial({map,color:0xe2d4bc,side:T.DoubleSide,toneMapped:false});
    const card=mesh(folds,new T.PlaneGeometry(.70,.31),cardMaterial,0,.155,-.20);
    card.name='Diorama photograph';card.castShadow=card.receiveShadow=false;
    const layers=new Map();
    for(const [id,profiles] of Object.entries(trayCutouts)){
        const group=new T.Group();group.visible=false;folds.add(group);layers.set(id,group);
        profiles.forEach((profile,index)=>{
            const shape=new T.Shape();shape.moveTo(-.38,0);
            for(const [x,y] of profile)shape.lineTo((x-.5)*.76,y*.32);
            shape.lineTo(.38,0);shape.closePath();
            const finish=new T.MeshStandardMaterial({color:index?0x70644e:0x81918a,roughness:.94,side:T.DoubleSide});
            const layer=mesh(group,new T.ShapeGeometry(shape),finish,0,.002,index?.15:-.015);
            layer.name=id+(index?' near silhouette':' far silhouette');layer.castShadow=false;
        });
    }
    let current=null;
    return (entry,amount)=>{
        const next=amount>.015?layers.get(entry?.id):null;
        if(current!==next){if(current)current.visible=false;if(next)next.visible=true;current=next}
        folds.visible=Boolean(next);
        if(next)folds.scale.y=amount;
    };
}

function printLanding(dock){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=530;
    const ctx=canvas.getContext('2d');
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const ink=new T.MeshStandardMaterial({map,roughness:.85,transparent:true,depthWrite:false});
    const print=mesh(dock,new T.PlaneGeometry(.89,.615),ink);
    print.name='Landed memory photograph';
    print.castShadow=false;print.visible=false;
    let current=null,imageEntry=null;
    const preview=trayDiorama(dock,map),pictures=new Map();
    function paint(entry,source){
        const w=canvas.width,h=canvas.height;
        ctx.fillStyle='#eee5d0';ctx.fillRect(0,0,w,h);
        ctx.fillStyle='#364748';ctx.fillRect(19,19,w-38,h-91);
        if(source){
            const atlas=!(entry.artwork||entry.poster||entry.id==='future');
            const sw=source.width/(atlas?3:1),sh=source.height/(atlas?2:1);
            const left=atlas?(entry.icon?.[0]??0)*sw:0;
            const top=atlas?(entry.icon?.[1]??0)*sh:0;
            const aspect=(w-38)/(h-91);
            const cropW=Math.min(sw,sh*aspect),cropH=Math.min(sh,sw/aspect);
            ctx.drawImage(source,left+(sw-cropW)/2,top+(sh-cropH)/2,cropW,cropH,19,19,w-38,h-91);
        }
        ctx.fillStyle='#735847';ctx.font='400 27px "Songti SC", "SimSun", serif';
        ctx.fillText(entry.year+'   '+entry.place,24,h-25);
        map.needsUpdate=true;
    }
    function artPath(entry){return entry.artwork??entry.poster??(entry.id==='future'?'/tokyo-2048-skyline.webp':'/memory-icons.webp')}
    function prepare(entry){
        if(imageEntry===entry)return;
        imageEntry=entry;
        const path=artPath(entry);
        let source=pictures.get(path);
        if(!source){
            source=new Image();
            pictures.set(path,source);
            source.addEventListener('load',()=>{if(imageEntry&&pictures.get(artPath(imageEntry))===source)paint(imageEntry,source)},{once:true});
            source.src=path;
        }
        paint(entry,source.complete&&source.naturalWidth?source:null);
    }
    return {
        preview(entry,amount){
            if(entry&&amount>.015)prepare(entry);
            preview(entry,amount);
        },
        begin(entry){
            preview(null,0);prepare(entry);current=entry;
            print.visible=true;ink.opacity=1;
        },
        clear(){current=null;print.visible=false;preview(null,0)},
        update(seconds,progress){
            if(!current)return;
            const seated=T.MathUtils.smoothstep(seconds,0,.42);
            const settle=Math.sin(Math.PI*seated)*(1-seated);
            print.position.set(.023*(1-seated),.072+.19*(1-seated)+.010*settle,.106*(1-seated));
            print.rotation.set(-Math.PI/2+.43*(1-seated),.03*(1-seated),-.055+.063*settle);
            ink.opacity=1-T.MathUtils.smoothstep(progress,.036,.22);
            print.visible=ink.opacity>.008;
        }
    };
}

function cup(parent, ceramic, brass, liquid, x, y, z) {
    const unit=new T.Group();
    unit.position.set(x,y,z);
    unit.rotation.y=.52;
    parent.add(unit);
    const saucer=lathe(unit,[[0,0],[.19,0],[.23,.014],[.24,.025],[.22,.038],[.143,.029],[0,.024]],ceramic);
    saucer.receiveShadow=true;
    lathe(unit,[[.07,.03],[.098,.03],[.123,.05],[.151,.13],[.157,.217],[.154,.231],[.145,.231],[.14,.215],[.128,.136],[.107,.072],[.067,.056],[0,.056]],ceramic);
    lathe(unit,[[.152,.216],[.155,.22],[.154,.225],[.149,.225]],brass);
    mesh(unit,new T.CylinderGeometry(.14,.14,.009,64),liquid,0,.187,0).castShadow=false;
    curve(unit,[[.144,.196,.007],[.215,.206,.003],[.242,.159,0],[.212,.088,0],[.118,.078,0]], .018, ceramic);
    return unit;
}

function cupSteam(cup){
    const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
    const context=canvas.getContext('2d');
    const mist=context.createRadialGradient(35,29,2,32,32,29);
    mist.addColorStop(0,'rgba(245,235,212,0.82)');
    mist.addColorStop(.52,'rgba(238,230,215,0.28)');
    mist.addColorStop(1,'rgba(238,230,215,0)');
    context.fillStyle=mist;context.fillRect(0,0,64,64);
    const texture=new T.CanvasTexture(canvas), wisps=[];
    for(let i=0;i<3;i++){
        const wisp=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
        cup.add(wisp);wisps.push(wisp);
    }
    return time=>{
        for(let i=0;i<wisps.length;i++){
            const wisp=wisps[i], rise=(time*.23+i/3)%1;
            wisp.position.set(Math.sin(time*.85+i)*rise*.072,.23+rise*.38,.019);
            wisp.scale.set(.067+rise*.14,.155+rise*.13,1);
            wisp.material.opacity=Math.sin(rise*Math.PI)*.21;
        }
    };
}

function clock(parent, brass, deep, paper) {
    const unit = new T.Group();
    unit.position.set(-1.72,1.317,-.52);
    unit.rotation.y=.22;
    parent.add(unit);
    box(unit,.58,.44,.19,deep,0,-.12,0,.06);
    mesh(unit,new T.CylinderGeometry(.227,.227,.044,72),brass,0,0,.105).rotation.x=Math.PI/2;
    mesh(unit,new T.CircleGeometry(.201,72),paper,0,0,.132);
    const indices=new T.InstancedMesh(new T.BoxGeometry(1,1,1),deep,60);
    const mark=new T.Object3D();
    for(let i=0;i<60;i++){
        const a=i*Math.PI/30,r=i%5===0?.171:.183;
        mark.position.set(Math.sin(a)*r,Math.cos(a)*r,.136);
        mark.scale.set(i%5===0?.009:.004,i%5===0?.022:.01,.004);mark.rotation.z=-a;
        mark.updateMatrix();indices.setMatrixAt(i,mark.matrix);
    }
    unit.add(indices);
    box(unit,.012,.11,.006,deep,-.025,.038,.14,.003).rotation.z=.55;
    box(unit,.008,.165,.006,brass,.068,-.035,.143,.002).rotation.z=-2.05;
    mesh(unit,new T.SphereGeometry(.013,18,10),brass,0,0,.145);
    const sweep=new T.Group();sweep.position.z=.143;unit.add(sweep);
    box(sweep,.004,.176,.003,material(0x9b4e37),0,.063,0,.001);
    return time=>{sweep.rotation.z=-Math.floor(time)*Math.PI/30};
}

export async function buildDesk(scene, camera) {
    const [timber,hide]=await Promise.all([
        materialFiles('desk-walnut',0xc3a58b,.64,.45),
        materialFiles('desk-leather',0x96694a,.82,.49)
    ]);
    const room = new T.Group();
    scene.add(room);
    const walnut=timber.material,leather=hide.material;
    const binding=leather.clone();
    binding.color.setHex(0x71503b);binding.roughnessMap=null;binding.roughness=.94;
    const dark=material(0x201b1a,{roughness:.65});
    const brass=material(0xaa804f,{metalness:.77,roughness:.39});
    const oxidized=material(0x74614d,{metalness:.63,roughness:.49});
    const ivory=material(0xdaceaf,{roughness:.79});
    const thread=material(0xbb9771,{roughness:.92});
    const shelfPad=material(0x6b5041,{map:leather.map,normalMap:leather.normalMap,roughness:.91});
    const ceramic=new T.MeshPhysicalMaterial({color:0xd9e4d4,map:ceramicGlaze(),
        roughness:.29,clearcoat:.66,clearcoatRoughness:.31});
    const tea=new T.MeshPhysicalMaterial({color:0x6b3519,roughness:.17,clearcoat:.8});
    scene.background=null;
    scene.environmentIntensity=.64;

    const tabletop=box(room,6.55,.175,3.08,walnut,0,.89,.18,.053);
    box(room,6.30,.032,2.97,oxidized,0,.804,.18,.015);
    box(room,6.32,.20,2.89,walnut,0,.68,.18,.033);
    for(const x of [-1.65,1.65]){
        box(room,1.49,.141,.029,walnut,x,.678,1.633,.012);
        box(room,.151,.054,.014,oxidized,x,.678,1.658,.005);
        curve(room,[[x-.064,.674,1.666],[x-.044,.664,1.704],
            [x+.044,.664,1.704],[x+.064,.674,1.666]],.009,brass);
    }
    for(const x of [-2.81,2.81])for(const z of [-1.05,1.42]){
        box(room,.17,.64,.17,walnut,x,.33,z,.049);
        box(room,.18,.075,.18,brass,x,.052,z,.019);
    }
    const blotter=new T.Group();
    blotter.position.set(0,.989,.12);room.add(blotter);
    box(blotter,2.38,.026,1.47,leather,0,0,0,.012);
    stitches(blotter,2.24,1.33,.014,thread);
    box(room,5.78,.044,.395,walnut,0,1.006,1.25,.022);
    box(room,5.69,.012,.016,oxidized,0,1.024,1.44,.005);
    const pads=new Map();
    for(const [index,[id,year]] of [['shanghai','2000'],['beijing','2008'],['bled','2018'],['kamakura','2026']].entries()){
        const x=-1.26+.72*index,finish=shelfPad.clone();
        const inset=box(room,.59,.010,.341,finish,x,1.031,1.246,.004);
        inset.name='Souvenir pad '+id;inset.receiveShadow=true;
        const stamp=texture(320,96,(ctx,w,h)=>{
            const metal=ctx.createLinearGradient(0,0,w,h);
            ['#936233','#e7c988','#c3955e','#f4dfa2','#996237'].forEach((color,i)=>metal.addColorStop(i/4,color));
            ctx.fillStyle=metal;ctx.fillRect(0,0,w,h);
            ctx.strokeStyle='#704826';ctx.lineWidth=3;ctx.strokeRect(7,7,w-14,h-14);
            ctx.fillStyle='#35271d';
            for(const x of [29,w-29]){
                ctx.beginPath();ctx.arc(x,h/2,8,0,Math.PI*2);ctx.fill();
                ctx.strokeStyle='#e8ce94';ctx.beginPath();ctx.moveTo(x-5,h/2+4);ctx.lineTo(x+5,h/2-4);ctx.stroke();
            }
            ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 64px Georgia';ctx.fillText(year,w/2,h/2);
        });
        const rim=box(room,.209,.067,.013,oxidized,x,1.006,1.452,.006);
        rim.castShadow=false;
        const plate=mesh(room,new T.PlaneGeometry(.193,.055),new T.MeshBasicMaterial({map:stamp,toneMapped:false}),x,1.006,1.460);
        plate.castShadow=false;
        finish.emissive.setHex(0xd4a158);finish.emissiveIntensity=0;
        pads.set(id,{inset,home:new T.Vector3(x,1.036,1.246)});
    }
    let glintPad=null,glintAt=0;

    const dock=new T.Group();
    dock.position.set(0,1.067,-.21);
    room.add(dock);
    box(dock,1.42,.084,.91,dark,0,-.018,0,.027);
    box(dock,1.34,.032,.81,oxidized,0,.027,0,.014);
    const glass=new T.MeshPhysicalMaterial({color:0x243d40,roughness:.34,metalness:.34,
        clearcoat:.74,clearcoatRoughness:.31,emissive:0x366675,emissiveIntensity:.066});
    box(dock,1.23,.026,.69,glass,0,.049,0,.012);
    const tracingLight=new T.MeshStandardMaterial({color:0x698a87,emissive:0x62becf,
        emissiveIntensity:.14,roughness:.52,metalness:.18});
    for(const x of [-.617,.617])for(const z of [-.337,.337]){
        box(dock,.009,.006,.107,tracingLight,x,.066,z-Math.sign(z)*.04,.003);
        box(dock,.097,.006,.009,tracingLight,x-Math.sign(x)*.046,.066,z,.003);
        const screw=mesh(dock,new T.CylinderGeometry(.011,.013,.005,16),brass,x*1.054,.047,z*1.102);
        screw.rotation.y=x*z;
    }
    const glow=mesh(dock,new T.PlaneGeometry(1.29,.80),landingLight(),0,.066,0);
    glow.rotation.x=-Math.PI/2;glow.castShadow=glow.receiveShadow=false;

    const cups=cup(room,ceramic,brass,tea,1.72,1.005,.235);
    const coaster=box(room,.56,.029,.49,walnut,1.72,.990,.235,.014);
    coaster.rotation.y=.22;
    const animateSteam=cupSteam(cups);
    const spoon=material(0xc6c6b7,{metalness:.83,roughness:.31});
    curve(cups,[[.13,.032,.171],[.178,.035,.202],[.245,.034,.211]],.008,spoon);
    const bowl=mesh(cups,new T.SphereGeometry(.053,26,15),spoon,.282,.041,.213);
    bowl.scale.set(1,.19,.54);
    analogAlbum(room,binding,ivory,brass,thread);
    readingGlasses(room,brass,binding);
    const pen=new T.Group();pen.position.set(-1.43,1.019,-.012);pen.rotation.y=-.27;room.add(pen);
    mesh(pen,new T.CylinderGeometry(.017,.021,.41,24),dark).rotation.z=Math.PI/2;
    mesh(pen,new T.CylinderGeometry(.021,.022,.021,20),brass,.101,0,0).rotation.z=Math.PI/2;
    mesh(pen,new T.ConeGeometry(.016,.059,20),brass,-.228,0,0).rotation.z=Math.PI/2;
    const sweepClock=clock(room,brass,dark,ivory);
    const photograph=printLanding(dock);

    const lamp=new T.Group();lamp.position.set(-2.45,1.0,-.58);room.add(lamp);
    lathe(lamp,[[0,0],[.24,0],[.25,.035],[.205,.060],[.095,.069],[.061,.156],[.05,.79],[.061,.88],[.1,.923],[0,.923]],brass);
    const shade=new T.MeshPhysicalMaterial({color:0x1d6551,roughness:.26,clearcoat:.48,emissive:0x184a35,emissiveIntensity:.3,side:T.DoubleSide});
    lathe(lamp,[[.34,.85],[.323,.89],[.263,1.08],[.196,1.15],[.087,1.19],[.021,1.17]],shade);
    // Turned collar, rolled shade edge and foot share the existing brass finish.
    lathe(lamp,[[.052,.176],[.075,.18],[.075,.194],[.061,.20],[.061,.215],[.068,.218],[.068,.226],[.05,.231]],brass);
    lathe(lamp,[[.334,.847],[.341,.841],[.347,.846],[.347,.854],[.337,.864]],brass);
    lathe(lamp,[[.245,.016],[.253,.018],[.253,.027],[.246,.032]],oxidized);
    const warm=new T.PointLight(0xffc281,14.2,5.4,2);
    warm.position.set(0,.855,.07);lamp.add(warm);
    const bulb=new T.MeshBasicMaterial({color:0xffe4b6});
    mesh(lamp,new T.SphereGeometry(.066,24,16),bulb,0,.919,0).castShadow=false;
    curve(lamp,[[.24,.87,.03],[.269,.766,.05],[.277,.648,.055]],.006,brass);
    mesh(lamp,new T.SphereGeometry(.02,16,12),brass,.277,.638,.055);

    const cool=new T.DirectionalLight(0xc4dcff,1.18);
    cool.position.set(1.4,4.1,-3.2);
    cool.castShadow=true;
    cool.shadow.mapSize.set(1024,1024);
    cool.shadow.camera.left=-4;cool.shadow.camera.right=4;
    cool.shadow.camera.top=3.1;cool.shadow.camera.bottom=-3;
    cool.shadow.bias=-.0006;
    scene.add(cool);
    const fill=new T.HemisphereLight(0xd7e4f0,0x6a4c3d,.93);
    scene.add(fill);
    const home=new T.Vector3(0,2.67,4.54);
    const target=new T.Vector3(0,1.42,-.21);
    camera.position.copy(home);camera.lookAt(target);camera.updateMatrixWorld();
    let lightOn=true;
    return {
        group:room,pads,tabletop,
        lightPad(id){
            if(glintPad)glintPad.inset.material.emissiveIntensity=0;
            glintPad=pads.get(id);glintAt=performance.now()/1000;
        },
        center:new T.Vector3(0,1.127,-.21),
        riftCenter:new T.Vector3(0,1.26,-.29),
        radius:.66,
        photograph,
        lamp,
        switchLamp(){
            lightOn=!lightOn;
            shade.emissiveIntensity=lightOn?.3:0;
        },
        update(time, pointer, focus, opening, dropTime){
            if(glintPad){
                const u=T.MathUtils.clamp((time-glintAt)/1.2,0,1);
                glintPad.inset.material.emissiveIntensity=.29*Math.sin(Math.PI*u)**2;
                if(u>=1)glintPad=null;
            }
            animateSteam(time);
            sweepClock(time);
            photograph.update(dropTime,opening);
            const size=room.scale.x;
            warm.intensity=lightOn?14.2*size*size:0;
            warm.distance=5.4*size;
            glass.emissiveIntensity=.066+focus*.27+opening*.36;
            tracingLight.emissiveIntensity=.095+focus*.85+opening*.82;
            glow.material.opacity=(.04+Math.max(focus*.51,opening*.39))*(.87+.13*Math.sin(time*2.4));


        }
    };
}
