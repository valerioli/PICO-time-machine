import * as T from 'three';
import {printNow} from './negative.mjs';
import {fittedProp} from '/memory-prop-shell.mjs';
import {detailedProps} from '/volunteer-set.mjs';

const picnicModels=[
 ['picnic-bento-tripo',[.224,.1105,.320],.073],
 ['picnic-flask-tripo',[.071,.262,.071],.209],
 ['picnic-woven-mat-tripo',[1.20,.009,.94]],
 ['picnic-origami-tripo',[.165,.092,.213]],
 ['picnic-album-tripo',[.180,.034,.256]],
 ['picnic-ticket-wallet-tripo',[.205,.014,.37]],
 ['picnic-bento-meal-tripo',[.165,.033,.281]]
];

const down=new T.Vector3(0,-1,0);
function upperSurface(parent,object,x,z,maximum,fallback){
    object.updateWorldMatrix(true,true);
    const origin=parent.localToWorld(new T.Vector3(x,maximum,z));
    const hit=new T.Raycaster(origin,down).intersectObject(object,true)[0];
    return hit?parent.worldToLocal(hit.point).y:fallback;
}

function setWings(model){
    const wings=[];
    model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const source=mesh.geometry.getAttribute('position');
        const pose=source.clone();
        for(let i=0;i<source.count;i++){
            const bend=T.MathUtils.smoothstep(Math.abs(source.getZ(i)),.030,.105);
            pose.setY(i,source.getY(i)+bend*.033);
        }
        mesh.geometry.morphAttributes.position=[pose];
        mesh.updateMorphTargets();wings.push(mesh);
    });
    return wings;
}

