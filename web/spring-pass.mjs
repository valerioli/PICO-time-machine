import * as T from 'three';
import {createPicnicSet} from '/picnic-set.mjs';
import {surfaceContact} from '/memory-foregrounds.mjs';
import {fittedProp} from '/memory-prop-shell.mjs';

const ticketWidth=.284,ticketDepth=.100,ticketHeight=.005;

export function springTicketTexture(inkOnly=false){
    const paper=document.createElement('canvas');
    paper.width=1056;paper.height=370;
    const g=paper.getContext('2d');
    const base=g.createLinearGradient(0,0,1056,370);
    base.addColorStop(0,'#f9ebcd');base.addColorStop(.46,'#e7d7bc');base.addColorStop(1,'#d5bea6');
    if(!inkOnly){g.fillStyle=base;g.fillRect(0,0,1056,370)}
    g.fillStyle='#455b51';g.fillRect(804,0,252,370);
    g.strokeStyle='#698477';g.lineWidth=3;g.strokeRect(26,23,744,323);
    let grain=413;
    for(let i=0;i<8600;i++){
        grain=(Math.imul(1664525,grain)+1013904223)>>>0;
        g.fillStyle=i%3===0?'#514a232d':'#fff6e531';
        g.fillRect(grain%1056,(grain>>>13)%370,1+i%3,1);
    }
    g.fillStyle='#324e43';
    g.font='500 23px serif';g.fillText('鎌倉まで   ·   片道きっぷ',62,80);
    g.font='700 83px serif';g.fillText('鎌倉',61,180);
    g.font='500 31px serif';g.fillText('2026 春    ·    KAMAKURA',63,239);
    g.fillRect(61,270,591,2);
    g.font='500 22px sans-serif';g.fillText('旅の記録   No. 0026',63,316);
    g.fillStyle='#f7edcf';g.font='500 28px sans-serif';g.fillText('SPRING',843,76);
    g.font='500 26px sans-serif';g.fillText('04 / 26',851,311);
    for(let y=13;y<369;y+=16){g.fillStyle='#ede0c98c';g.fillRect(796,y,7,5)}
    const fold=g.createLinearGradient(509,0,546,0);
    fold.addColorStop(0,'#4e312800');fold.addColorStop(.44,'#4e31284a');
    fold.addColorStop(.54,'#fff4d7a0');fold.addColorStop(1,'#fff4d700');
    g.fillStyle=fold;g.fillRect(509,0,37,370);
    g.save();g.translate(656,154);g.rotate(-.36);
    g.shadowColor='#623a457c';g.shadowBlur=12;g.shadowOffsetY=4;
    g.fillStyle='#dc8e9d';g.beginPath();g.moveTo(0,41);
    g.bezierCurveTo(-33,9,-38,-32,-13,-46);g.lineTo(0,-32);g.lineTo(11,-47);
    g.bezierCurveTo(40,-39,37,4,0,41);g.fill();g.shadowBlur=0;
    g.strokeStyle='#f5c9bf';g.lineWidth=2;g.beginPath();g.moveTo(0,35);g.quadraticCurveTo(-11,-5,1,-33);g.stroke();
    g.restore();
    const texture=new T.CanvasTexture(paper);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
    return texture;
}

