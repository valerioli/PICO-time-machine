import * as T from 'three';

export const sphericalMemories = {
    1: {
        title: '首尔 · 烟火之夜', label: '2017 首尔', heading: 0, volume: .32,
        video: '/seoul-fireworks-360.mp4', poster: '/seoul-fireworks-360.jpg', photo: '/seoul-fireworks-photo.jpg'
    },
    2: {
        title: 'Oceanside · 海边午后', label: '2017 海岸', heading: -.77, volume: .36,
        video: '/oceanside-360.mp4', poster: '/oceanside-360.jpg', photo: '/oceanside-photo.jpg'
    }
};

// The video and the preview frame are both complete 2:1 equirectangular images.
export function openPanorama(parent, source, onError,seated=false) {
    if(source.photo&&!source.video)return sphericalPhoto(parent,source,onError,seated);
    const video = document.createElement('video');
    video.id = 'memory-panorama';
    video.hidden = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    document.body.append(video);

    const poster = new T.TextureLoader().load(source.poster);
    poster.colorSpace = T.SRGBColorSpace;
    const film = new T.VideoTexture(video);
    film.colorSpace = T.SRGBColorSpace;
    film.wrapS = T.RepeatWrapping;
    poster.wrapS = T.RepeatWrapping;

    const geometry = new T.SphereGeometry(65, 96, 60);
    geometry.scale(-1, 1, 1);
    const material = new T.MeshBasicMaterial({map: poster, toneMapped: false, depthWrite: false});
    const shell = new T.Mesh(geometry, material);
    shell.name = 'Full spherical video';
    shell.rotation.y = -Math.PI / 2 + source.heading;
    shell.frustumCulled = false;
    shell.renderOrder = -10;
    parent.add(shell);
    const patch=source.nadir?coverNadir(parent,source.nadir):null;

    if(source.id==='kamakura'){
        // Keep every equirectangular UV and the full upper sphere. Rays looking
        // down meet the same street plane as the picnic and the moving feet.
        const floor={value:-.78},captureHeight={value:seated?.12:0},markerPosition=new T.Vector3();let marker;
        material.onBeforeCompile=shader=>{
            shader.uniforms.kamakuraStreet=floor;
            shader.uniforms.kamakuraCapture=captureHeight;
            shader.vertexShader='uniform float kamakuraStreet; uniform float kamakuraCapture; varying vec3 kamakuraSourcePoint;\n'+shader.vertexShader;
            shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
                vec3 direction=normalize(position);
                float floorBlend=smoothstep(.015,.155,-direction.y);
                float inverseDepth=mix(1./65.,max(1./65.,direction.y/(kamakuraStreet-kamakuraCapture)),floorBlend);
                vec3 transformed=direction/inverseDepth;
                kamakuraSourcePoint=transformed;
                transformed.y+=kamakuraCapture;
            `);
            // Perspective interpolation of the reshaped positions recovers the
            // exact reference ray per pixel even across the distant ground join.
            // Interpolating sphere UVs here would smear content within each triangle.
            shader.fragmentShader='varying vec3 kamakuraSourcePoint;\n'+shader.fragmentShader;
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
                vec3 sourceRay=normalize(kamakuraSourcePoint);
                vec2 streetUV=vec2(fract(atan(sourceRay.z,sourceRay.x)/6.28318530718),
                                   .5+asin(clamp(sourceRay.y,-1.,1.))/3.14159265359);
            `+T.ShaderChunk.map_fragment.replace(/\bvMapUv\b/g,'streetUV'));        };
        material.customProgramCacheKey=()=>'kamakura-reference-ray-film';
        shell.onBeforeRender=()=>{
            marker??=parent.getObjectByName('Kamakura street plane');
            if(marker){
                marker.getWorldPosition(markerPosition);parent.worldToLocal(markerPosition);
                floor.value=markerPosition.y;
            }
            if(patch){patch.mesh.position.y=floor.value+.0005;patch.mesh.scale.setScalar(-floor.value/1.43);patch.mesh.updateMatrixWorld(true);}
        };
    }
    let compatible = false;
    video.onloadedmetadata = () => {
        compatible = video.videoWidth === 2 * video.videoHeight;
        if (!compatible) {
            video.pause();
            onError('这段影片需要 2:1 的完整球幕片源。');
        }
    };
    video.onloadeddata = () => {
        if (compatible) {
            material.map = film;
            material.needsUpdate = true;
        }
    };
    video.onerror = () => onError('球幕片源暂时无法播放。返回书桌后可以重新进入。');
    video.src = source.video;

    return {
        get ready() { return compatible && video.readyState >= 2; },
        setGain(gain) { video.volume=source.volume*gain; },
        play(initialGain=1) {
            if (video.readyState > 0 && !compatible) return;
            video.volume = source.volume*initialGain;
            video.muted = source.volume === 0;
            video.play().catch(error => {
                if (error.name !== 'AbortError') onError('点一下画面即可继续播放球幕。');
            });
        },
        pause() { video.pause(); },
        dispose() {
            video.onloadeddata = video.onloadedmetadata = video.onerror = null;
            video.pause();
            video.removeAttribute('src');
            video.load();
            video.remove();
            shell.removeFromParent();
            patch?.dispose();
            poster.dispose();
            film.dispose();
            geometry.dispose();
            material.dispose();
        }
    };
}

