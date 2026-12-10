export const chapters = [
    {
        id:'shanghai', year:2000, place:'上海', title:'石库门守岁', icon:[0,0],
        model:'calendar', keepsake:'二〇〇〇年老黄历', variant:'courtyard',
        action:'撕下门边的最后一页日历',
        voice:'longniuniu_v3', voiceTake:'childhood', voiceRate:.97,
        arrival:'你来啦！我给你留了个最大的汤圆。等我数到三，你把日历撕下来。咱俩一起抬头看。一、二、三！',
        finish:'哇，好大一朵！你别松手。等我们长大了，还一起看烟花，好不好？'
    },
    {
        id:'beijing', year:2008, place:'北京 · 慕田峪', title:'换班前拍一张', artwork:'/mutianyu-card.webp',
        model:'keepsake-seoul-camera', keepsake:'第一次合照的相机', variant:'great-wall',
        photo:'/mutianyu-winter-2008.jpg', snowMask:'/mutianyu-winter-mask.png', heading:.68, stroke:68,
        souvenirScale:.578, souvenirYaw:2.94,
        action:'拨动相机右侧的过片杆，再按亮起的快门',
        voice:'longanqin_v3', voiceTake:'classmate-camera', voiceRate:1.03,
        arrival:'诶，趁老师还没来换班，帮我拍一张吧。先拨一下右边那个小杆，再按快门。志愿者牌也拍进去啊。',
        finish:'你刚才是不是趁我闭眼拍的？算了，留着吧。等考完试，咱俩再来一趟。'
    },
    {
        id:'bled', year:2018, place:'布莱德湖', title:'骑到湖边那天', artwork:'/bled-icon.webp',
        model:'keepsake-bicycle-bell-reference', keepsake:'黄铜自行车铃', variant:'bicycle',
        video:'/bled-memory-360.mp4', poster:'/bled-memory-360.jpg', heading:1.42+Math.PI/2, volume:0,
        souvenirScale:.27, souvenirYaw:.38,
        action:'敲一下右手边的车铃，也可以拨动车铃的小把手',
        voice:'longanqin_v3', voiceTake:'anqin', voiceRate:1, stroke:54,
        arrival:'老公，你看这湖，真好看。谢谢你送我这辆车啊。你拨一下铃，我特别喜欢这个声音。',
        finish:'你也喜欢吧？这个铃送你，装你那辆车上。下次换你带我出来。'
    },
    {
        id:'kamakura', year:2026, place:'镰仓', title:'车票里的春天', artwork:'/kamakura-icon.webp',
        model:'picnic-train-ticket-tripo', keepsake:'夹着樱花的车票', variant:'cherry-path', stroke:62,
        video:'/kamakura-quiet-360.mp4', poster:'/kamakura-quiet-360.jpg', heading:0, volume:.45,
        nadir:'/kamakura-nadir-grain.jpg',
        souvenirScale:.55, souvenirYaw:.02,
        action:'抓住野餐垫上的折票，向右摊开',
        voice:'longanqin_v3', voiceTake:'family', voiceRate:1,
        arrival:'慢一点，她还蹲在后边捡花瓣呢。咱们的车票还在吧？你打开，我帮她把这片夹进去。',
        finish:'她刚问我，爸爸以前是不是也爱发呆。我说可不是。第一次给我拍照，还正好赶上我闭眼。'
    }
].sort((a,b)=>a.year-b.year);

export const futureMemory={
    id:'future', year:2048, place:'东京 · 雨夜', variant:'lookout',
    action:'按开通信盘的卡扣',
    voice:'senior',
    voiceTake:'senior-pikko', voiceRate:.96,
    arrival:'老伴，你这副 PICO 眼镜啊，戴了这么多年，还是看得清。它比咱俩还精神呢。哎，拍吧。我尽量不闭眼。',
    spoken:{arrival:'老伴，你这副皮扣眼镜啊，戴了这么多年，还是看得清。它比咱俩还精神呢。哎，拍吧。我尽量不闭眼。'}
};

