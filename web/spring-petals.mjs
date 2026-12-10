import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Measured in the 2:1 spring panorama. Each entry is a crown, including those
// behind the visitor. The near pair overhang the path on either side.
const crowns=[
    {u:.374,v:.278,distance:2.10,spread:.89,near:22,far:13},
    {u:.445,v:.151,distance:1.43,spread:.50,near:19,far:0},
    {u:.493,v:.339,distance:7.6,spread:1.25,near:0,far:29},
    {u:.578,v:.268,distance:2.00,spread:.93,near:23,far:17},
    {u:.794,v:.252,distance:2.35,spread:.83,near:12,far:12},
    {u:.933,v:.314,distance:5.0,spread:1.08,near:0,far:21},
    {u:.944,v:.238,distance:1.58,spread:.67,near:17,far:0},
    {u:.012,v:.327,distance:3.94,spread:.87,near:10,far:15},
    {u:.104,v:.252,distance:2.02,spread:.86,near:15,far:17}
];

export async function springPetals(root){
    const {scene}=await new GLTFLoader().loadAsync('/cherry-petal-lod.glb');
    const [near,far]=scene.children;
    if(!near?.isMesh||!far?.isMesh)throw Error('Missing sakura meshes');
    let seed=39075;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const material=near.material;
    const textures=new Set(Object.values(material).filter(value=>value?.isTexture));
    material.side=T.DoubleSide;
    material.roughness=.84;
    material.roughnessMap=null;
    material.metalness=0;
    material.metalnessMap=null;
    material.normalScale.multiplyScalar(.48);
    material.emissive.setHex(0xd97e96);
    material.emissiveIntensity=.14;
    const palettes=[0xffeaf2,0xffc5d6,0xfddbe0,0xffefe8,0xf6b7cb].map(color=>new T.Color(color));
    const transform=new T.Object3D();
    const layers=[];
    for(const [lod,part] of [['near',near],['far',far]]){
        for(const tree of crowns){
            if(!tree[lod])continue;
            const petals=[],bounds=new T.Box3();
            const bearing=tree.u*Math.PI*2;
            const centerX=-Math.sin(bearing)*tree.distance;
            const centerZ=Math.cos(bearing)*tree.distance;
            const top=Math.tan((.5-tree.v)*Math.PI)*tree.distance;
            for(let i=0;i<tree[lod];i++){
                const angle=random()*Math.PI*2,spread=tree.spread*Math.sqrt(random());
                const start=top+(random()-.5)*.95;
                const floor=-1.36+random()*.14;
                const life=(start-floor)/(.24+random()*.31);
                const x=centerX+Math.cos(angle)*spread,z=centerZ+Math.sin(angle)*spread;
                petals.push({
                    x,z,
                    floor,start,life,phase:random()*life,
                    wave:.24+random()*.48,flutter:.97+random()*1.50,twist:.65+random()*1.23,
                    roll:(.50+random()*.61)*(i%2?-1:1),
                    size:(lod==='near'?.028:.017)+random()*(lod==='near'?.018:.016),
                    turn:angle,color:palettes[Math.floor(random()*palettes.length)]
                });
                bounds.expandByPoint(new T.Vector3(x-.80,floor-.12,z-1.0));
                bounds.expandByPoint(new T.Vector3(x+1.12,start+.12,z+.57));
            }
            const mesh=new T.InstancedMesh(part.geometry,material,petals.length);
            const side=Math.cos(bearing)>0?'rear crown':'front crown';
            mesh.name=`Tripo sakura • ${side} • ${lod}`;
            mesh.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            petals.forEach(({color},index)=>mesh.setColorAt(index,color));
            root.add(mesh);layers.push({mesh,petals});
        }
    }
    let beginning=null;
    function step(time){
        beginning??=time;
        const t=time-beginning;
        for(const {mesh,petals} of layers){
            for(let i=0;i<petals.length;i++){
                const petal=petals[i];
                const age=(t+petal.phase)%petal.life,fraction=age/petal.life;
                const ripple=petal.turn+age*petal.flutter;
                const size=petal.size*Math.min(1,age/.8,(1-fraction)*petal.life/.7);
                transform.position.set(
                    petal.x+Math.sin(ripple*.62)*petal.wave+.32*fraction,
                    T.MathUtils.lerp(petal.start,petal.floor,fraction)+.065*Math.sin(ripple*1.15),
                    petal.z+Math.cos(ripple*.54)*petal.wave*.68-.44*fraction);
                transform.rotation.set(petal.turn+age*petal.roll+.34*Math.sin(ripple),
                    petal.turn+age*petal.twist,.47*Math.sin(ripple*.83),'YXZ');
                transform.scale.setScalar(size);
                transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
            }
            mesh.instanceMatrix.needsUpdate=true;
        }
    }
    return {step,dispose(){for(const texture of textures)texture.dispose()}};
}
