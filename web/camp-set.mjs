import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const pos=(p,name,x=0,y=0,z=0)=>{
    const g=new T.Group(); g.name=name; g.position.set(x,y,z); p.add(g); return g;
};
function piece(p,geometry,material,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material); m.position.set(x,y,z); p.add(m); return m;
}
function line(p,points,r,m){
    const path=new T.CatmullRomCurve3(points.map(a=>vec(...a)));
    return piece(p,new T.TubeGeometry(path,Math.max(4,points.length*2),r,6,false),m);
}
const box=(p,m,x,y,z,w,h,d)=>piece(p,new T.BoxGeometry(w,h,d),m,x,y,z);
const cyl=(p,m,x,y,z,r,h,r2=r)=>piece(p,new T.CylinderGeometry(r,r2,h,32),m,x,y,z);
function ring(p,m,x,y,z,r,t){
    return piece(p,new T.TorusGeometry(r,t,8,32),m,x,y,z);
}
function sheet(p,m,n,k,f){
    const xyz=[],uv=[],idx=[];
    for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
        const u=i/n,v=j/k;xyz.push(...f(u,v));uv.push(u,v);
        const a=j*(n+1)+i;if(i<n&&j<k)idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    return piece(p,g,m);
}
// Keep draw calls bounded by combining rigid pieces within each independently animated frame.
function batch(g){
    for(const c of [...g.children])if(c.isGroup)batch(c);
    const groups=new Map();
    for(const c of [...g.children])if(c.isMesh){
        const list=groups.get(c.material)??[];list.push(c);groups.set(c.material,list);
    }
    for(const [material,list] of groups)if(list.length>1){
        const bits=list.map(c=>{c.updateMatrix();const b=c.geometry.toNonIndexed();b.applyMatrix4(c.matrix);return b;});
        const joined=mergeGeometries(bits);piece(g,joined,material);
        for(const c of list){g.remove(c);c.geometry.dispose();}
        for(const b of bits)b.dispose();
    }
}
function textile(){
    const size=128,data=new Uint8Array(size*size*4),tau=Math.PI*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const i=(y*size+x)*4;
        const yarn=.5+.5*Math.cos(tau*((x>>2)%2?y:x)/4);
        const slub=Math.sin(tau*x/size)*Math.cos(tau*y/size)+.5*Math.cos(tau*(x+2*y)/size);
        const check=x%32<2||y%32<2;
        const shade=Math.round(196+25*yarn+11*slub-(check?32:0)+((x*17+y*23)%9));
        data.set([shade,shade,shade,255],i);
    }
    const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5,4);
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function routePrint(){
    const w=512,h=256,rgba=new Uint8Array(w*h*4);
    const paint=(x,y,c)=>{if(x>=0&&x<w&&y>=0&&y<h) rgba.set([...c,255],4*(y*w+x));};
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const u=x/w,v=y/h;
        const shore=Math.hypot((u-.51+.043*Math.sin(v*10))/.30,(v-.51)/.22);
        const terrain=6*Math.sin(u*9+v*3)+5*Math.cos(v*12-u*2)+2*Math.sin((u+v)*18);
        const route=Math.abs(shore-1.25)<.021 && ((x+y)>>3)%3!==0;
        const c=route?[151,65,43]:shore<.93?[116,155,150]:shore<1?[72,113,107]:
            Math.abs(terrain-Math.round(terrain))<.075?[153,142,110]:
            x%54<1||y%54<1?[175,170,140]:[214,202,164];
        paint(x,y,c);
    }
    const letters=['110101110101110','100100100100111','111100110100111','110101101101110'];
    letters.forEach((bits,j)=>{for(let i=0;i<15;i++)if(bits[i]==='1')for(let a=0;a<4;a++)for(let b=0;b<4;b++)
        paint(26+j*17+(i%3)*4+a,229-Math.floor(i/3)*4-b,[53,76,61]);});
    for(let x=29;x<99;x++)for(let y=18;y<23;y++)paint(x,y,((x-29)>>4)%2?[205,196,160]:[57,77,64]);
    const t=new T.DataTexture(rgba,w,h);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
