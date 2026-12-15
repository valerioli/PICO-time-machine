import * as T from 'three';

// OpenXR has one extra joint, the palm, before WebXR's twenty-five hand joints.
const jointNames=['palm','wrist'];
for(const digit of ['thumb','index-finger','middle-finger','ring-finger','pinky-finger']){
    for(const joint of ['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']){
        if(digit!=='thumb'||joint!=='phalanx-intermediate')jointNames.push(digit+'-'+joint);
    }
}
function relativePose(p,q,reference) {
    return {transform:{
        position:new T.Vector3().fromArray(p).sub(reference.position).applyQuaternion(reference.inverse),
        orientation:new T.Quaternion().fromArray(q).premultiply(reference.inverse)
    }};
}
export function nativeStereo(bridge){
    const identity={position:new T.Vector3(),inverse:new T.Quaternion()};
    const sources={};
    for(const side of ['left','right']){
        sources[side]={handedness:side,hand:new Map(jointNames.map((name,index)=>[name,{side,index}]))};
    }
    const gaze={targetRayMode:'gaze',targetRaySpace:{}};
    const eyes=[new T.PerspectiveCamera(),new T.PerspectiveCamera()];
    let data, ref=identity;
    const surfaces=eyes.map(()=>new T.WebGLRenderTarget(1,1,{stencilBuffer:true,colorSpace:T.SRGBColorSpace}));
    // VirtualDisplay flattens window alpha. Carry coverage explicitly below the
    // colour image so the compositor can keep the original antialiased edges.
    const packScene=new T.Scene(),packCamera=new T.Camera();
    const packMaterial=new T.ShaderMaterial({
        uniforms:{leftEye:{value:surfaces[0].texture},rightEye:{value:surfaces[1].texture}},depthTest:false,depthWrite:false,blending:T.NoBlending,
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`uniform sampler2D leftEye,rightEye;varying vec2 v;
        void main(){
            bool mask=v.y<.25;
            vec2 eyeUV=vec2(fract(v.x*2.),mask?v.y*4.:(v.y-.25)/.75);
            vec4 c=v.x<.5?texture2D(leftEye,eyeUV):texture2D(rightEye,eyeUV);
            gl_FragColor=mask?vec4(vec3(c.a),1.):vec4(sRGBTransferOETF(vec4(c.rgb,1.)).rgb,1.);
        }`
    });
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),packMaterial);quad.frustumCulled=false;packScene.add(quad);
    const stampScene=new T.Scene();
    const stamp=new T.RawShaderMaterial({
        glslVersion:T.GLSL3,uniforms:{word:{value:0}},depthTest:false,depthWrite:false,blending:T.NoBlending,
        vertexShader:'in vec3 position;in vec2 uv;out float across;void main(){across=uv.x;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:'precision highp float;precision highp int;uniform uint word;in float across;out vec4 color;void main(){uint b=(word>>uint(min(31.,floor(across*32.))))&1u;color=vec4(vec3(float(b)),1.);}'
    });
    const strip=new T.Mesh(quad.geometry,stamp);strip.frustumCulled=false;stampScene.add(strip);
    function read(){
        const value=bridge.views();if(!value)return null;
        data=JSON.parse(value);
        if(data.eyes?.length!==2)return null;
        const [left,right]=data.eyes;
        const position=new T.Vector3().fromArray(left.p).lerp(new T.Vector3().fromArray(right.p),.5);
        const orientation=new T.Quaternion().fromArray(left.q).slerp(new T.Quaternion().fromArray(right.q),.5);
        const inputs=Object.values(sources).filter(source=>data.hands?.[source.handedness]);
        if(data.gaze)inputs.push(gaze);
        return {
            session:{visibilityState:'visible',inputSources:inputs},
            getViewerPose(space){return {...relativePose(position.toArray(),orientation.toArray(),space),views:[{eye:'left'},{eye:'right'}]};},
            getPose(space,reference){return space===gaze.targetRaySpace&&data.gaze?relativePose(data.gaze.p,data.gaze.q,reference):null;},
            getJointPose(space,reference){
                const joint=data.hands?.[space.side]?.[space.index];
                return joint&&{...relativePose(joint.slice(0,3),joint.slice(3,7),reference),radius:joint[7]};
            }
        };
    }
    return {
        eyes,read,
        center(position,orientation){ref={position:position.clone(),inverse:orientation.clone().invert()};return ref;},
        identity,
        draw(renderer,drawEye,far=115,roomVisible=false){
            if(!data?.eyes?.length)return;
            const width=renderer.domElement.width,height=renderer.domElement.height,half=Math.floor(width/2);
            const border=Math.max(1,Math.round(height/64)),imageHeight=height-border;
            try {
                data.eyes.forEach((info,index)=>{
                    const eye=eyes[index],near=.025;
                    const [l,r,u,d]=info.f.map(a=>near*Math.tan(a));
                    eye.near=near;eye.far=far;
                    eye.projectionMatrix.makePerspective(l,r,u,d,near,far);
                    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
                    const {transform}=relativePose(info.p,info.q,ref);
                    eye.position.copy(transform.position);eye.quaternion.copy(transform.orientation);
                    eye.updateMatrixWorld();
                    if(roomVisible){
                        // Transmission/shadow passes rebind the current framebuffer and its
                        // saved viewport. Give each eye an entire attachment of its own.
                        const target=surfaces[index];
                        if(target.width!==half||target.height!==imageHeight)target.setSize(half,imageHeight);
                        renderer.setRenderTarget(target);
                    }else{
                        renderer.setViewport(index*half,border,half,imageHeight);
                        renderer.setScissor(index*half,border,half,imageHeight);
                        renderer.setScissorTest(true);
                    }
                    drawEye(eye);
                });
            } finally {
                if(roomVisible)renderer.setRenderTarget(null);
                renderer.setScissorTest(false);
            }
            if(roomVisible){
                renderer.setViewport(0,border,width,imageHeight);
                renderer.render(packScene,packCamera);
            }
            const token=((data.id&0xfffff)<<1)|Number(roomVisible);
            const check=(token^(token>>>7)^(token>>>14)^0x57)&127;
            stamp.uniforms.word.value=(0xa0000000|(token<<7)|check)>>>0;
            renderer.setViewport(0,0,width,border);renderer.render(stampScene,packCamera);
            renderer.setViewport(0,0,width,height);
            renderer.getContext().flush();
        }
    };
}