export async function loadSpringTicket(folding=false){
    const shape=await fittedProp('/picnic-train-ticket-tripo.glb',[ticketDepth,ticketHeight,ticketWidth],folding?[2,0]:0);
    const ink=springTicketTexture(true),materials=new Set();
    for(const part of [shape.base,shape.top])part.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const points=mesh.geometry.getAttribute('position');
        const uv=new Float32Array(points.count*2);
        for(let i=0;i<points.count;i++){
            uv[2*i]=points.getZ(i)/ticketWidth+.5;
            uv[2*i+1]=.5+points.getX(i)/ticketDepth;
        }
        mesh.geometry.setAttribute('springUV',new T.BufferAttribute(uv,2));
        materials.add(mesh.material);
    });
    for(const material of materials){
        material.onBeforeCompile=shader=>{
            shader.uniforms.springInk={value:ink};
            shader.vertexShader=`attribute vec2 springUV; varying vec2 vSpringUV; varying float springTop;\n${shader.vertexShader}`;
            shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
                '#include <uv_vertex>\n vSpringUV=springUV; springTop=smoothstep(.14,.68,normal.y);');
            shader.fragmentShader=`uniform sampler2D springInk; varying vec2 vSpringUV; varying float springTop;\n${shader.fragmentShader}`;
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
                '#include <map_fragment>\n vec4 ticketInk=texture2D(springInk,vSpringUV); diffuseColor.rgb=mix(diffuseColor.rgb,ticketInk.rgb,ticketInk.a*springTop);');
        };
        material.customProgramCacheKey=()=> 'kamakura-ticket-ink';
    }
    shape.base.rotation.y=shape.top.rotation.y=Math.PI/2;
    const flap=new T.Group();flap.add(shape.top);
    return {scene:shape.base,flap,dispose(){ink.dispose();shape.dispose()}};
}

export async function buildSpringStop(parent){
    const picnic=await createPicnicSet(parent);
    let ticket;
    try{ticket=await loadSpringTicket(true)}catch(error){picnic.dispose();throw error}
    const bench=picnic.ticketBase,top=picnic.ticketTop;
    const handle=new T.Group();handle.name='Kamakura train ticket fold';
    handle.position.set(.006,top+.0008,.012);handle.rotation.y=.14;bench.add(handle);
    const touch=new T.Mesh(new T.BoxGeometry(.29,.11,.127),new T.MeshBasicMaterial({visible:false}));
    handle.add(touch,ticket.scene,ticket.flap);
    const petalOutline=new T.Shape();
    petalOutline.moveTo(0,0);
    petalOutline.bezierCurveTo(-.012,.008,-.011,.025,0,.019);
    petalOutline.bezierCurveTo(.011,.025,.012,.008,0,0);
    const petal=new T.Mesh(new T.ShapeGeometry(petalOutline,6),
        new T.MeshStandardMaterial({color:0xf19da9,roughness:.74,side:T.DoubleSide}));
    petal.name='Pressed cherry petal';
    petal.position.set(-.061,ticketHeight+.0018,.011);
    petal.rotation.set(-Math.PI/2,0,-.61);
    petal.visible=false;handle.add(petal);
    ticket.flap.position.y=ticketHeight;
    ticket.flap.rotation.z=Math.PI*.92;
    const boards=[[-.101,.101]];
    const contact={y:top+.0005,z:.011,width:.159,depth:.109,color:0x55443c,opacity:.49,boards};
    const leaf=surfaceContact(bench,'Ticket fixed leaf contact',{...contact,x:-.066});
    const flap=surfaceContact(bench,'Ticket opening leaf contact',{...contact,x:.069,z:.005});flap.visible=false;
    const anchor=bench.localToWorld(new T.Vector3(.008,top+.0008,.012));
    const souvenirContact=surfaceContact(bench,'Collected ticket contact',{...contact,x:.008,z:.012,width:.33,depth:.118});
    souvenirContact.visible=false;
    return {
        extras:picnic.extras,handle,souvenirPos:anchor,souvenirContact,groundedSouvenir:true,
        progress(amount){
            ticket.flap.rotation.z=(1-amount)*Math.PI*.92;
            petal.visible=amount>.25;
            petal.scale.setScalar(T.MathUtils.smoothstep(amount,.25,.53));
            const near=T.MathUtils.smoothstep(amount,.67,1);flap.visible=near>0;flap.material.opacity=near*contact.opacity;
        },
        hand:{gesture:'grip',point:[-.028,.019,0],axis:[1,.26,0],travel:.073,radius:.063},
        revealSouvenir(){handle.visible=false;leaf.visible=flap.visible=false},
        dispose(){petal.geometry.dispose();petal.material.dispose();ticket.dispose();picnic.dispose()}
    };
}
