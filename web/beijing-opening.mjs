import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {materialFiles} from './memory-foregrounds.mjs';

const turn=Math.PI*2;
const centerZ=-63.25;
const ratio=.77;
const tiers=[
    {radius:56, level:-15.8, rows:20, depth:.86, rise:.43},
    {radius:76.4, level:-3.97, rows:19, depth:.94, rise:.46},
    {radius:97, level:7.21, rows:17, depth:.83, rise:.53}
];
const stone=new T.Color(0x686366);
const textureLoader=new T.TextureLoader();

function at(radius,y,angle){
    return new T.Vector3(radius*Math.cos(angle),y,centerZ+radius*ratio*Math.sin(angle));
}

function material(color,roughness=.78,metalness=0,light=0,intensity=0){
    return new T.MeshStandardMaterial({color,roughness,metalness,emissive:light,emissiveIntensity:intensity});
}

function mesh(parent,geometry,surface,x=0,y=0,z=0){
    const object=new T.Mesh(geometry,surface);
    object.position.set(x,y,z);
    parent.add(object);
    return object;
}

function box(parent,w,h,d,surface,x,y,z,rounded=0){
    const geometry=rounded?new RoundedBoxGeometry(w,h,d,2,rounded):new T.BoxGeometry(w,h,d);
    return mesh(parent,geometry,surface,x,y,z);
}

function member(from,to,w,d){
    const direction=to.clone().sub(from);
    const geometry=new T.BoxGeometry(w,direction.length(),d);
    const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
    return geometry.applyQuaternion(rotation).translate(...from.clone().lerp(to,.5).toArray());
}

function merged(parts){
    const geometry=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    return geometry;
}

function band(vertices,a,y,b,otherY,segments=168){
    for(let i=0;i<segments;i++){
        const left=i*turn/segments,right=(i+1)*turn/segments;
        const p=at(a,y,left),q=at(a,y,right),r=at(b,otherY,right),s=at(b,otherY,left);
        vertices.push(...p,...q,...r,...p,...r,...s);
    }
}

function surface(parent,vertices,finish){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.computeVertexNormals();
    return mesh(parent,geometry,finish);
}

function circularSurface(parent,inset,outside,y,finish){
    const vertices=[];
    band(vertices,inset,y,outside,y);
    return surface(parent,vertices,finish);
}

function countFrom(seed){
    return ()=>{
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        return seed/4294967296;
    };
}