export async function createPicnicSet(parent){
    const results=await Promise.allSettled([
        new T.TextureLoader().loadAsync('/kamakura-quiet-360.jpg'),
        ...picnicModels.map(([name,size,seam])=>fittedProp('/'+name+'.glb',size,seam))
    ]);
    if(results.some(result=>result.status==='rejected')){
        for(const item of results)if(item.status==='fulfilled')item.value.dispose();
        throw Error('A Kamakura picnic asset could not be loaded');
    }
    const [image,...models]=results.map(result=>result.value);
    // Use the same photograph that was on the desk. A missing print is optional.
    const print=await new T.TextureLoader().loadAsync('/mutianyu-card.webp').catch(()=>null);
    const [boxShell,bottleShell,woven,craneShell,albumShell,wallet,meal]=models;
    const k=detailedProps(parent),{root,mat,group,mesh,box,cyl,face,artwork,action}=k;
    const lacquer=mat(0x7c382d,.30,.13),steel=mat(0xbac3b5,.36,.68),tea=mat(0x716744,.30);
    const floor=-.835;
    const ground=group(root,.38,floor,-1.14,-.018);ground.name='Kamakura street plane';

    const bento=group(root,.10,floor,-1.15,.09);bento.name='Kamakura lacquer bento';
    box(bento,0,.049,0,.298,.006,.189,lacquer,.008);
    const lid=group(bento,0,.100,0);box(lid,0,-.025,0,.297,.003,.186,lacquer,.002);
    const bentoAction=action('picnic-bento',lid,{gesture:'grip',point:[-.10,.008,.046],axis:[-.75,.16,-.58],radius:.047,travel:.11},[0,1],a=>{
        lid.position.set(-.12*a,.100-.071*a+.034*Math.sin(Math.PI*a),-.224*a);
        lid.rotation.y=.15*a;
    });

    const flask=group(root,.39,floor,-1.46,-.10);flask.name='Kamakura vacuum flask';
    cyl(flask,0,.210,0,.024,.024,.003,steel);cyl(flask,0,.212,0,.020,.020,.002,tea);
    const cap=group(flask,0,.220,0);
    const liner=mat(0xb7b59e,.42,.31);liner.side=T.DoubleSide;
    mesh(cap,new T.CylinderGeometry(.020,.022,.025,28,1,true),liner,0,.0018,0);
    cyl(cap,0,.014,0,.020,.020,.002,liner);
    const lip=mesh(cap,new T.TorusGeometry(.022,.0015,6,32),steel,0,-.011,0);lip.rotation.x=Math.PI/2;
    const flaskAction=action('picnic-flask',cap,{gesture:'turn',point:[.019,.012,.009],axis:[0,1,0],radius:.04,travel:.96},[1,0],a=>{
        const park=T.MathUtils.smoothstep(a,.47,1);
        cap.rotation.y=-a*1.29;cap.rotation.z=park*Math.PI;
        cap.position.set(.097*park,.220+.026*Math.sin(Math.PI*a)-.176*park,.018*park);
    });

    const crane=group(root,.26,floor,-.89,-.28);crane.name='Kamakura washi crane';
    const wings=setWings(craneShell.base);
    const craneAction=action('picnic-origami',crane,{gesture:'press',point:[-.064,.039,.003],axis:[0,-1,0],radius:.044,travel:.019},[0,-1],a=>{
        for(const wing of wings)wing.morphTargetInfluences[0]=a;
    },false);

    const album=group(root,.74,floor,-1.36,-.16);album.name='Kamakura family album';
    const pageArt=second=>artwork(640,416,(c,w,h)=>{
        c.fillStyle='#e8dcc1';c.fillRect(0,0,w,h);
        const im=image.image,r=second?.60:.46;
        c.fillStyle='#f8f2df';c.fillRect(32,24,372,320);
        if(second&&printNow()){
            c.fillStyle='#71604a';c.fillRect(0,0,w,h);
            c.save();c.translate(316,207);c.rotate(-.033);
            c.shadowColor='#1d1610';c.shadowBlur=14;c.shadowOffsetY=7;
            c.drawImage(printNow().canvas,-259,-188,518,376);c.restore();
            for(const [x,y] of [[72,31],[512,380]]){c.fillStyle='#f7dbaaac';c.fillRect(x,y-15,76,28)}
            return;
        }
        if(second&&print){
            const photo=print.image,scale=Math.max(344/photo.width,286/photo.height);
            c.drawImage(photo,(photo.width-344/scale)/2,(photo.height-286/scale)/2,344/scale,286/scale,46,38,344,286);
            c.fillStyle='#62443a';c.font='bold 31px serif';c.fillText('那年冬天',423,103);
            c.font='25px serif';c.fillText('等一张照片',423,152);c.fillText('慕田峪',423,238);c.fillText('2008',423,280);
            c.fillStyle='#ad716e';c.fillRect(48,365,531,2);
            return;
        }
        c.drawImage(im,Math.floor(im.width*r),Math.floor(im.height*.31),Math.floor(im.width*.14),Math.floor(im.height*.30),46,38,344,286);
        c.fillStyle='#655e55';c.font='bold 31px serif';c.fillText(second?'春の記憶':'海まで歩く',423,103);
        c.fillText(second?'また来よう':'家族の一日',423,153);c.font='22px serif';c.fillText('KAMAKURA',425,238);c.fillText('2026 · 04',425,279);
        c.fillStyle='#ad716e';c.fillRect(48,365,531,2);c.font='21px serif';c.fillText('鎌倉　春の手帖',53,393);
    });
    const spread=face(album,.005,.034,0,.218,.149,pageArt(true),true);
    print?.dispose();
    spread.userData.moving=true;
    const page=group(album,-.104,.035,0);
    const leaf=face(page,.109,.0006,0,.217,.149,pageArt(false),true);leaf.userData.moving=true;
    leaf.material.side=T.DoubleSide;
    // A print folded into the spread rises with the leaf; the album hit shape stays on the original page.
    const crease=group(album,.005,.035,.070);
    const mounted=!!printNow();
    if(mounted){
        spread.material.color.setHex(0xcdbda4);
        crease.userData.moving=true;crease.add(spread);spread.position.set(0,0,-.070);
    }
    const albumAction=action('picnic-album',page,{gesture:'grip',point:[.169,.002,.043],axis:[-.70,.58,0],radius:.045,travel:.10},[-1,0],a=>{
        if(mounted)crease.rotation.x=.86*a*a;
        page.rotation.z=a*2.45;leaf.position.y=.0006+.003*Math.sin(a*Math.PI);
    });

    const ticketBase=group(root,.58,floor,-1.00,-.12);ticketBase.name='Kamakura linen ticket wallet';
    for(const prop of [bento,flask,crane,album])prop.userData.moving=true;
    k.pack();
    for(const [asset,holder] of [[boxShell.base,bento],[boxShell.top,lid],[bottleShell.base,flask],[bottleShell.top,cap],
        [woven.base,ground],[craneShell.base,crane],[albumShell.base,album],[wallet.base,ticketBase],[meal.base,bento]]){
        if(holder!==ground)asset.rotation.y=-Math.PI/2;
        holder.add(asset);
    }
    woven.base.position.y=.0007;
    boxShell.top.position.y=-.100;bottleShell.top.position.y=-.220;meal.base.position.y=.054;
    for(const prop of [bento,flask,crane,album,ticketBase]){
        prop.position.y=upperSurface(root,woven.base,prop.position.x,prop.position.z,floor+.05,floor+.004)+.0005;
    }
    const albumTop=upperSurface(album,albumShell.base,.012,0,.045,.031);
    if(mounted)crease.position.y=albumTop+.0013;else spread.position.y=albumTop+.0013;page.position.y=albumTop+.0016;
    const ticketTop=upperSurface(ticketBase,wallet.base,0,0,.028,.009);
    bentoAction.reference=bento;flaskAction.reference=flask;craneAction.reference=crane;albumAction.reference=album;
    return {ticketBase,ticketTop,extras:[bentoAction,flaskAction,craneAction,albumAction],dispose(){
        for(const model of models)model.dispose();image.dispose();k.dispose();
    }};
}
