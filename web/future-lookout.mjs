import * as T from 'three';
import {buildRooftopObjects} from '/tokyo-rooftop.mjs';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const tau=2*Math.PI;
const steel=(color,roughness=.41,metalness=.48)=>new T.MeshStandardMaterial({color,roughness,metalness});
const lumens=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const hashGLSL=`
    float noiseHash(vec2 p){
        return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
    }
    float smoothNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(noiseHash(i),noiseHash(i+vec2(1,0)),f.x),
            mix(noiseHash(i+vec2(0,1)),noiseHash(i+1.),f.x),f.y);
    }
`;

// The skyline bends from approximately 37 metres at street level into a distant
// cloud dome. Mesh UVs remain fixed. Small physical head movements have parallax.
function cityDepth(u,v){
    const sky=T.MathUtils.smoothstep(v,.49,.80);
    const street=T.MathUtils.smoothstep(1-v,.51,.96);
    const wings=Math.exp(-Math.pow((u-.218)/.073,2))+Math.exp(-Math.pow((u-.715)/.059,2));
    const towers=wings*T.MathUtils.smoothstep(v,.22,.38)*(1-T.MathUtils.smoothstep(v,.62,.74));
    return 143+sky*123-street*106-towers*34;
}

function vistaPoint(u,v,scale=1){
    const bearing=u*tau,polar=(1-v)*Math.PI,r=cityDepth(u,v)*scale;
    return new T.Vector3(-r*Math.sin(bearing)*Math.sin(polar),r*Math.cos(polar),r*Math.cos(bearing)*Math.sin(polar));
}

async function skyline(root,clock){
    const photo=await new T.TextureLoader().loadAsync('/tokyo-2048-skyline.webp');
    photo.colorSpace=T.SRGBColorSpace;
    photo.wrapS=T.RepeatWrapping;
    photo.anisotropy=8;
    const geometry=new T.SphereGeometry(1,192,100);
    geometry.scale(-1,1,1);
    geometry.rotateY(-Math.PI/2);
    const pos=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<pos.count;i++){
        const r=cityDepth(uv.getX(i),uv.getY(i));
        pos.setXYZ(i,pos.getX(i)*r,pos.getY(i)*r,pos.getZ(i)*r);
    }
    geometry.computeBoundingSphere();
    const material=new T.ShaderMaterial({
        side:T.FrontSide,uniforms:{clock,photo:{value:photo}},
        vertexShader:`
            varying vec2 panoramaUV;
            void main(){panoramaUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
        `,
        fragmentShader:`
            uniform float clock;
            uniform sampler2D photo;
            varying vec2 panoramaUV;
            ${hashGLSL}
            void main(){
                vec2 uv=panoramaUV;
                float clouds=smoothstep(.686,.765,uv.y)*(1.-smoothstep(.94,1.,uv.y));
                float drift=.0068*sin(clock*.22+(uv.y-.75)*11.);
                vec2 moving=uv+vec2(drift,-.0032*cos(clock*.30+uv.x*19.))*clouds;
                vec3 color=texture2D(photo,moving).rgb;
                float ribbon=sin(uv.y*170.+smoothNoise(vec2(uv.x*18.-clock*.20,uv.y*6.))*5.);
                float haze=exp(-pow((uv.y-.493)*12.,2.))*(.38+.62*smoothNoise(vec2(uv.x*11.-clock*.09,uv.y*25.)));
                color=mix(color,vec3(.26,.29,.37),haze*(.035+.035*ribbon));
                float lamp=smoothstep(.20,.69,dot(color,vec3(.2126,.7152,.0722)));
                float wave=.96+.07*sin(clock*(1.19+2.*smoothNoise(uv*20.))+13.*smoothNoise(uv*141.));
                color*=mix(1.,wave,lamp*(1.-smoothstep(.50,.72,uv.y)));
                gl_FragColor=vec4(color,1.);
                #include <colorspace_fragment>
            }
        `
    });
    const mesh=new T.Mesh(geometry,material);
    mesh.name='Tokyo skyline with depth, moving cloud highlights and street haze';
    mesh.renderOrder=-12;mesh.frustumCulled=false;root.add(mesh);
    return photo;
}