function stands(parent){
    const steps=[],fascia=[];
    for(const tier of tiers){
        for(let row=0;row<tier.rows;row++){
            const r=tier.radius+row*tier.depth,y=tier.level+row*tier.rise;
            band(steps,r,y,r+tier.depth,y);
            band(steps,r+tier.depth,y,r+tier.depth,y+tier.rise);
            band(fascia,r+.01,y+.015,r+.065,y+.016);
        }
        band(steps,tier.radius,tier.level-2.85,tier.radius,tier.level);
    }
    const recess=material(stone,.92);recess.side=T.DoubleSide;
    surface(parent,steps,recess);
    surface(parent,fascia,material(0x8a7d78,.85));
    const pale=material(0x704247,.77,.08,0x4b1824,.12);
    for(const tier of tiers){
        const rim=[];
        band(rim,tier.radius-.12,tier.level-.86,tier.radius-.12,tier.level-.24);
        surface(parent,rim,pale).material.side=T.DoubleSide;
    }

    const seats=[],people=[],rng=countFrom(20080808);
    for(const tier of tiers){
        const slots=576;
        for(let row=0;row<tier.rows;row++){
            const r=tier.radius+(row+.66)*tier.depth,y=tier.level+row*tier.rise;
            for(let col=0;col<slots;col++){
                if(col%24<2)continue;
                const a=turn*(col+.52)/slots,p=at(r,y,a);
                if(Math.hypot(p.x,p.z)<6.3)continue;
                const rotation=Math.PI/2-a, choice=rng();
                seats.push({p,rotation,index:Math.floor(choice*4)});
                if(rng()<.66){
                    const height=.82+rng()*.26;
                    people.push({p,rotation,index:Math.floor(rng()*8),height});
                }
            }
        }
    }
    const seatGeo=merged([
        new T.BoxGeometry(.43,.072,.37).translate(0,.38,0),
        new T.BoxGeometry(.43,.32,.055).rotateX(-.15).translate(0,.59,.157)
    ]);
    const head=new T.SphereGeometry(.088,5,4).translate(0,.96,-.008);
    const coat=new T.CylinderGeometry(.139,.176,.33,6).translate(0,.728,.018);
    const pose=new T.Object3D();
    function place(geometry,rows,colors,finish,shift=0){
        const instances=new T.InstancedMesh(geometry,finish,rows.length);
        const palette=colors.map(color=>new T.Color(color));
        for(let i=0;i<rows.length;i++){
            const row=rows[i];
            pose.position.copy(row.p);
            pose.position.z+=shift;
            pose.rotation.y=row.rotation;
            pose.scale.set(1,row.height??1,1);
            pose.updateMatrix();
            instances.setMatrixAt(i,pose.matrix);
            instances.setColorAt(i,palette[row.index%palette.length]);
        }
        parent.add(instances);
    }
    place(seatGeo,seats,[0xa63142,0x92333c,0x792530,0xbc4951],material(0xffffff,.68,.02,0x381220,.22));
    place(coat,people,[0x222232,0x322737,0x2b3444,0x6d3941,0xa9856e,0x736466,0x48515a,0x884343],material(0xffffff,.94));
    place(head,people,[0x6c4b47,0x554248,0x8a634e,0x755156],material(0xffffff,.92));
}

function canopy(parent){
    const skin=[];
    band(skin,66.6,19.25,110,15.8);
    const underside=material(0x514344,.92,.05,0x813543,.22);
    underside.side=T.DoubleSide;
    surface(parent,skin,underside);
    const dark=[],inner=[],outer=[],fixtures=[], glow=[];
    const segmentCount=84;
    const inside=a=>at(66.5,19.1+1.25*Math.cos(a*2),a);
    const outside=a=>at(110,15.6+1.85*Math.cos(a*2),a);
    for(let i=0;i<segmentCount;i++){
        const a=i*turn/segmentCount,b=(i+1)*turn/segmentCount;
        const in1=inside(a),in2=inside(b),out1=outside(a),out2=outside(b);
        inner.push(member(in1,in2,.57,.72),member(in1,outside(a+.18),.63,.94));
        outer.push(member(out1,out2,.61,1.02),member(in2,outside(b-.23),.45,.74));
        dark.push(member(at(111,4.2,a-.08),out2,.72,1.12));
        if(i%3===0){
            fixtures.push(new T.BoxGeometry(.72,.31,.33).translate(in1.x,in1.y-.58,in1.z));
            glow.push(new T.BoxGeometry(.57,.043,.238).translate(in1.x,in1.y-.75,in1.z));
        }
    }
    const truss=material(0x753a43,.62,.37,0xc9433a,.46);
    mesh(parent,merged(inner),truss);
    mesh(parent,merged(outer),material(0x5a3740,.64,.34,0x9e3f45,.32));
    mesh(parent,merged(dark),material(0x493743,.78,.24,0x672737,.18));
    mesh(parent,merged(fixtures),material(0x27212a,.43,.46));
    const houseLights=new T.MeshBasicMaterial({color:0xffd29f});
    mesh(parent,merged(glow),houseLights);
    return {truss,houseLights};
}