function coverNadir(parent,source){
    const grain=new T.TextureLoader().load(source);
    grain.colorSpace=T.SRGBColorSpace;grain.anisotropy=8;
    grain.wrapS=grain.wrapT=T.MirroredRepeatWrapping;
    grain.repeat.set(3.2,3.2);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');
    const edge=ctx.createRadialGradient(64,64,0,64,64,63);
    edge.addColorStop(0,'#fff');edge.addColorStop(.57,'#fff');edge.addColorStop(1,'#000');
    ctx.fillStyle=edge;ctx.fillRect(0,0,128,128);
    const alpha=new T.CanvasTexture(canvas);
    const material=new T.MeshBasicMaterial({map:grain,alphaMap:alpha,transparent:true,
        depthWrite:false,toneMapped:false});
    const mesh=new T.Mesh(new T.CircleGeometry(.85,64),material);
    mesh.rotation.x=-Math.PI/2;mesh.position.y=-1.43;
    mesh.name='Foreground ground under the fixed spherical camera';
    parent.add(mesh);
    return {mesh,dispose(){mesh.removeFromParent();mesh.geometry.dispose();grain.dispose();alpha.dispose();material.dispose()}};
}

function windowSnow(material,path,heading){
    const mask=new T.TextureLoader().load(path);
    const clock={value:0};
    material.onBeforeCompile=shader=>{
        shader.uniforms.snowTime=clock;
        shader.uniforms.snowMask={value:mask};
        shader.uniforms.snowHeading={value:heading};
        shader.fragmentShader=`
            uniform float snowTime;
            uniform float snowHeading;
            uniform sampler2D snowMask;
            float snowRandom(vec2 p) {
                return fract(sin(dot(p,vec2(126.4,278.7)))*43758.547);
            }
            float snowLayer(vec2 uv,float cells,float speed,float size,float seed) {
                vec2 p=uv*cells+vec2(-snowTime*speed*.31,snowTime*speed);
                p.x+=.35*sin(p.y*.24+snowTime*.62+seed);
                vec2 id=floor(p)+vec2(seed,seed*1.8);
                float n=snowRandom(id);
                vec2 center=.23+.54*vec2(n,snowRandom(id+23.4));
                vec2 offset=(fract(p)-center)*vec2(1.,.78);
                float distanceToFlake=length(offset);
                float radius=size*(.66+.53*n);
                return (1.-smoothstep(radius*.20,radius,distanceToFlake))*step(.32,n);
            }
        `+shader.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            float aperture=texture2D(snowMask,vMapUv).r;
            if(aperture>.02){
                vec2 uv=vMapUv*vec2(2.,1.);
                float bearing=vMapUv.x*6.2831853-snowHeading;
                vec2 eye=vec2(dot(cameraPosition.xz,vec2(-cos(bearing),-sin(bearing))),cameraPosition.y);
                float flakes=.30*snowLayer(uv+eye*.015,178.,1.33,.10,7.)
                    +.48*snowLayer(uv+eye*.031,103.,1.57,.106,31.)
                    +.69*snowLayer(uv+eye*.062,67.,1.72,.104,61.)
                    +.81*snowLayer(uv+eye*.096,41.,1.95,.096,93.);
                float veil=.07+.033*sin(uv.x*36.+uv.y*19.-snowTime*.63);
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.93,1.),aperture*min(.94,flakes+veil));
            }
        `);
    };
    material.customProgramCacheKey=()=> 'mutianyu-window-snow';
    return {step(time){clock.value=time},dispose(){mask.dispose()}};
}

function sphericalPhoto(parent,source,onError,seated){
    let ready=false,disposed=false;
    const geometry=new T.SphereGeometry(65,100,64);
    geometry.scale(-1,1,1);
    if(seated&&source.variant==='great-wall'){
        // Project the fixed photograph onto the tower room. Lowering the eye
        // now raises the nearby sill while the verticals stay upright.
        const vertices=geometry.attributes.position;
        const direction=new T.Vector3();
        for(let i=0;i<vertices.count;i++){
            direction.fromBufferAttribute(vertices,i).normalize();
            const distance=Math.min(3.0/Math.max(Math.abs(direction.x),.001),
                3.8/Math.max(Math.abs(direction.z),.001),
                direction.y<0?1.18/-direction.y:2.55/Math.max(direction.y,.001));
            direction.multiplyScalar(distance);
            vertices.setXYZ(i,direction.x,direction.y+.30,direction.z);
        }
        vertices.needsUpdate=true;geometry.computeBoundingSphere();
    }
    const material=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,depthWrite:false});
    const snow=source.snowMask?windowSnow(material,source.snowMask,source.heading??0):null;
    const shell=new T.Mesh(geometry,material);
    shell.visible=false;shell.frustumCulled=false;shell.renderOrder=-10;
    shell.rotation.y=-Math.PI/2+(source.heading??0);
    parent.add(shell);
    const texture=new T.TextureLoader().load(source.photo,loaded=>{
        if(disposed)return;
        if(loaded.image.width!==2*loaded.image.height){
            onError('全景照片的尺寸不正确');
            return;
        }
        loaded.colorSpace=T.SRGBColorSpace;
        loaded.wrapS=T.RepeatWrapping;
        material.map=loaded;material.needsUpdate=true;
        shell.visible=ready=true;
    },undefined,()=>{if(!disposed)onError('回忆暂时无法打开')});
    return {
        get ready(){return ready},
        get negativeSource(){return texture.image},step:snow?.step,
        dispose(){disposed=true;snow?.dispose();shell.removeFromParent();texture.dispose();geometry.dispose();material.dispose()}
    };
}