function wetStone(rng){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#657384';ctx.fillRect(0,0,512,512);
    for(let i=0;i<17500;i++){
        const value=Math.round(80+63*rng());
        ctx.fillStyle=`rgba(${value},${value+8},${value+17},.36)`;
        const n=.5+2.6*rng();
        ctx.fillRect(rng()*512,rng()*512,n,n);
    }
    for(let i=0;i<19;i++){
        const x=rng()*512,y=rng()*512,r=16+rng()*52;
        const stain=ctx.createRadialGradient(x,y,0,x,y,r);
        stain.addColorStop(0,'rgba(24,34,47,.25)');stain.addColorStop(1,'rgba(24,34,47,0)');
        ctx.fillStyle=stain;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=8;
    return texture;
}

function weather(root,clock,rng){
    const count=1150,points=new Float32Array(count*6),phase=new Float32Array(count*2);
    for(let i=0;i<count;i++){
        const x=(rng()-.5)*53,z=(rng()-.5)*54,seed=rng();
        const size=.13+rng()*.38;
        points.set([x,0,z,x+.041,size,z-.032],i*6);
        phase.set([seed,seed],i*2);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(points,3));
    geometry.setAttribute('phase',new T.BufferAttribute(phase,1));
    const material=new T.ShaderMaterial({
        transparent:true,depthWrite:false,uniforms:{clock},
        vertexShader:`
            attribute float phase;
            uniform float clock;
            varying float fade;
            void main(){
                float height=mod(phase*35.-clock*(10.+5.*phase),35.);
                vec3 p=position+vec3(.08*height,height-12.,.035*height);
                float dist=length(p);
                fade=smoothstep(.9,2.9,dist)*(1.-smoothstep(13.,32.,dist))*.35;
                fade*=smoothstep(0.,2.9,height)*(1.-smoothstep(32.,35.,height));
                gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
            }
        `,
        fragmentShader:`varying float fade;void main(){gl_FragColor=vec4(.65,.79,.95,fade);}`
    });
    const rain=new T.LineSegments(geometry,material);
    rain.name='Wind-driven rain in world space';rain.frustumCulled=false;root.add(rain);
}

function fortuneBanner(root,rng){
    const canvas=document.createElement('canvas');
    const w=canvas.width=2048,h=canvas.height=400,g=canvas.getContext('2d');
    const dye=g.createLinearGradient(0,0,0,h);
    dye.addColorStop(0,'#6c1726');dye.addColorStop(.36,'#a23341');dye.addColorStop(1,'#58172a');
    g.fillStyle=dye;g.fillRect(0,0,w,h);
    for(let i=0;i<8400;i++){
        const x=rng()*w,y=rng()*h;
        g.fillStyle=rng()<.56?'rgba(255,194,133,.13)':'rgba(47,15,30,.17)';
        g.fillRect(x,y,.5+5*rng(),.8);
    }
    g.strokeStyle='#c99359';g.lineWidth=3;g.strokeRect(29,29,w-58,h-58);
    g.strokeStyle='#f0c37f';g.lineWidth=5;g.strokeRect(47,44,w-94,h-88);
    for(const x of [100,w-100]){
        g.save();g.translate(x,h/2);g.rotate(Math.PI/4);
        g.strokeRect(-21,-21,42,42);g.fillStyle='#ecca8e';g.fillRect(-9,-9,18,18);
        g.restore();
    }
    g.fillStyle='#ffdfab';g.textBaseline='middle';g.textAlign='center';
    g.font='700 164px "Segoe UI",sans-serif';g.fillText('PICO',389,h/2+1);
    g.fillStyle='#e2ae74';g.fillRect(634,102,4,h-204);
    g.fillStyle='#ffe3b9';g.font='600 123px "Bahnschrift","Segoe UI",sans-serif';
    g.fillText('GOOD FORTUNE AHEAD',1297,h/2+3,1148);

    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const material=steel(0xffffff,.92,.04);
    material.map=material.emissiveMap=map;
    material.emissive.setHex(0xffffff);material.emissiveIntensity=.57;
    material.side=T.DoubleSide;
    const rig=new T.Group();
    rig.name='PICO · GOOD FORTUNE AHEAD';
    rig.position.set(-5.2,4.5,-18.5);rig.rotation.y=.086;
    root.add(rig);
    const width=8.6,height=1.58;
    const cloth=new T.Mesh(new T.PlaneGeometry(width,height,44,10),material);
    cloth.name='Embroidered banner cloth';rig.add(cloth);
    cloth.geometry.boundingSphere=new T.Sphere(new T.Vector3(),width*.54);
    const joints=new T.MeshStandardMaterial({color:0x705846,metalness:.72,roughness:.38});
    const nav=lumens(0xedb27a),pod=steel(0x4d5965,.41,.71);
    const housings=new RoundedBoxGeometry(.82,.28,.54,3,.13);
    const strip=new T.BoxGeometry(.438,.026,.012);
    const tassels=[];
    for(const side of [-1,1]){
        const x=side*width/2;
        const drone=new T.Group();drone.name='Festival banner drone';drone.position.set(x+side*.73,1.19,0);rig.add(drone);
        const hull=new T.Mesh(housings,pod);drone.add(hull);
        const lamp=new T.Mesh(strip,nav);lamp.position.set(0,-.049,.274);drone.add(lamp);
        for(const dx of [-.27,.27]){
            const rotor=new T.Mesh(new T.TorusGeometry(.111,.021,6,18),joints);
            rotor.rotation.x=Math.PI/2;rotor.position.set(dx,.137,0);drone.add(rotor);
        }
        for(const edge of [-1,1]){
            const anchorY=edge*height/2;
            const tie=new T.CatmullRomCurve3([
                new T.Vector3(x,anchorY,0),
                new T.Vector3(x+side*.39,(anchorY+1.04)*.5-.09,.025),
                new T.Vector3(x+side*.73,1.04,0)
            ]);
            rig.add(new T.Mesh(new T.TubeGeometry(tie,8,.022,5),joints));
        }
        const bar=new T.Mesh(new T.CylinderGeometry(.024,.024,height+.12,8),joints);
        bar.position.set(x,0,0);rig.add(bar);
        const knot=new T.Group();knot.position.set(x,-height/2,0);rig.add(knot);
        const fringe=new T.Mesh(new T.ConeGeometry(.076,.32,12),joints);
        fringe.rotation.z=Math.PI;fringe.position.y=-.158;knot.add(fringe);
        tassels.push(knot);
    }
    const dots=cloth.geometry.attributes.position,uv=cloth.geometry.attributes.uv;
    dots.setUsage(T.DynamicDrawUsage);
    function step(t){
        rig.rotation.z=.028*Math.sin(t*.54);
        for(let i=0;i<dots.count;i++){
            const u=uv.getX(i),v=uv.getY(i),slack=Math.sin(u*Math.PI);
            const wave=Math.sin(u*15.7-t*2.15+v*1.4);
            dots.setXYZ(i,(u-.5)*width,(v-.5)*height-.20*slack+.052*slack*wave,
                slack*(wave*.21+Math.sin(u*7.4-t*.9)*.15));
        }
        dots.needsUpdate=true;cloth.geometry.computeVertexNormals();
        tassels.forEach((knot,i)=>{
            knot.rotation.x=.29*Math.sin(t*2.1+i);knot.rotation.z=.18*Math.sin(t*1.35+i*2);
        });
    }
    step(0);
    return {step,dispose(){map.dispose()}};
}

export async function buildFutureLookout(root){
    let state=132951;
    const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
    const clock={value:0};
    const [photo,rooftop]=await Promise.all([skyline(root,clock),buildRooftopObjects(root)]);
    const dark=steel(0x203540,.44,.56);
    const trackSteel=steel(0x5c7385,.35,.72);
    const concrete=steel(0x465265,.74,.18);
    const grain=wetStone(rng);
    const tile=new T.MeshPhysicalMaterial({color:0x8290a2,map:grain,bumpMap:grain,bumpScale:.011,
        roughness:.31,metalness:.36,clearcoat:.55,clearcoatRoughness:.23});
    const cherry=lumens(0xff9ace),cyan=lumens(0x92e6fc),amber=lumens(0xf9c68e),dim=lumens(0x426696);
    const glass=new T.MeshPhysicalMaterial({color:0x94b8cd,transparent:true,opacity:.09,
        roughness:.16,metalness:.28,depthWrite:false,side:T.DoubleSide});
    const batches=new Map(), cube=new T.BoxGeometry();
    function box(w,h,d,x,y,z,material,yaw=0){
        let group=batches.get(material);
        if(!group){group=[];batches.set(material,group)}
        group.push({w,h,d,x,y,z,yaw});
    }

    // A terrace with a glazed edge and restrained reflected runway lighting.
    box(8.6,.28,6.0,0,-1.32,-.22,dark);
    for(let row=0;row<7;row++)for(let col=0;col<13;col++){
        box(.648,.043,.834,(col-6)*.655,-1.165,(row-3)*.846-.22,tile);
    }
    for(const z of [-3.13,2.68]){
        box(8.45,.067,.06,0,-.27,z,trackSteel);
        box(8.45,.009,.025,0,-.231,z,cyan);
        box(8.45,.014,.027,0,-1.13,z+.037,amber);
        for(let i=-4;i<=4;i++)box(.055,.88,.058,i*1.049,-.72,z,trackSteel);
        for(let i=-4;i<4;i++)box(1.01,.74,.018,(i+.5)*1.049,-.73,z,glass);
    }
    for(const x of [-4.2,4.2]){
        box(.056,.066,5.77,x,-.27,-.22,trackSteel);
        box(.021,.015,5.77,x,-.23,-.22,cyan);
        for(let i=0;i<5;i++)box(.018,.74,1.07,x,-.73,-2.53+i*1.15,glass);
        for(let i=0;i<6;i++)box(.056,.88,.056,x,-.72,-3.10+i*1.15,trackSteel);
    }
    box(1.83,.68,.16,2.43,-.69,2.04,dark);
    box(1.83,.16,.64,2.43,-.88,1.77,dark);
    box(1.62,.034,.52,2.43,-.79,1.77,trackSteel);
    box(1.61,.011,.045,2.43,-.32,2.03,amber);

    const rail=new T.CatmullRomCurve3([
        [-153,-8,-31],[-66,-6.4,-24],[-31,-5.3,-23],[0,-4.7,-19],
        [29,-4.85,-24],[65,-6.1,-33],[153,-6.5,-52]
    ].map(p=>new T.Vector3(...p)));
    rail.arcLengthDivisions=400;
    const trackLength=rail.getLength();
    for(let i=0;i<112;i++){
        const t=(i+.5)/112,p=rail.getPointAt(t),dir=rail.getTangentAt(t);
        const yaw=Math.atan2(dir.x,dir.z);
        const right=new T.Vector3(dir.z,0,-dir.x);
        box(5.6,.55,trackLength/108,p.x,p.y-.29,p.z,dark,yaw);
        for(const offset of [-2.04,-.92,.92,2.04]){
            const r=p.clone().addScaledVector(right,offset);
            box(.079,.058,trackLength/108,r.x,r.y+.019,r.z,trackSteel,yaw);
        }
        for(const offset of [-2.81,2.81]){
            const r=p.clone().addScaledVector(right,offset);
            box(.082,.054,trackLength/108,r.x,r.y-.33,r.z,offset>0?dim:cyan,yaw);
        }
        if(i%9===2)box(1.05,p.y+31.7,1.52,p.x,(p.y-32)/2,p.z,concrete,yaw);
    }

    const matrix=new T.Object3D();
    for(const [material,group] of batches){
        const mesh=new T.InstancedMesh(cube,material,group.length);
        group.forEach(({w,h,d,x,y,z,yaw},index)=>{
            matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.y=yaw;
            matrix.updateMatrix();mesh.setMatrixAt(index,matrix.matrix);
        });
        mesh.computeBoundingSphere();root.add(mesh);
    }

    const signalRoof=vistaPoint(.5001,.646,.984);
    const signal=new T.Group();signal.position.copy(signalRoof);root.add(signal);
    const rotors=[];
    for(let i=0;i<3;i++){
        const rotor=new T.Group();rotor.position.y=.76+1.15*i;
        rotor.rotation.x=1.45+i*.05;
        const ring=new T.Mesh(new T.TorusGeometry(2.32-i*.34,.058,8,56,Math.PI*1.82),i%2?cyan:cherry);
        rotor.add(ring);signal.add(rotor);rotors.push(rotor);
    }

    const fleet=[];
    const cabin=new RoundedBoxGeometry(1.89,1.26,5.63,3,.24);
    const nose=cabin.clone();
    const curve=nose.attributes.position;
    for(let i=0;i<curve.count;i++){
        const z=curve.getZ(i),taper=T.MathUtils.smoothstep(z,.78,2.82);
        curve.setXY(i,curve.getX(i)*(1-taper*.64),(curve.getY(i)+.34)*(1-taper*.62)-.34);
    }
    nose.computeVertexNormals();
    const window=new RoundedBoxGeometry(.026,.37,.64,2,.012);
    const endCap=new RoundedBoxGeometry(1.46,.51,.12,2,.057);
    const nightSteel=steel(0x627787,.31,.69);
    const trainLamp=new T.BoxGeometry(.26,.12,.065);
    function part(parent,geometry,material,x,y,z){
        const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);parent.add(mesh);
    }
    for(let lane=0;lane<2;lane++)for(let car=0;car<5;car++){
        const body=new T.Group();
        body.name='Elevated train carriage';
        const leading=car===0;
        part(body,leading?nose:cabin,lane?nightSteel:dark,0,.72,0);
        for(const side of [-1,1]){
            for(let i=0;i<(leading?4:6);i++){
                part(body,window,lane?amber:cyan,side*.948,.88,-1.90+i*.73);
            }
            if(!leading)part(body,new T.BoxGeometry(.041,.055,5.04),nightSteel,side*.947,.53,0);
        }
        if(!leading)part(body,endCap,dark,0,.83,2.758);
        part(body,endCap,dark,0,.85,-2.758);
        if(leading)for(const x of [-.19,.19])part(body,trainLamp,cyan,x,.49,2.76);
        root.add(body);fleet.push({body,lane,car});
    }
    const traffic=[], van=new RoundedBoxGeometry(.89,.44,2.33,3,.18),light=new T.BoxGeometry(.64,.049,.035);
    const tailLamp=lumens(0xeb6e80);
    for(let i=0;i<18;i++){
        const vehicle=new T.Group();vehicle.name=i<6?'Sky taxi':'Road traffic';
        part(vehicle,van,i%3?dark:trackSteel,0,0,0);
        part(vehicle,light,cyan,0,.04,1.17);part(vehicle,light,tailLamp,0,.02,-1.17);
        if(i<6){
            part(vehicle,new RoundedBoxGeometry(.65,.16,.94,2,.078),glass,0,.228,.20);
            for(const x of [-.49,.49]){
                part(vehicle,new RoundedBoxGeometry(.21,.17,.88,2,.08),nightSteel,x,-.027,-.12);
                part(vehicle,new T.BoxGeometry(.12,.023,.64),amber,x,-.113,-.12);
            }
        }
        traffic.push(vehicle);root.add(vehicle);
    }
    weather(root,clock,rng);
    const banner=fortuneBanner(root,rng);
    const wrap=(n,range)=>((n%range)+range)%range;
    let start=null;
    function step(now){
        rooftop.step(now);
        start??=now;
        const t=clock.value=now-start;
        banner.step(t);
        for(const {body,lane,car} of fleet){
            const distance=wrap(t*(lane?-13.3:11.4)+(lane?trackLength*.71:trackLength*.36)-car*5.93*(lane?-1:1),trackLength);
            const u=distance/trackLength,point=rail.getPointAt(u),dir=rail.getTangentAt(u);
            point.addScaledVector(new T.Vector3(dir.z,0,-dir.x),lane?-1.48:1.48);
            body.position.copy(point);body.rotation.y=Math.atan2(dir.x,dir.z)+(lane?Math.PI:0);
        }
        for(let i=0;i<traffic.length;i++){
            const vehicle=traffic[i],flying=i<6,side=i%2?-1:1;
            const angle=wrap(t*(.16+.013*i)+i*1.047,tau);
            if(flying){
                const radius=18+2.65*i;
                vehicle.position.set(radius*Math.cos(angle),5+i*2.15+Math.sin(angle*2)*.42,radius*Math.sin(angle));
                vehicle.rotation.y=-angle;vehicle.rotation.z=.15;
            }else{
                const v=.11+.28*wrap(t*(.039+i%3*.003)*side+i*.149,1);
                const u=.495+side*(.0013+(.42-v)*.009);
                vehicle.position.copy(vistaPoint(u,v,.985));
                vehicle.scale.setScalar(.44*T.MathUtils.smoothstep(v,.11,.134)*(1-T.MathUtils.smoothstep(v,.37,.39)));
                vehicle.rotation.y=side>0?0:Math.PI;
            }
        }
        rotors.forEach((rotor,index)=>{rotor.rotation.z=t*(index%2?-.31:.38)+index});
    }
    return {step,extras:rooftop.extras,headset:rooftop.headset,dispose(){rooftop.dispose();photo.dispose();grain.dispose();banner.dispose()}};
}