function field(parent){
    circularSurface(parent,0,56,-17.58,material(0x53313e,.87,.02,0x1f1421,.32));
    circularSurface(parent,0,42,-17.55,material(0x30353c,.89,.04,0x1e1821,.42));
    const stripes=[],bronze=[],inlays=[];
    for(let lane=0;lane<9;lane++)band(stripes,43+lane*1.20,-17.524,43.045+lane*1.20,-17.524);
    surface(parent,stripes,material(0xceac96,.91,.02,0x8f5144,.28));
    for(let row=0;row<24;row++){
        for(let col=0;col<31;col++){
            const x=(col-15)*1.37,z=centerZ+(row-11.5)*1.48;
            bronze.push(new T.BoxGeometry(.84,.58,.78).translate(x,-17.24,z));
            inlays.push(new T.BoxGeometry(.72,.023,.66).translate(x,-16.938,z));
        }
    }
    mesh(parent,merged(bronze),material(0x8b6340,.67,.28,0x2e1c18,.29));
    const instrumentLight=material(0xe1b777,.65,.1,0xeaa347,.62);
    mesh(parent,merged(inlays),instrumentLight);
    return instrumentLight;
}

function sky(parent){
    const material=new T.ShaderMaterial({
        side:T.BackSide,depthWrite:false,
        uniforms:{zenith:{value:new T.Color(0x15213c)},horizon:{value:new T.Color(0x5b3b52)}},
        vertexShader:'varying vec3 vDirection; void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec3 vDirection;
            uniform vec3 zenith;
            uniform vec3 horizon;
            void main(){
                float altitude=normalize(vDirection).y;
                vec3 tint=mix(horizon,zenith,smoothstep(-.12,.63,altitude));
                gl_FragColor=vec4(tint,1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`
    });
    const sphere=mesh(parent,new T.SphereGeometry(185,42,24),material);
    sphere.renderOrder=-3;
}

function projectStands(parent,textures){
    const directionNames=['front','right','back','left'];
    const uniforms={houseDim:{value:0}};
    for(let i=0;i<textures.length;i++){
        textures[i].colorSpace=T.SRGBColorSpace;
        textures[i].anisotropy=8;
        uniforms[directionNames[i]]={value:textures[i]};
    }
    const material=new T.ShaderMaterial({
        uniforms,side:T.BackSide,transparent:true,depthWrite:false,toneMapped:false,
        vertexShader:`
            varying vec3 sight;
            void main(){
                sight=position;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`
            varying vec3 sight;
            uniform sampler2D front;
            uniform sampler2D right;
            uniform sampler2D back;
            uniform sampler2D left;
            uniform float houseDim;
            float angleFrom(float a,float center){
                return atan(sin(a-center),cos(a-center));
            }
            void main(){
                vec3 direction=normalize(sight);
                float yaw=atan(direction.x,-direction.z);
                float tilt=asin(direction.y);
                float a=angleFrom(yaw,0.), b=angleFrom(yaw,1.57079633);
                float c=angleFrom(yaw,3.14159265), d=angleFrom(yaw,-1.57079633);
                float across=abs(a);
                float frontWeight=1.-smoothstep(1.22,1.40,across);
                float backWeight=smoothstep(2.29,2.45,across);
                float sideWeight=1.-frontWeight-backWeight;
                float width=mix(2.14,3.05,smoothstep(.34,1.14,across));
                float vertical=.515+tilt/1.64;
                vec3 side=yaw>=0.
                    ?texture2D(right,vec2(.58+b/2.0,vertical)).rgb
                    :texture2D(left,vec2(.42+d/2.0,vertical)).rgb;
                vec3 color=texture2D(front,vec2(.5+a/width,vertical)).rgb*frontWeight+
                    side*sideWeight+
                    texture2D(back,vec2(.5+c/1.98,vertical)).rgb*backWeight;
                float field=(1.-smoothstep(.27,.78,abs(a)))*
                    smoothstep(-.62,-.37,tilt)*(1.-smoothstep(-.24,-.07,tilt));
                color*=mix(vec3(1.),vec3(.51,.56,.67),houseDim*(1.-field*.83));
                float edge=1.-smoothstep(.64,1.06,abs(tilt));
                gl_FragColor=vec4(color,edge*.99);
                #include <colorspace_fragment>
            }`
    });
    const geometry=new T.SphereGeometry(1,128,72),points=geometry.getAttribute('position');
    for(let i=0;i<points.count;i++){
        const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
        const radius=5.0+1.7*Math.hypot(x,z);
        points.setXYZ(i,x*radius,y*radius,z*radius);
    }
    const shell=mesh(parent,geometry,material);
    shell.renderOrder=1;
    return uniforms.houseDim;
}

function admissionTexture(){
    const canvas=document.createElement('canvas');
    canvas.width=1056;canvas.height=370;
    const ctx=canvas.getContext('2d'),random=countFrom(808);
    ctx.fillStyle='#ddcdbc';ctx.fillRect(0,0,1056,370);
    const wash=ctx.createLinearGradient(0,45,880,390);
    wash.addColorStop(0,'#eadccb');wash.addColorStop(.7,'#d8c8b5');wash.addColorStop(1,'#bd9e87');
    ctx.fillStyle=wash;ctx.fillRect(0,0,1056,370);
    ctx.fillStyle='#8f3640';ctx.fillRect(817,0,239,370);
    ctx.strokeStyle='#91424d';ctx.lineWidth=3;ctx.strokeRect(27,24,765,319);
    ctx.strokeStyle='#b37774';ctx.lineWidth=1;ctx.strokeRect(36,32,748,303);
    for(let j=0;j<7400;j++){
        ctx.fillStyle=j%3===0?'rgba(95,63,48,.15)':'rgba(248,238,220,.22)';
        ctx.fillRect(random()*1056,random()*370,1+random()*3,1+random()*1.2);
    }
    ctx.fillStyle='#53242b';
    ctx.font='500 22px sans-serif';ctx.fillText('国家体育场   ·   看台入场券',67,87);
    ctx.font='600 62px serif';ctx.fillText('北京 · 开幕之夜',62,171);
    ctx.font='500 36px sans-serif';ctx.fillText('2008.08.08    20:00',67,233);
    ctx.fillRect(65,262,621,2);
    ctx.font='500 26px sans-serif';ctx.fillText('C03 区   /   06 排   /   08 座',67,309);
    ctx.fillStyle='#f5dbbe';ctx.font='600 30px sans-serif';ctx.fillText('08 AUG',852,111);
    ctx.font='500 21px sans-serif';ctx.fillText('C03 · 06 · 08',855,299);
    for(let y=9;y<366;y+=14){
        ctx.fillStyle='rgba(77,39,44,.56)';ctx.fillRect(813,y,5,4);
    }
    const crease=ctx.createLinearGradient(518,0,543,0);
    crease.addColorStop(0,'rgba(76,38,30,0)');crease.addColorStop(.45,'rgba(76,38,30,.20)');
    crease.addColorStop(.54,'rgba(252,230,208,.45)');crease.addColorStop(1,'rgba(252,230,208,0)');
    ctx.fillStyle=crease;ctx.fillRect(518,0,25,370);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=8;
    return texture;
}

export function finishTicketModel(ticket,texture=admissionTexture()){
    const paper=material(0xfff6e4,.9);
    paper.map=texture;
    paper.side=T.DoubleSide;
    const bounds=new T.Box3().setFromObject(ticket);
    const width=bounds.max.z-bounds.min.z, height=bounds.max.y-bounds.min.y;
    ticket.traverse(part=>{
        if(!part.isMesh)return;
        const positions=part.geometry.getAttribute('position');
        const uv=new Float32Array(positions.count*2);
        const point=new T.Vector3();
        for(let i=0;i<positions.count;i++){
            point.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld);
            uv[i*2]=(point.z-bounds.min.z)/width;
            uv[i*2+1]=1-(point.y-bounds.min.y)/height;
        }
        part.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
        part.material=paper;
    });
    ticket.scale.x*=.67;
    ticket.rotation.set(0,Math.PI/2,Math.PI/2,'YXZ');
}

export function foldTicket(parent,anchor,texture,size=1){
    const paper=material(0xfff8ea,.91);
    paper.map=texture;paper.side=T.DoubleSide;
    const handle=new T.Group();handle.position.copy(anchor);parent.add(handle);
    handle.rotation.x=.09;handle.scale.setScalar(size);
    const hitbox=new T.Mesh(new T.BoxGeometry(.36,.16,.22),new T.MeshBasicMaterial({visible:false}));
    handle.add(hitbox);
    const flap=new T.Group();flap.position.y=.0024;handle.add(flap);
    for(const [side,group] of [[0,handle],[1,flap]]){
        const geometry=new T.PlaneGeometry(.138,.098,4,1);
        const uv=geometry.getAttribute('uv');
        for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+side)*.5);
        geometry.rotateX(-Math.PI/2);
        mesh(group,geometry,paper,side===0?-.069:.069,.001,0);
    }
    function progress(fraction){
        flap.rotation.z=(1-fraction)*Math.PI*.92;
    }
    progress(0);
    return {handle,progress,flap};
}