// Cut the stationary body from the supplied scan. All triangle UVs, normals and
// material groups are inherited. Native switches, steel threads and pistons still move.
function scannedBody(asset,mount,name,band,size,center,orientation){
    const oriented=new T.Group();oriented.add(asset);
    oriented.rotation.set(...orientation);
    oriented.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(oriented),extent=bounds.getSize(new T.Vector3());
    const result=new T.Group();result.name=name+' • original Tripo material';
    const low=bounds.min.y+extent.y*band[0],high=bounds.min.y+extent.y*band[1];
    asset.traverse(o=>{
        if(!o.isMesh || o.isSkinnedMesh || !o.geometry.attributes.uv) return;
        const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
        const p=g.attributes.position,source=g.index?.array;
        const selected=[],sections=[];
        for(const section of g.groups.length?g.groups:[{start:0,count:source?.length??p.count,materialIndex:0}]){
            const start=selected.length;
            for(let i=section.start;i<section.start+section.count;i+=3){
                const a=source?source[i]:i,b=source?source[i+1]:i+1,c=source?source[i+2]:i+2;
                if(Math.min(p.getY(a),p.getY(b),p.getY(c))<low || Math.max(p.getY(a),p.getY(b),p.getY(c))>high)continue;
                selected.push(a,b,c);
            }
            if(selected.length>start)sections.push([start,selected.length-start,section.materialIndex]);
        }
        if(!selected.length){g.dispose();return;}
        g.setIndex(selected);g.clearGroups();for(const section of sections)g.addGroup(...section);
        // compact retained triangles so their own visible bounds drive fitting
        const compact=g.toNonIndexed();g.dispose();
        compact.computeBoundingBox();const mesh=new T.Mesh(compact,o.material);
        mesh.castShadow=mesh.receiveShadow=true;result.add(mesh);
    });
    if(!result.children.length)return false;
    const fit=new T.Box3().setFromObject(result),dims=fit.getSize(new T.Vector3()),mid=fit.getCenter(new T.Vector3());
    if(Math.min(dims.x,dims.y,dims.z)<1e-5){result.traverse(o=>o.geometry?.dispose());return false;}
    result.scale.set(size[0]/dims.x,size[1]/dims.y,size[2]/dims.z);
    result.position.copy(mid.multiply(result.scale).negate()).add(vec(...center));
    for(const child of mount.children)child.visible=false;
    mount.add(result);return true;
}
export function buildBledCamp(root){
    const camp=pos(root,'Bled double-wall tent'), weave=textile();
    const mats=[];
    function mat(color,roughness,metalness=0,cloth=false){
        const m=new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
        if(cloth){m.map=weave;m.bumpMap=weave;m.bumpScale=.0009;}
        mats.push(m);return m;
    }
    const outer=mat(0x806f4d,.85,0,true),inner=mat(0xab9c79,.89,0,true),tape=mat(0x455044,.82,0,true);
    const brass=mat(0xc8a563,.36,.65),metal=mat(0x969995,.32,.78),rubber=mat(0x313735,.78);
    const forest=mat(0x526754,.53,.3),paper=mat(0xc5b590,.9),ink=mat(0x526951,.85);
    const binding=mat(0x655d46,.88,0,true),thread=mat(0xb2a07d,.84),rim=mat(0xaf9d74,.48,.56);
    const cartography=routePrint(),route=mat(0xffffff,.88);route.map=cartography;
    const glass=new T.MeshPhysicalMaterial({color:0xd9e6dc,metalness:.06,roughness:.12,
        transparent:true,opacity:.22,depthWrite:false,side:T.FrontSide,clearcoat:1,clearcoatRoughness:.08});
    mats.push(glass);
    const mantle=mat(0xf5e6b7,.62);mantle.emissive.setHex(0xffab42);
    const enamel=mat(0x3d5043,.47,.27),nickel=mat(0xb6aaa0,.48,.59);
    const sz=128,wearData=new Uint8Array(sz*sz*4);
    for(let y=0;y<sz;y++)for(let x=0;x<sz;x++){
        const salt=((x*53+y*79+(x*y)%107)%23);
        const chatter=Math.sin(x*.16+Math.sin(y*.32)*.9)*.5+.5;
        const rubbed=(y<9||y>118) && chatter>.59;
        const scratch=(x+Math.floor(y*.6))%79===0 && (y%43)<19;
        const level=rubbed?168+salt:scratch?150:219+salt;
        wearData.set([level,level,level,255],(y*sz+x)*4);
    }
    const wear=new T.DataTexture(wearData,sz,sz);wear.magFilter=T.LinearFilter;
    wear.generateMipmaps=true;wear.minFilter=T.LinearMipmapLinearFilter;wear.needsUpdate=true;
    for(const m of [enamel,forest,nickel]){m.map=wear;m.roughnessMap=wear;m.bumpMap=wear;m.bumpScale=.00032;}
    const floor=-.64,front=-.46,back=.96;
    function arch(a,z,layer=0){
        const theta=a*Math.PI;
        return [(1.04+layer)*Math.cos(theta),floor+(1.30+layer)*Math.sin(theta),z];
    }
    for(const layer of [0,.05]){
        const fabric=layer?outer:inner;
        sheet(camp,fabric,36,20,(a,b)=>{
            const z=front+(back-front)*b+layer*.6;
            const sag=-.017*Math.sin(Math.PI*(b*3%1))*Math.sin(Math.PI*a);
            return arch(a,z,layer+sag);
        });
        for(const z of [front+layer*.6,back+layer*.6])
            line(camp,Array.from({length:33},(_,i)=>arch(i/32,z,layer)),.006,tape);
    }
    sheet(camp,inner,32,16,(u,v)=>{
        const [x,y]=arch(u,back);return [x,T.MathUtils.lerp(floor,y,v),back+.012*Math.sin(Math.PI*v)];
    });
    for(const z of [front+.018,.06,.88]){
        line(camp,Array.from({length:35},(_,i)=>arch(i/34,z,-.025)),.009,metal);
        for(const a of [.12,.29,.48,.69,.86]){
            line(camp,[arch(a-.008,z,-.025),arch(a+.008,z,-.025)],.0115,brass);
            const [x,y]=arch(a,z,-.012);
            line(camp,[[x,y,z-.02],[x*.99,y-.007,z],[x,y,z+.02]],.004,rubber);
        }
    }
    // Cut front gores around one aperture. Keep the original bell and bench visible through it.
    const aperture=(side,h)=>side<0 ? -.63+.15*h*h : .84-.17*h*h;
    const sideAt=(h)=>1.04*Math.sqrt(1-((h*.98)/1.30)**2);
    for(const side of [-1,1]){
        const gore=(u,h)=>[T.MathUtils.lerp(aperture(side,h),side*sideAt(h),u),
            floor+h*.98,front+Math.sin(Math.PI*u)*Math.sin(Math.PI*h)*(.008+.021*Math.cos(12*u-9*h)+.009*Math.sin(21*h+u))];
        sheet(camp,side<0?outer:inner,32,36,gore);
        const seam=pos(camp,'Felled front panel seam');
        const stitchPoint=(h,u)=>{const p=gore(u,h);p[2]+=.003;return p;};
        sheet(seam,binding,2,40,(u,h)=>stitchPoint(h,.22+.35*h+.024*u));
        for(let j=0;j<60;j++)for(const edge of [0,.019]){
            const h=j/60;line(seam,[stitchPoint(h,.222+.35*h+edge),stitchPoint(h+.008,.225+.35*h+edge)],.0012,thread);
        }
        line(camp,Array.from({length:23},(_,i)=>gore(0,i/22)),.008,tape);
        const anchor=gore(.73,.15);line(camp,[anchor,[anchor[0]+side*.07,floor+.07,front-.04],[side*.99,floor,front-.12]],.004,brass);
    }
    const yoke=pos(camp,'Reinforced fly header');
    const header=(u,v)=>{
        const x=(u*2-1)*sideAt(1),top=floor+1.30*Math.sqrt(Math.max(0,1-(x/1.04)**2));
        return [x,T.MathUtils.lerp(floor+.98,top,v),front+.018*Math.sin(u*15+v*4)*Math.sin(Math.PI*v)+.009*Math.sin(u*23)*Math.sin(Math.PI*u)];
    };
    sheet(yoke,outer,48,16,header);
    sheet(yoke,binding,48,3,(u,v)=>{const p=header(u,.025+.065*v);p[2]+=.002;return p;});
    // A bathtub floor overlaps both tent skins, including the forward outer hem.
    // The relief mat sits on this continuous opaque underlay.
    const tub=pos(camp,'Sealed bathtub floor and storm skirts');
    sheet(tub,tape,1,1,(u,v)=>[(u-.5)*2.24,floor-.003,front-.25+v*(back-front+.335)]);
    for(const side of [-1,1]){
        sheet(tub,tape,18,3,(u,v)=>[side*(1.096-.063*v),floor-.006+.081*v,front-.045+u*(back-front+.12)]);
        line(tub,[[side*1.033,floor+.072,front-.04],[side*1.033,floor+.073,back+.07]],.0055,binding);
    }
    sheet(camp,tape,40,26,(u,v)=>[(u-.5)*2.08,floor+.004+.007*Math.sin(u*31+v*4)**4+.009*Math.sin(v*16-u*3)**8,front+(back-front)*v]);
    // The left door gathers toward its sewn outer hem as the slider rises.
    const flap=pos(camp,'Gathered storm flap',aperture(-1,0),floor,front+.012);
    const flapPoint=(u,h)=>[-.075+.142*h*h+u*(.302-.09*h),h*.93,.009*Math.sin(u*Math.PI*4)*Math.sin(h*Math.PI)];
    sheet(flap,outer,18,24,flapPoint);
    line(flap,Array.from({length:29},(_,i)=>flapPoint(1,i/28)),.006,tape);
    const zip=pos(camp,'Zipper carriage');
    box(zip,metal,0,0,0,.026,.033,.012);
    ring(zip,brass,0,-.022,.009,.013,.0035).scale.set(.62,1.4,1);
    box(zip,brass,0,-.022,.009,.014,.005,.005);
    for(let i=0;i<70;i++)for(const side of [-1,1]){
        const h=(i+.5+(side<0?.4:0))/71;
        const [x,y,z]=flapPoint(1,h);
        box(flap,side<0?brass:metal,x+side*.0048,y,z+.006,.007,.005,.004);
    }
    const gearMat=pos(camp,'Camp gear on quilted groundsheet',0,floor+.018,-.395);
    const blanket=pos(gearMat,'Folded olive camp blanket',-.24,.002,.15);
    blanket.rotation.y=-.22;
    const edge=(u,v)=>[(u-.5)*.61,.002+.007*Math.sin(u*18+v*2)**4+.008*v**6,(v-.5)*.41];
    sheet(blanket,binding,32,24,edge);
    for(const v of [.006,.985])line(blanket,Array.from({length:20},(_,i)=>edge(i/19,v)),.0028,tape);
    const lamp=pos(gearMat,'Trail lantern',.45,.004,.135);
    const hood=pos(lamp,'Vent hood and bail');
    cyl(lamp,rubber,0,.002,0,.064,.005);
    cyl(lamp,rim,0,.042,0,.063,.004);
    for(let i=0;i<12;i++){
        const a=i*Math.PI/6;box(hood,brass,.053*Math.cos(a),.145,.053*Math.sin(a),.003,.004,.003);
    }
    const turned=(parent,profile,material)=>piece(parent,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64),material);
    const body=pos(lamp,'Spun enamel foot and rolled rims');
    turned(body,[[.058,.003],[.063,.006],[.063,.014],[.06,.017],[.059,.026],[.055,.037],[.048,.045]],enamel);
    for(const [y,r] of [[.007,.063],[.015,.062],[.038,.054]]){
        const lip=ring(body,nickel,0,y,0,r,.00115);lip.rotation.x=Math.PI/2;
    }
    const chimney=pos(lamp,'Clear glass chimney with beaded edges');
    turned(chimney,[[.035,.044],[.040,.047],[.043,.056],[.043,.120],[.040,.132],[.036,.136]],glass);
    for(const y of [.051,.127]){
        const rolled=ring(chimney,glass,0,y,0,.041,.0018);rolled.rotation.x=Math.PI/2;
    }
    const burner=pos(lamp,'Ceramic LED mantle and reflector');
    turned(burner,[[.012,.046],[.018,.048],[.024,.049],[.032,.054],[.037,.062]],nickel);
    cyl(burner,brass,0,.064,0,.014,.017);
    turned(burner,[[.008,.070],[.012,.073],[.013,.087],[.011,.098],[.007,.104],[.003,.105]],mantle);
    for(let i=0;i<5;i++){const band=ring(burner,brass,0,.073+i*.005,0,.0124,.0005);band.rotation.x=Math.PI/2;}
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3;line(burner,[[.016*Math.cos(a),.066,.016*Math.sin(a)],[.015*Math.cos(a),.099,.015*Math.sin(a)],[.006*Math.cos(a),.106,.006*Math.sin(a)]],.001,metal);}
    cyl(hood,metal,0,.144,0,.057,.022,.049);
    cyl(hood,rim,0,.151,0,.050,.007);
    cyl(hood,metal,0,.161,0,.034,.018,.039);
    for(let i=0;i<16;i++){
        const angle=i*Math.PI/8;
        const vent=box(hood,rubber,Math.sin(angle)*.045,.153,Math.cos(angle)*.045,.006,.0035,.012);
        vent.rotation.y=angle;
    }
    for(const x of [-.043,.043])line(lamp,[[x,.039,.018],[x*1.17,.09,.019],[x,.139,.018]],.0032,metal);
    const bail=pos(hood,'Bent wire bail and riveted trunnions');
    const arc=Array.from({length:39},(_,i)=>{const a=Math.PI*i/38;return [.054*Math.cos(a),.144+.081*Math.sin(a),-.010*Math.sin(a)];});
    line(bail,arc,.0032,nickel);
    for(const side of [-1,1]){
        const pivot=cyl(bail,brass,side*.053,.144,0,.007,.009);pivot.rotation.z=Math.PI/2;
        const screw=cyl(bail,nickel,side*.059,.144,0,.004,.002);screw.rotation.z=Math.PI/2;
    }
    const dial=pos(lamp,'Knurled lantern dial',0,.035,.057);
    const knob=cyl(dial,brass,0,0,0,.020,.015);knob.rotation.x=Math.PI/2;
    for(let i=0;i<18;i++){const a=i*Math.PI/9;box(dial,rubber,.018*Math.cos(a),.018*Math.sin(a),.006,.003,.003,.007);}
    box(dial,metal,0,.011,.011,.003,.011,.002);
    const glow=new T.PointLight(0xffa858,0,.98,2);glow.position.y=.10;lamp.add(glow);
    const pocket=pos(gearMat,'Weighted mesh map pocket',-.50,.014,.005);
    pocket.rotation.set(-.16,.37,0);
    const map=pos(pocket,'Accordion trail map',0,.045,0);
    for(let j=0;j<4;j++){
        const leaf=pos(map,'Map fold '+j,(j-1.5)*.035,0,j%2*.008);leaf.rotation.y=(j%2?1:-1)*.23;
        box(leaf,paper,0,.025,0,.036,.115,.002);
        const print=sheet(leaf,route,1,1,(u,v)=>[(u-.5)*.035,.025+(v-.5)*.111,.0014]);
        const coords=print.geometry.attributes.uv;
        for(let i=0;i<coords.count;i++)coords.setX(i,(j+coords.getX(i))/4);
    }
    const caseBack=pos(pocket,'Trail case backing');
    box(caseBack,tape,0,.042,-.009,.182,.083,.013);
    const net=(u,v)=>[(u-.5)*.205,v*.089-.014*Math.sin(Math.PI*u),.014+.027*Math.sin(Math.PI*u)*(1-v*.55)];
    for(let i=-9;i<=9;i++)for(const sign of [-1,1]){
        const points=[];
        for(let j=0;j<=16;j++){const v=j/16,u=i/9+sign*v*.42;if(u>=0&&u<=1)points.push(net(u,v));}
        if(points.length>1)line(pocket,points,.0016,tape);
    }
    line(pocket,Array.from({length:13},(_,i)=>net(i/12,1)),.0045,rubber);
    const flask=pos(gearMat,'Vacuum flask',-.265,.016,.259);

    cyl(flask,rubber,0,.002,0,.040,.006);
    cyl(flask,rim,0,.153,0,.0395,.003);
    const bottle=pos(flask,'Insulated steel bottle body');
    cyl(bottle,forest,0,.085,0,.039,.17);cyl(flask,metal,0,.009,0,.04,.012);
    cyl(flask,brass,0,.178,0,.026,.025,.036);
    const neck=Array.from({length:61},(_,i)=>{const a=i*Math.PI/10;return [.025*Math.cos(a),.181+i*.00017,.025*Math.sin(a)];});
    line(flask,neck,.00145,nickel);
    const cap=pos(flask,'Threaded vacuum cap',0,.196,0);
    cyl(cap,metal,0,0,0,.031,.032);
    for(let i=0;i<24;i++){let a=i*Math.PI/12;cyl(cap,rubber,.031*Math.cos(a),0,.031*Math.sin(a),.0012,.021);}
    const steam=pos(flask,'Warm flask vapour',0,.194,0);
    const mist=mat(0xe6ded0,1);mist.transparent=true;mist.opacity=.23;mist.depthWrite=false;
    for(let i=0;i<3;i++)line(steam,[[i*.005,0,0],[.008-i*.008,.029,.002],[i*.009-.008,.055,.003]],.0017,mist);
    const pump=pos(gearMat,'Compact bicycle pump',.12,.035,-.012);
    const cradle=pos(gearMat,'Angled pump straps',.12,0,-.012);cradle.rotation.y=-.72;
    for(const x of [-.055,.045]){
        const foot=pos(cradle,'Sewn pump cradle',x,.004,0);
        box(foot,tape,0,.007,0,.019,.014,.043);
        for(const z of [-.018,.018])box(foot,binding,0,.018,z,.020,.019,.009);
    }
    pump.rotation.order='YXZ';pump.rotation.y=-.72;pump.rotation.z=-Math.PI/2;
    const barrel=pos(pump,'Pump barrel');
    cyl(barrel,nickel,0,0,0,.017,.131);cyl(pump,rubber,0,-.069,0,.020,.021);
    const piston=pos(pump,'Pump piston',0,.112,0);
    const grip=pos(piston,'T handle');
    cyl(piston,metal,0,-.027,0,.006,.095);cyl(grip,rubber,0,.021,0,.025,.031);
    for(let i=0;i<4;i++)cyl(grip,forest,0,.012+i*.006,0,.0258,.002);
    const hose=pos(pump,'Hose crimp and hex valve chuck');
    line(hose,[[.012,-.071,0],[.033,-.086,.004],[.049,-.078,.013],[.052,-.042,.022],[.042,-.018,.024]],.0038,rubber);
    const valve=pos(hose,'Threaded valve socket',.042,-.018,.024);valve.rotation.z=.35;
    piece(valve,new T.CylinderGeometry(.007,.007,.013,6),brass);
    cyl(valve,nickel,0,.011,0,.005,.011);
    for(let i=0;i<4;i++)cyl(valve,brass,0,.009+i*.002,0,.0057,.0009);
    cyl(valve,rubber,0,.017,0,.0037,.001);
    const matFold=pos(camp,'Folded sleeping mat with bound welt',-.54,floor+.025,-.25);
    const matFace=(u,v)=>[(u-.5)*.36,.017+.007*Math.cos(u*30)+.023*Math.exp(-((u-.76)**2)/.006),v*.5];
    sheet(matFold,inner,40,20,matFace);
    for(const v of [0,.99])line(matFold,Array.from({length:33},(_,i)=>matFace(i/32,v)),.005,binding);
    for(const u of [.12,.88])line(matFold,[matFace(u,0),matFace(u,.49),matFace(u,1)],.0025,tape);
    const extras=[];
    function control(id,part,gesture,point,axis,radius,travel,pointerAxis,sound,apply,extra={}){
        const step=a=>apply(T.MathUtils.clamp(a,0,1));
        extras.push({id:'bled-'+id,part,hand:{gesture,point,axis,radius,travel,...extra},pointerAxis,sound,
            step,finish:()=>step(1),reset:()=>step(0)});
        step(0);
    }
    control('zipper',zip,'grip',[0,-.022,.009],[0,-1,0],.043,.16,[0,-1],'zipper',closed=>{
        const a=1-closed;
        flap.scale.x=1-a*.73;const [x,y,z]=flapPoint(1,.43+.47*a);
        zip.position.set(flap.position.x+x*flap.scale.x,floor+y,flap.position.z+z+.009);
    });
    control('lantern',dial,'turn',[0,.011,.011],[0,0,1],.039,.65,[1,0],'lantern-click',a=>{
        dial.rotation.z=-a*1.42;mantle.emissiveIntensity=.38+2.4*a;glow.intensity=.012+.53*a;
    });
    let pocketMapSeat=.045,mapProgress=0;
    control('trail-map',map,'grip',[0,.075,.005],[0,1,0],.046,.095,[0,1],'map-rustle',a=>{
        mapProgress=a;map.position.y=pocketMapSeat+a*.088;map.rotation.x=-a*.19;
    });
    control('flask',cap,'turn',[.02,.006,.02],[0,1,0],.042,.75,[1,0],'flask-twist',a=>{
        cap.rotation.y=a*2.4;cap.position.set(a*a*.048,.196+a*.027,0);steam.visible=a>.5;
    });
    control('pump',piston,'grip',[0,.021,0],[0,-1,0],.038,.046,[0,-1],'pump-hiss',a=>{
        piston.position.y=.112-a*.046;
    });
    batch(camp);
    let disposed=false;
    async function fitCandidates(load){
        // The delivered GLBs use Y-up, except the pump whose axis points towards +Z.
        // The case mouth faces +X and its loose strap projects behind it.
        const upright=[0,0,0],pumpAxis=[-Math.PI/2,0,0],faceForward=[0,-Math.PI/2,0];
        const jobs=[
            ['camp-lantern-tripo',faceForward,[
                [body,[0,.235],[.122,.049,.122],[0,.025,0]],
                [hood,[.558,1],[.114,.103,.114],[0,.1815,0]]]],
            ['camp-flask-tripo',upright,[
                [bottle,[0,.804],[.079,.182,.079],[0,.092,0]],
                [cap,[.807,1],[.045,.040,.044],[0,.003,0]]]],
            ['camp-pump-tripo',pumpAxis,[
                [barrel,[.10,.73],[.041,.149,.026],[0,-.002,0]],
                [grip,[.849,1],[.063,.037,.042],[0,.022,0]]]],
            ['camp-map-case-tripo',faceForward,[
                [caseBack,[0,.765],[.164,.148,.091],[0,.077,-.038]]]]
        ];
        await Promise.all(jobs.map(async([name,orientation,parts])=>{
            try{
                const asset=await load(name);if(disposed)return;
                for(const [mount,band,size,center] of parts)
                    scannedBody(asset.clone(true),mount,name,band,size,center,orientation);
                // At rest the native folded paper projects above the scanned case mouth.
                if(name==='camp-map-case-tripo' && caseBack.children.some(c=>c.name.includes('original Tripo')))
                    {pocketMapSeat=.089;map.position.y=pocketMapSeat+mapProgress*.088;}
            }
            catch(error){console.info('Bled optional camp model unavailable',name,error?.message??'');}
        }));
    }
    return {shelter:camp,extras,fitCandidates,dispose(){disposed=true;camp.traverse(o=>o.geometry?.dispose());for(const m of mats)m.dispose();wear.dispose();cartography.dispose();weave.dispose();camp.removeFromParent();}};
}