export const chapterMusic={
    shanghai:{level:.23},
    beijing:{demo:'2008-thousand-mountains.m4a',level:.23},
    bled:{demo:'2018-waiting-for-you.m4a',level:.23},
    kamakura:{demo:'2026-1991.m4a',fallback:'kamakura-memory-score.mp3',level:.22},
    future:{demo:'2048-one-more-time.m4a',level:.23}
};

export function dialogueFile(chapter,stage){
    const take=chapter.voiceTake?'-'+chapter.voiceTake:'';
    return `memory-${chapter.id}-${stage}${take}.wav`;
}

export const keepsakePrompts = {
    'cherry-petal-hero':'One single fallen Yoshino cherry blossom petal, a real Japanese sakura specimen measured 19 millimeters long and 11 millimeters wide. The broad rounded tip has one shallow natural notch and two uneven shoulders, tapering to a narrow intact base. Thin curved and gently twisted lamina with a satin ivory pink upper face, whisper pink underside, a slightly deeper blush at the base, barely visible branching veins and delicate uneven translucent rim. Very thin in side profile, full three-dimensional curvature visible from its front, back and side; no chunky volume. Full UV mapped petal mesh and high resolution physical textures. Isolated clear edges with no stalk, flower center, other petals, leaves, text, watermark, mounting board, ground, pedestal or background. One natural lightweight petal only, matte, no glossy plastic or glow.',
    'keepsake-beijing-ticket':'One isolated realistically thin worn folded ivory paper ticket from a stadium ceremony, early 2000s. Real proportions: length 19 centimeters, height 7 centimeters, paper only 0.35 millimeter thick. Exact matte fibrous pale ivory cardstock, faded oxblood red stencilled print, a dark red perforated section at the right end, softly worn edges, one clear crease halfway across the length, the two halves slightly unfolded into a shallow angle. Lying face up on the XZ plane, all sides and actual folded structure modeled. Printed ticket style with only a tiny understated 08.08.2008 date. Restrained paper color, surface speckles and a slight coffee stain. The model is the single piece of paper only, without any stand, base, block, envelope, metal, props, background, watermark, flag, or logo.',
    'keepsake-seoul-camera':'A single photoreal museum quality full three-dimensional 1970s silver-and-black compact manual film rangefinder camera, no logos, no text. Important robust flat base and no separate stand. Precisely beveled brushed machined aluminum housing, dark pebbled leather panels, clear black and blue lens layers, ruby mechanical flash sync dot, fine brass knurling on top, slightly worn edges, firmly tucked short charcoal embroidered wrist strap. Product-scale antique, physically based material textures, exceptionally restrained high resolution. Complete isolated body from all sides, no backdrop scenery, no hands, no text.',
    'keepsake-metro-watch':'One isolated beautiful substantial antique railroad pocket watch opened to about 105 degrees, circular warm ivory dial with discreet dark index ticks, two slender blue steel hands, dark polished aged solid brass hinged lid, ridged crown and small compact woven warm dark red strap that stays within the asset silhouette. A museum collectible, photoreal solid geometry and accurate warm metal reflections, small scratches on brass edge, no background no support no text or brand. All sides modelled, rim remains circular.',
    'keepsake-lighthouse':'Museum-quality scale model of a single conical white Australian historic lighthouse with thin black iron gallery railings, individual small dark blue and amber glazing panes, colored glass Fresnel faceted lens at top, cream masonry with light weathering and compact rough sandstone platform only as grounded base. Full miniature tall silhouette. Rich photoreal PBR surface detail, no inscription, no logos, no seascape, no extra houses, no image border, no scene backdrop.',
    'keepsake-bicycle-bell':'A single complete physical vintage bicycle thumb bell, sentimental collectible with photorealistic PBR. About 9 cm diameter in real life, compact satisfying form. Scuffed warm solid brass half-dome, seam ring, green enamel lower shell, a clearly modeled thumb-operated dark brass striker with rounded pad, robust mounting clasp beneath, two nearly black steel screws. A small faded red fabric ribbon tied through the clasp, with two short rounded ends, remains within the silhouette. The underside of the clasp is balanced flat for display. No mount platform, no writing, no numbers, no logo, no other objects or environment. All sides accurately shaped, fine believable polished details.'
};