export async function buildBeijingOpening(parent){
    const [floor, ...textures]=await Promise.all([
        materialFiles('rail-stone',0xa99186,.88,.38),
        ...['front','right','back','left'].map(side=>textureLoader.loadAsync('/beijing-view-'+side+'.webp'))
    ]);
    sky(parent);
    const venue=new T.Group();
    venue.scale.setScalar(4);
    parent.add(venue);
    stands(venue);
    const {truss,houseLights}=canopy(venue);
    const instrumentLight=field(venue);
    venue.traverse(object=>{
        if(!object.isMesh)return;
        object.renderOrder=-2;
        object.material.depthWrite=false;
    });
    const dimProjection=projectStands(parent,textures);
    const concrete=floor.material;
    const shell=material(0x883041,.45,.04);
    const hardware=material(0x3b323b,.63,.72);
    box(parent,4.75,.47,3.51,concrete,0,-1.485,1.51).receiveShadow=true;
    box(parent,4.75,.12,1.22,concrete,0,-1.76,-1.03).receiveShadow=true;
    for(const x of [-1.74,-1.14,-.55,.60,1.19,1.80]){
        box(parent,.095,.37,.29,hardware,x,-1.05,.25,.013);
        box(parent,.44,.078,.39,shell,x,-.86,.18,.032);
        const back=box(parent,.438,.39,.059,shell,x,-.66,.355,.026);
        back.rotation.x=-.15;
        box(parent,.043,.08,.38,hardware,x+.24,-.65,.17,.017);
    }
    const anchor=new T.Vector3(.61,-.412,-1.28);
    const ledge=box(parent,.48,.055,.27,hardware,anchor.x,-.446,anchor.z,.018);
    ledge.receiveShadow=true;
    for(const x of [.432,.786]){
        const leg=box(parent,.061,1.275,.079,hardware,x,-1.092,-1.34,.014);
        leg.castShadow=true;
        box(parent,.154,.035,.132,hardware,x,-1.697,-1.34,.012);
    }
    const warm=new T.PointLight(0xffb67d,2.8,3.25,2);
    warm.position.set(.48,-.075,-.75);parent.add(warm);
    const readLight=new T.PointLight(0xe4c9ac,.72,4,2);
    readLight.position.set(-1.35,.54,-.22);parent.add(readLight);
    const aisleLight=new T.PointLight(0xffb986,3.1,5,2);
    aisleLight.position.set(-1.36,-.49,2.25);parent.add(aisleLight);

    const texture=admissionTexture();
    const {handle,progress}=foldTicket(parent,anchor,texture);
    let enteredAt;
    function step(now){
        if(enteredAt===undefined)return;
        const dim=T.MathUtils.smoothstep(now-enteredAt,5.4,9);
        dimProjection.value=dim;
        truss.emissiveIntensity=.46-dim*.24;
        houseLights.color.setHex(0xffd29f).multiplyScalar(1-dim*.65);
        instrumentLight.emissiveIntensity=.62+dim*.90;
        readLight.intensity=.72-dim*.35;
    }
    return {
        handle,souvenirPos:anchor,progress,step,
        enter(now){enteredAt=now},
        revealSouvenir(){handle.visible=false},
        dispose(){
            for(const image of [texture,...textures,...floor.textures])image.dispose();
        }
    };
}
