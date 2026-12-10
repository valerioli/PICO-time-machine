import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

function clamp01(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

function makeCanvasTexture(width, height, draw, {srgb = true, repeat = [1, 1], anisotropy = 8, clamp = false} = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    tex.wrapS = tex.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
}

function createContactShadowTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.08, w * 0.5, h * 0.5, w * 0.48);
        g.addColorStop(0, 'rgba(12, 6, 3, 0.72)');
        g.addColorStop(0.55, 'rgba(14, 7, 4, 0.42)');
        g.addColorStop(1, 'rgba(14, 7, 4, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    }, {srgb: true, clamp: true});
}

function createWalnutPBR() {
    const map = makeCanvasTexture(1024, 512, (ctx, w, h) => {
        const img = ctx.createImageData(w, h);
        const d = img.data;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const warp = Math.sin(x * 0.011 + y * 0.022) * 10 + Math.sin(x * 0.029 - y * 0.017) * 3.5;
                const grain = Math.sin((y + warp) * 0.24) * 0.5 + Math.sin((y + warp) * 0.68) * 0.25;
                const pore = Math.pow(0.5 + 0.5 * Math.sin(x * 0.08 + y * 1.9 + warp), 9) * -22;
                const edgeWear = (y < 26 || y > h - 26) ? 14 : 0;
                const v = grain * 15 + pore + edgeWear;
                const p = (y * w + x) * 4;
                d[p] = Math.max(0, Math.min(255, 86 + v));
                d[p + 1] = Math.max(0, Math.min(255, 49 + v * 0.65));
                d[p + 2] = Math.max(0, Math.min(255, 27 + v * 0.42));
                d[p + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    });
    const rough = makeCanvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#6c6c6c';
        ctx.fillRect(0, 0, w, h);
        const rand = makeRng(901);
        for (let i = 0; i < 420; i++) {
            const v = Math.floor(82 + rand() * 58);
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(rand() * w, rand() * h, 18 + rand() * 54, 1.5);
        }
    }, {srgb: false});
    const bump = map.clone();
    bump.colorSpace = T.NoColorSpace;
    bump.needsUpdate = true;
    return {map, rough, bump};
}

function createLeatherPBR({base = '#6b3b1f', shadow = '#3d1d0d', scuff = '#96613a', seed = 101, stitch = true} = {}) {
    const map = makeCanvasTexture(1024, 1024, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w * 0.48, h * 0.42, w * 0.08, w * 0.5, h * 0.5, w * 0.68);
        g.addColorStop(0, base);
        g.addColorStop(1, shadow);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        const rand = makeRng(seed);
        // Organic pebbled leather cells
        for (let i = 0; i < 15000; i++) {
            const x = rand() * w;
            const y = rand() * h;
            const r = 1.0 + rand() * 2.4;
            ctx.fillStyle = rand() > 0.46 ? 'rgba(255, 212, 165, 0.058)' : 'rgba(18, 7, 2, 0.115)';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        // Subtle worn scuffs & creases from years of travel
        ctx.strokeStyle = scuff;
        ctx.globalAlpha = 0.16;
        for (let i = 0; i < 65; i++) {
            const x = rand() * w;
            const y = rand() * h;
            const len = 24 + rand() * 88;
            const ang = (rand() - 0.5) * 1.1;
            ctx.lineWidth = 1.2 + rand() * 2.4;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5 + (rand() - 0.5) * 16, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // Edge burnish patina + waxed linen saddle stitching
        ctx.strokeStyle = 'rgba(22, 9, 4, 0.44)';
        ctx.lineWidth = 16;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        if (stitch) {
            ctx.strokeStyle = 'rgba(232, 198, 142, 0.66)';
            ctx.lineWidth = 3.2;
            ctx.setLineDash([12, 8]);
            ctx.strokeRect(32, 32, w - 64, h - 64);
            ctx.setLineDash([]);
        }
    });

    const bump = makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#7e7e7e';
        ctx.fillRect(0, 0, w, h);
        const rand = makeRng(seed + 77);
        for (let i = 0; i < 7200; i++) {
            const v = Math.floor(88 + rand() * 84);
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.beginPath();
            ctx.arc(rand() * w, rand() * h, 1.1 + rand() * 2.1, 0, Math.PI * 2);
            ctx.fill();
        }
    }, {srgb: false, repeat: [2, 2]});

    const rough = makeCanvasTexture(512, 512, (ctx, w, h) => {
        // Oil-worn sheen in center, matte edges
        const g = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.08, w * 0.5, h * 0.5, w * 0.62);
        g.addColorStop(0, '#6e6e6e');
        g.addColorStop(1, '#aeaeae');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const rand = makeRng(seed + 199);
        for (let i = 0; i < 600; i++) {
            const v = Math.floor(90 + rand() * 75);
            ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
            ctx.beginPath();
            ctx.arc(rand() * w, rand() * h, 4 + rand() * 14, 0, Math.PI * 2);
            ctx.fill();
        }
    }, {srgb: false});

    return {map, bump, rough};
}

function createAgedBrassPBR() {
    const map = makeCanvasTexture(512, 512, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#cfb06b');
        g.addColorStop(0.5, '#b68e46');
        g.addColorStop(1, '#8c6a30');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const rand = makeRng(311);
        for (let i = 0; i < 900; i++) {
            const y = rand() * h;
            ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 240, 195, 0.09)' : 'rgba(42, 26, 8, 0.12)';
            ctx.fillRect(rand() * w, y, 22 + rand() * 90, 1.2);
        }
    });
    const rough = makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#5c5c5c';
        ctx.fillRect(0, 0, w, h);
        const rand = makeRng(317);
        for (let i = 0; i < 520; i++) {
            const v = Math.floor(55 + rand() * 95);
            ctx.fillStyle = `rgba(${v},${v},${v},0.4)`;
            ctx.fillRect(rand() * w, rand() * h, 14 + rand() * 64, 2);
        }
    }, {srgb: false});
    return {map, rough};
}

function createWoolPBR() {
    const map = makeCanvasTexture(1024, 1024, (ctx, w, h) => {
        ctx.fillStyle = '#25392d';
        ctx.fillRect(0, 0, w, h);
        const bands = [
            {pos: 0, size: 152, color: 'rgba(118, 34, 30, 0.72)'},
            {pos: 320, size: 78, color: 'rgba(182, 134, 64, 0.52)'},
            {pos: 512, size: 152, color: 'rgba(118, 34, 30, 0.72)'},
            {pos: 832, size: 78, color: 'rgba(182, 134, 64, 0.52)'},
            {pos: 192, size: 16, color: 'rgba(232, 206, 154, 0.58)'},
            {pos: 704, size: 16, color: 'rgba(232, 206, 154, 0.58)'}
        ];
        for (const b of bands) {
            ctx.fillStyle = b.color;
            ctx.fillRect(b.pos, 0, b.size, h);
            ctx.fillRect(0, b.pos, w, b.size);
        }
        // Fine twill weave fibers
        const rand = makeRng(509);
        for (let y = 0; y < h; y += 4) {
            ctx.fillStyle = (y % 8 === 0) ? 'rgba(255,244,218,0.08)' : 'rgba(12,16,12,0.11)';
            ctx.fillRect(0, y, w, 2);
        }
        for (let i = 0; i < 4800; i++) {
            ctx.fillStyle = rand() > 0.5 ? 'rgba(240,226,198,0.06)' : 'rgba(15,10,8,0.08)';
            ctx.fillRect(rand() * w, rand() * h, 3, 2);
        }
    }, {repeat: [1.6, 1.6]});
    const bump = makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#787878';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 4) {
            for (let x = 0; x < w; x += 4) {
                const v = ((x + y) % 8 === 0) ? 176 : 86;
                ctx.fillStyle = `rgb(${v},${v},${v})`;
                ctx.fillRect(x, y, 2, 2);
            }
        }
    }, {srgb: false, repeat: [6, 6]});
    return {map, bump};
}

function createEnamelLidPBR() {
    const map = makeCanvasTexture(512, 320, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#225040');
        g.addColorStop(1, '#153429');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = '#e4d4b0';
        ctx.lineWidth = 9;
        ctx.strokeRect(18, 18, w - 36, h - 36);
        ctx.strokeStyle = '#bf934e';
        ctx.lineWidth = 3;
        ctx.strokeRect(30, 30, w - 60, h - 60);

        ctx.fillStyle = '#ede0c0';
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, 114, 70, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#972b22';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#a4271f';
        ctx.font = 'bold 84px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('M', w / 2, h / 2 - 4);

        ctx.fillStyle = '#382a20';
        ctx.font = 'bold 19px Georgia, serif';
        ctx.fillText('СОКОЛЬНИКИ · 1935', w / 2, h / 2 + 45);

        // Authentic dark-steel chipped enamel wear on corners & rim
        const chips = [[12, 16, 10], [w - 16, 14, 7], [w - 14, h - 14, 9], [22, h - 12, 6]];
        for (const [cx, cy, r] of chips) {
            ctx.fillStyle = '#261e1a';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7b5438';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
    }, {clamp: true});

    const rough = makeCanvasTexture(256, 160, (ctx, w, h) => {
        ctx.fillStyle = '#383838';
        ctx.fillRect(0, 0, w, h);
        const rand = makeRng(733);
        for (let i = 0; i < 160; i++) {
            const v = Math.floor(55 + rand() * 85);
            ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
            ctx.fillRect(rand() * w, rand() * h, 10 + rand() * 24, 1.2);
        }
    }, {srgb: false, clamp: true});

    return {map, rough};
}

function createTicketTexture() {
    return makeCanvasTexture(256, 128, (ctx, w, h) => {
        ctx.fillStyle = '#ece0be';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#a52e24';
        ctx.fillRect(0, 0, w, 24);
        ctx.fillStyle = '#f6ead0';
        ctx.font = 'bold 13px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('МОСКОВСКИЙ МЕТРОПОЛИТЕН', w / 2, 16);
        ctx.strokeStyle = '#8b6e4e';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 32, w - 20, h - 42);
        ctx.fillStyle = '#3a2518';
        ctx.font = 'bold 23px Georgia, serif';
        ctx.fillText('БИЛЕТ № 0842', w / 2, 74);
        ctx.font = '13px Georgia, serif';
        ctx.fillText('СОКОЛЬНИЧЕСКАЯ · 2023', w / 2, 102);
    }, {clamp: true});
}

function createSculptedBagBody(w, h, d) {
    // Subdivided rounded box with subtle organic lower-belly bulge & pinched top gusset
    const geo = new RoundedBoxGeometry(w, h, d, 6, 0.028);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const ny = y / (h * 0.5); // -1 bottom .. +1 top
        const nx = x / (w * 0.5);
        const nz = z / (d * 0.5);
        // Natural gravity settle: slightly wider/fuller near lower third, pinched near top rim
        const bulge = 1 + 0.075 * Math.exp(-Math.pow((ny + 0.35) * 1.4, 2)) - 0.055 * Math.max(0, ny);
        const pillow = 1 + 0.045 * (1 - nx * nx) * (1 - ny * ny);
        x *= bulge;
        z *= bulge * pillow;
        // Slight recessed dip along top center seam
        if (ny > 0.82 && Math.abs(nz) < 0.72) y -= 0.008 * (1 - nz * nz);
        pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
}

function createTuftedCushion(w, h, d) {
    // Sculpted vintage metro cushion with stitched channel ribs & soft rounded crown
    const geo = new RoundedBoxGeometry(w, h, d, 8, 0.036);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const ny = y / (h * 0.5);
        const nz = z / (d * 0.5);
        if (ny > 0.15) {
            // Subtle quilted ribs running across the bench width (every ~0.18m along Z)
            const rib = Math.abs(Math.sin(z * Math.PI * 5.2));
            const crown = Math.pow(rib, 0.32) * 0.014 * (1 - Math.pow(x / (w * 0.55), 4) * 0.35);
            y += crown * (1 - Math.pow(nz, 6) * 0.5);
        }
        pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
}

function addMesh(parent, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0], shadows = true) {
    const m = new T.Mesh(geometry, material);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = m.receiveShadow = shadows;
    parent.add(m);
    return m;
}

function addContactShadow(parent, shadowMat, x, y, z, sx, sz, rotY = 0) {
    const m = new T.Mesh(new T.PlaneGeometry(sx, sz), shadowMat);
    m.position.set(x, y, z);
    m.rotation.set(-Math.PI / 2, rotY, 0, 'YXZ');
    m.renderOrder = 1;
    parent.add(m);
    return m;
}

function buildFoldedWoolScarf(woolMat, fringeMat) {
    // Thick, softly folded double-layer wool scarf resting cleanly on the cushion (zero clipping)
    const group = new T.Group();
    const layerA = new RoundedBoxGeometry(0.28, 0.022, 0.24, 5, 0.01);
    const posA = layerA.attributes.position;
    for (let i = 0; i < posA.count; i++) {
        const x = posA.getX(i);
        const y = posA.getY(i);
        const z = posA.getZ(i);
        posA.setY(i, y + Math.sin(x * 16 + z * 9) * 0.0032);
    }
    layerA.computeVertexNormals();
    addMesh(group, layerA, woolMat, [0, 0.011, 0]);

    // Upper folded flap slightly offset at a natural angle
    const layerB = new RoundedBoxGeometry(0.25, 0.019, 0.21, 5, 0.009);
    const posB = layerB.attributes.position;
    for (let i = 0; i < posB.count; i++) {
        const x = posB.getX(i);
        const y = posB.getY(i);
        const z = posB.getZ(i);
        posB.setY(i, y + Math.cos(x * 14 - z * 11) * 0.0035);
    }
    layerB.computeVertexNormals();
    addMesh(group, layerB, woolMat, [0.015, 0.029, -0.01], [0, 0.14, 0]);

    // Rolled fold spine along the right edge
    addMesh(group, new T.CylinderGeometry(0.016, 0.016, 0.22, 16), woolMat, [0.132, 0.02, -0.005], [Math.PI / 2, 0, 0.06]);

    // Soft fringe tassels resting flush on the cushion to the aisle side (-X)
    for (let k = 0; k < 11; k++) {
        const zOff = (k / 10 - 0.5) * 0.20;
        const angle = (k % 3 - 1) * 0.14;
        addMesh(
            group,
            new T.CylinderGeometry(0.0028, 0.0022, 0.046, 6),
            fringeMat,
            [-0.158, 0.005, zOff],
            [0, angle, Math.PI / 2],
            false
        );
    }
    return group;
}

/**
 * Builds the Moscow Sokolniki vintage metro foreground aligned to the 3840x1920 CC0 carriage sphere.
 * Camera is at eye (0, 0, 0) looking down the center aisle (-Z); longitudinal bench, wooden sill,
 * chrome stanchion & satchel sit credibly along the RIGHT carriage side (+X), leaving the center
 * aisle completely open.
 *
 * Optional `options` hook for future high-res overrides without breaking `buildMetroSet(root)`:
 * - `options.bagModel`: optional THREE.Object3D (e.g. Tripo GLB shell) mounted inside the satchel anchor
 * - `options.leatherMap` / `options.woodMap` / `options.fabricMap`: optional THREE.Texture overrides
 */
export function buildMetroSet(root, options = {}) {
    const set = new T.Group();
    set.name = 'MetroSokolnikiForeground';
    root.add(set);

    const walnut = createWalnutPBR();
    const bagLeather = createLeatherPBR({base: '#6c3b1e', shadow: '#3a1c0c', scuff: '#9a653d', seed: 211, stitch: true});
    const seatLeather = createLeatherPBR({base: '#5d331b', shadow: '#35190b', scuff: '#845431', seed: 419, stitch: false});
    const brassPBR = createAgedBrassPBR();
    const wool = createWoolPBR();
    const enamel = createEnamelLidPBR();
    const ticketTex = createTicketTexture();
    const shadowTex = createContactShadowTexture();

    const ownedTextures = [
        walnut.map, walnut.rough, walnut.bump,
        bagLeather.map, bagLeather.bump, bagLeather.rough,
        seatLeather.map, seatLeather.bump, seatLeather.rough,
        brassPBR.map, brassPBR.rough,
        wool.map, wool.bump,
        enamel.map, enamel.rough,
        ticketTex, shadowTex
    ];

    const woodMat = new T.MeshStandardMaterial({
        map: options.woodMap ?? walnut.map,
        roughnessMap: walnut.rough,
        bumpMap: walnut.bump,
        bumpScale: 0.011,
        roughness: 0.42,
        metalness: 0.04
    });
    const darkTrimMat = new T.MeshStandardMaterial({
        map: options.woodMap ?? walnut.map,
        color: 0x7b5642,
        roughness: 0.48,
        metalness: 0.05
    });
    const creamWallMat = new T.MeshStandardMaterial({
        color: 0xc2ab6c,
        roughness: 0.56,
        metalness: 0.04
    });
    const chromeMat = new T.MeshStandardMaterial({
        color: 0xd9dde0,
        roughness: 0.21,
        metalness: 0.92
    });
    const seatLeatherMat = new T.MeshStandardMaterial({
        map: seatLeather.map,
        bumpMap: seatLeather.bump,
        bumpScale: 0.016,
        roughnessMap: seatLeather.rough,
        roughness: 0.62,
        metalness: 0.04
    });
    const bagLeatherMat = new T.MeshStandardMaterial({
        map: options.leatherMap ?? bagLeather.map,
        bumpMap: bagLeather.bump,
        bumpScale: 0.02,
        roughnessMap: bagLeather.rough,
        roughness: 0.55,
        metalness: 0.05
    });
    const strapLeatherMat = new T.MeshStandardMaterial({
        color: 0x43200f,
        bumpMap: bagLeather.bump,
        bumpScale: 0.012,
        roughness: 0.46,
        metalness: 0.05
    });
    const pipingMat = new T.MeshStandardMaterial({
        color: 0x2e1509,
        roughness: 0.52,
        metalness: 0.04
    });
    const suedeMat = new T.MeshStandardMaterial({
        color: 0x572019,
        roughness: 0.95,
        metalness: 0.01,
        side: T.DoubleSide
    });
    const brassMat = new T.MeshStandardMaterial({
        map: brassPBR.map,
        roughnessMap: brassPBR.rough,
        roughness: 0.34,
        metalness: 0.88
    });
    const brightBrassMat = new T.MeshStandardMaterial({
        map: brassPBR.map,
        color: 0xedd088,
        emissive: 0x3b2307,
        emissiveIntensity: 0.22,
        roughness: 0.25,
        metalness: 0.92
    });
    const woolMat = new T.MeshStandardMaterial({
        map: options.fabricMap ?? wool.map,
        bumpMap: wool.bump,
        bumpScale: 0.018,
        roughness: 0.93,
        metalness: 0.0
    });
    const fringeMat = new T.MeshStandardMaterial({
        color: 0xab804d,
        roughness: 0.95,
        metalness: 0.0
    });
    const enamelBodyMat = new T.MeshPhysicalMaterial({
        color: 0x1c4738,
        roughness: 0.24,
        metalness: 0.14,
        clearcoat: 0.65,
        clearcoatRoughness: 0.28
    });
    const enamelLidMat = new T.MeshPhysicalMaterial({
        map: enamel.map,
        roughnessMap: enamel.rough,
        roughness: 0.26,
        metalness: 0.1,
        clearcoat: 0.6,
        clearcoatRoughness: 0.3
    });
    const ticketMat = new T.MeshStandardMaterial({
        map: ticketTex,
        roughness: 0.84,
        metalness: 0.0,
        side: T.DoubleSide
    });
    const shadowMat = new T.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.88
    });

    // Warm overhead Sokolniki carriage tungsten lamps illuminating right bench & props
    const ceilingLamp = new T.PointLight(0xffd7a0, 2.4, 4.8, 1.5);
    ceilingLamp.position.set(0.15, 0.55, -1.05);
    set.add(ceilingLamp);

    const windowBounce = new T.PointLight(0xffe1b5, 1.05, 3.6, 1.7);
    windowBounce.position.set(0.85, 0.15, -1.35);
    set.add(windowBounce);

    // -------------------------------------------------------------------------
    // 1. RIGHT-SIDE LONGITUDINAL BENCH, WINDOW SILL & CHROME STANCHION
    //    Runs along -Z on +X side so the center aisle (-Z) stays 100% open!
    //    Seat cushion top surface is precisely at y = -0.600.
    // -------------------------------------------------------------------------
    const carriage = new T.Group();
    set.add(carriage);

    // Lacquered walnut bench front apron & rounded rail facing the aisle (-X)
    addMesh(carriage, new RoundedBoxGeometry(0.68, 0.092, 1.38, 4, 0.02), woodMat, [0.58, -0.715, -1.28]);
    addMesh(carriage, new RoundedBoxGeometry(0.056, 0.044, 1.40, 3, 0.014), darkTrimMat, [0.245, -0.658, -1.28]);
    // Recessed wooden kickboard beneath seat
    addMesh(carriage, new RoundedBoxGeometry(0.10, 0.26, 1.32, 2, 0.01), darkTrimMat, [0.30, -0.88, -1.28]);
    // Brass carriage rivets along the walnut seat rail
    for (let i = 0; i < 6; i++) {
        const rz = -0.72 - i * 0.225;
        addMesh(carriage, new T.SphereGeometry(0.0075, 10, 8), brassMat, [0.218, -0.715, rz], [0, 0, 0], false);
    }

    // Sculpted longitudinal tufted leather seat cushion (top flush at y = -0.600)
    const seatGeo = createTuftedCushion(0.60, 0.118, 1.32);
    addMesh(carriage, seatGeo, seatLeatherMat, [0.57, -0.659, -1.28]);

    // Lower backrest cushion tucked along right carriage wall (stays below windowsill)
    const backGeo = createTuftedCushion(0.11, 0.27, 1.30);
    addMesh(carriage, backGeo, seatLeatherMat, [0.91, -0.49, -1.28], [0, 0, 0.14]);

    // Right carriage lower cream-ochre wainscot panel + lacquered walnut window sill (top at y = -0.258)
    addMesh(carriage, new RoundedBoxGeometry(0.055, 0.34, 1.48, 2, 0.008), creamWallMat, [0.99, -0.45, -1.30]);
    addMesh(carriage, new RoundedBoxGeometry(0.155, 0.036, 1.50, 4, 0.011), woodMat, [0.945, -0.276, -1.30]);
    // Subtle dark-wood molding lip under window sill
    addMesh(carriage, new RoundedBoxGeometry(0.035, 0.024, 1.48, 2, 0.005), darkTrimMat, [0.89, -0.304, -1.30]);

    // Authentic Sokolniki seat-end curved wood/cream armrest & brushed chrome stanchion at z = -1.96
    addMesh(carriage, new RoundedBoxGeometry(0.66, 0.34, 0.052, 4, 0.016), creamWallMat, [0.60, -0.56, -1.97]);
    addMesh(carriage, new RoundedBoxGeometry(0.68, 0.042, 0.068, 3, 0.014), woodMat, [0.60, -0.382, -1.97]);
    // Chrome handrail curving cleanly from seat-end divider up toward the real car's chrome rail
    const railCurve = new T.CatmullRomCurve3([
        new T.Vector3(0.27, -0.64, -1.97),
        new T.Vector3(0.27, -0.36, -1.97),
        new T.Vector3(0.31, -0.24, -1.97),
        new T.Vector3(0.72, -0.22, -1.97),
        new T.Vector3(0.92, -0.24, -1.97)
    ]);
    addMesh(carriage, new T.TubeGeometry(railCurve, 28, 0.014, 12, false), chromeMat);
    addMesh(carriage, new T.CylinderGeometry(0.024, 0.026, 0.022, 16), chromeMat, [0.27, -0.64, -1.97]);
    addMesh(carriage, new T.CylinderGeometry(0.022, 0.022, 0.024, 16), chromeMat, [0.92, -0.24, -1.97], [0, 0, Math.PI / 2]);

    // -------------------------------------------------------------------------
    // 2. FOLDED THICK WOOL SCARF (foreground right bench, flush at y = -0.600)
    // -------------------------------------------------------------------------
    const scarf = buildFoldedWoolScarf(woolMat, fringeMat);
    scarf.position.set(0.45, -0.600, -0.89);
    scarf.rotation.y = -0.26;
    set.add(scarf);
    addContactShadow(set, shadowMat, 0.45, -0.598, -0.89, 0.36, 0.31, -0.26);

    // -------------------------------------------------------------------------
    // 3. VINTAGE ENAMEL TICKET TIN + TICKET & BRASS TOKEN ON WALNUT SILL
    //    Flush on window sill top (y = -0.258) with real contact shadow
    // -------------------------------------------------------------------------
    const ticketBox = new T.Group();
    ticketBox.position.set(0.92, -0.258, -1.16);
    ticketBox.rotation.set(0, -1.32, 0);
    set.add(ticketBox);

    // Rolled tin body + lip + recessed beveled lid
    addMesh(ticketBox, new RoundedBoxGeometry(0.185, 0.056, 0.118, 4, 0.01), enamelBodyMat, [0, 0.028, 0]);
    addMesh(ticketBox, new RoundedBoxGeometry(0.193, 0.015, 0.125, 3, 0.005), enamelBodyMat, [0, 0.058, 0]);
    addMesh(ticketBox, new T.PlaneGeometry(0.174, 0.106), enamelLidMat, [0, 0.0662, 0], [-Math.PI / 2, 0, 0], false);
    addMesh(ticketBox, new RoundedBoxGeometry(0.030, 0.016, 0.010, 2, 0.003), brassMat, [0, 0.046, 0.062]);
    addMesh(ticketBox, new T.CylinderGeometry(0.005, 0.005, 0.026, 10), brassMat, [-0.048, 0.054, -0.062], [0, 0, Math.PI / 2]);
    addMesh(ticketBox, new T.CylinderGeometry(0.005, 0.005, 0.026, 10), brassMat, [0.048, 0.054, -0.062], [0, 0, Math.PI / 2]);
    addContactShadow(set, shadowMat, 0.92, -0.256, -1.16, 0.15, 0.22, 0.25);

    // Vintage paper ticket & worn brass token resting on the bench beside the bag
    addMesh(set, new T.PlaneGeometry(0.095, 0.048), ticketMat, [0.35, -0.596, -1.62], [-Math.PI / 2 + 0.01, 0.04, 0.42], false);
    addMesh(set, new T.CylinderGeometry(0.016, 0.016, 0.0035, 24), brightBrassMat, [0.39, -0.596, -1.55]);

    // -------------------------------------------------------------------------
    // 4. HERO SCULPTED LEATHER TRAVEL SATCHEL + INTERACTIVE BRASS CLASP
    //    Resting flush on right bench (y = -0.600), angled toward viewer.
    //    Interactive `handle` lands at root-space (~0.458, -0.420, -1.252).
    // -------------------------------------------------------------------------
    const bag = new T.Group();
    bag.position.set(0.51, -0.495, -1.35);
    bag.rotation.set(0, -0.46, 0);
    set.add(bag);
    addContactShadow(set, shadowMat, 0.51, -0.598, -1.35, 0.48, 0.30, -0.46);

    const bagW = 0.40;
    const bagH = 0.21;
    const bagD = 0.21;

    if (options.bagModel) {
        // Optional external Tripo GLB shell override
        bag.add(options.bagModel);
    } else {
        // Sculpted lower leather body with organic bulge + hollow velvet cavity
        const lowerBody = createSculptedBagBody(bagW, bagH * 0.86, bagD);
        addMesh(bag, lowerBody, bagLeatherMat, [0, -0.014, 0]);
        // Recessed burgundy velvet top opening rim (visible once flap opens)
        addMesh(bag, new RoundedBoxGeometry(bagW - 0.052, 0.032, bagD - 0.052, 3, 0.008), suedeMat, [0, 0.068, 0]);
        // Dark rolled leather piping framing front & rear gusset seams
        for (const pz of [bagD * 0.495, -bagD * 0.495]) {
            const pipePath = new T.CatmullRomCurve3([
                new T.Vector3(-bagW * 0.49, 0.072, pz),
                new T.Vector3(-bagW * 0.505, -0.092, pz),
                new T.Vector3(0, -0.102, pz),
                new T.Vector3(bagW * 0.505, -0.092, pz),
                new T.Vector3(bagW * 0.49, 0.072, pz)
            ]);
            addMesh(bag, new T.TubeGeometry(pipePath, 32, 0.0068, 8, false), pipingMat);
        }
        // Subtle brass feet studs underneath corners
        for (const fx of [-0.15, 0.15]) {
            for (const fz of [-0.072, 0.072]) {
                addMesh(bag, new T.CylinderGeometry(0.010, 0.012, 0.008, 12), brassMat, [fx, -0.102, fz]);
            }
        }
        // Twin vertical belting leather straps with 3D brass roller buckles & keeper loops
        for (const sx of [-0.118, 0.118]) {
            addMesh(bag, new RoundedBoxGeometry(0.030, 0.176, 0.011, 2, 0.004), strapLeatherMat, [sx, -0.008, bagD * 0.505]);
            // Brass buckle frame (top/bottom/left/right bars + center pin)
            const bY = 0.004, bZ = bagD * 0.514;
            addMesh(bag, new RoundedBoxGeometry(0.040, 0.007, 0.008, 2, 0.002), brassMat, [sx, bY + 0.015, bZ]);
            addMesh(bag, new RoundedBoxGeometry(0.040, 0.007, 0.008, 2, 0.002), brassMat, [sx, bY - 0.015, bZ]);
            addMesh(bag, new RoundedBoxGeometry(0.007, 0.036, 0.008, 2, 0.002), brassMat, [sx - 0.016, bY, bZ]);
            addMesh(bag, new RoundedBoxGeometry(0.007, 0.036, 0.008, 2, 0.002), brassMat, [sx + 0.016, bY, bZ]);
            addMesh(bag, new T.CylinderGeometry(0.0024, 0.0024, 0.028, 8), brightBrassMat, [sx, bY, bZ + 0.002]);
            // Leather keeper loop below buckle
            addMesh(bag, new RoundedBoxGeometry(0.036, 0.013, 0.015, 2, 0.003), strapLeatherMat, [sx, bY - 0.034, bZ - 0.002]);
            // Side brass D-rings + leather anchor tabs
            const sideSign = Math.sign(sx);
            addMesh(bag, new RoundedBoxGeometry(0.012, 0.048, 0.032, 2, 0.004), strapLeatherMat, [sideSign * (bagW * 0.502), 0.025, 0]);
            addMesh(bag, new T.TorusGeometry(0.017, 0.0036, 8, 20), brassMat, [sideSign * (bagW * 0.514), 0.045, 0], [0, Math.PI / 2, 0]);
        }
        // Weathered cream luggage tag hanging from left aisle-facing D-ring
        addMesh(bag, new RoundedBoxGeometry(0.005, 0.056, 0.034, 2, 0.002), ticketMat, [-bagW * 0.528, 0.002, 0.008], [0, 0, -0.16]);
    }

    // Interior brass-rimmed velvet cradle that rises gently as the lid opens
    const innerTray = new T.Group();
    innerTray.position.set(0, 0.045, 0);
    bag.add(innerTray);
    addMesh(innerTray, new RoundedBoxGeometry(bagW - 0.072, 0.020, bagD - 0.072, 2, 0.006), suedeMat, [0, 0, 0]);
    addMesh(innerTray, new T.TorusGeometry(0.068, 0.0038, 10, 32), brassMat, [0, 0.012, 0], [Math.PI / 2, 0, 0]);

    // Hinged curved leather top flap (`lidGroup`) hinged along rear-top edge
    const lidGroup = new T.Group();
    lidGroup.position.set(0, 0.082, -bagD * 0.46);
    bag.add(lidGroup);

    // Top flap panel with suede underside & beveled front overhang
    addMesh(lidGroup, new RoundedBoxGeometry(bagW + 0.014, 0.022, bagD + 0.016, 4, 0.010), bagLeatherMat, [0, 0.008, bagD * 0.46]);
    addMesh(lidGroup, new T.PlaneGeometry(bagW - 0.024, bagD - 0.024), suedeMat, [0, -0.004, bagD * 0.46], [Math.PI / 2, 0, 0], false);
    addMesh(lidGroup, new RoundedBoxGeometry(bagW + 0.014, 0.064, 0.020, 4, 0.009), bagLeatherMat, [0, -0.020, bagD * 0.94]);
    for (const sx of [-0.118, 0.118]) {
        addMesh(lidGroup, new RoundedBoxGeometry(0.030, 0.011, bagD + 0.012, 2, 0.004), strapLeatherMat, [sx, 0.020, bagD * 0.46]);
    }

    // Rolled stitched leather top carry handle with brass rivets
    const carryCurve = new T.CatmullRomCurve3([
        new T.Vector3(-0.086, 0.018, bagD * 0.46),
        new T.Vector3(-0.066, 0.068, bagD * 0.46),
        new T.Vector3(0, 0.080, bagD * 0.46),
        new T.Vector3(0.066, 0.068, bagD * 0.46),
        new T.Vector3(0.086, 0.018, bagD * 0.46)
    ]);
    const carryHandle = addMesh(lidGroup, new T.TubeGeometry(carryCurve, 26, 0.0115, 10, false), strapLeatherMat);
    for (const hx of [-0.086, 0.086]) {
        addMesh(lidGroup, new T.CylinderGeometry(0.014, 0.015, 0.015, 14), brassMat, [hx, 0.020, bagD * 0.46]);
        addMesh(lidGroup, new T.SphereGeometry(0.006, 10, 8), brightBrassMat, [hx, 0.028, bagD * 0.46]);
    }

    // -------------------------------------------------------------------------
    // 5. INTERACTIVE AGED-BRASS PUSH-CLASP (`handle`)
    //    World position in root space: (~0.458, -0.420, -1.252)
    // -------------------------------------------------------------------------
    const handle = new T.Group();
    handle.name = 'MetroBagBrassClasp';
    handle.position.set(0, 0.075, 0.112);
    bag.add(handle);

    // Beveled antique brass escutcheon backplate + 4 corner micro-screws
    addMesh(handle, new RoundedBoxGeometry(0.066, 0.056, 0.013, 3, 0.004), brassMat, [0, -0.016, 0]);
    for (const mx of [-0.024, 0.024]) {
        for (const my of [-0.036, 0.004]) {
            addMesh(handle, new T.CylinderGeometry(0.0028, 0.0028, 0.015, 8), darkTrimMat, [mx, my, 0.001], [Math.PI / 2, 0, 0], false);
        }
    }
    // Recessed keyhole slot
    addMesh(handle, new T.CylinderGeometry(0.0045, 0.0045, 0.015, 12), pipingMat, [0, -0.013, 0.002], [Math.PI / 2, 0, 0], false);

    // Sliding brass push-button
    const pushButton = addMesh(
        handle,
        new RoundedBoxGeometry(0.024, 0.014, 0.015, 2, 0.003),
        brightBrassMat,
        [0, -0.034, 0.008]
    );

    // Hinged brass hasp tongue (pops upward & outward when opened)
    const haspPivot = new T.Group();
    haspPivot.position.set(0, 0.013, 0.008);
    handle.add(haspPivot);
    addMesh(haspPivot, new RoundedBoxGeometry(0.042, 0.044, 0.011, 3, 0.004), brightBrassMat, [0, -0.018, 0.004]);
    addMesh(haspPivot, new T.TorusGeometry(0.010, 0.003, 8, 18), brightBrassMat, [0, -0.035, 0.010]);

    // Generous invisible raycast collider (fixed in world space, zero HUD following)
    addMesh(handle, new T.SphereGeometry(0.14, 14, 10), new T.MeshBasicMaterial({visible: false}), [0, -0.01, 0.02], [0, 0, 0], false);

    // Warm reveal light inside the opened satchel to showcase the large Tripo pocket watch
    const revealGlow = new T.PointLight(0xffcf82, 0, 1.9, 1.7);
    revealGlow.position.set(0, 0.14, 0.03);
    bag.add(revealGlow);

    function progress(fraction) {
        const f = clamp01(fraction);
        const press = smoothstep(0.0, 0.22, f);
        const unlatch = smoothstep(0.06, 0.34, f);
        const openLid = smoothstep(0.20, 1.0, f);

        pushButton.position.z = 0.008 - 0.0065 * Math.sin(press * Math.PI);
        haspPivot.rotation.x = -unlatch * 1.48;
        haspPivot.position.y = 0.013 + openLid * 0.014;
        lidGroup.rotation.x = -openLid * 1.66;
        carryHandle.rotation.x = -openLid * 0.16;
        innerTray.position.y = 0.045 + openLid * 0.036;
        revealGlow.intensity = openLid * 2.6;
        brightBrassMat.emissiveIntensity = 0.22 + (1 - openLid) * 0.36 * unlatch + openLid * 0.20;
    }

    progress(0);

    function dispose() {
        set.removeFromParent();
        set.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach(m => m.dispose());
            }
        });
        ownedTextures.forEach(t => t.dispose());
    }

    return {
        handle,
        progress,
        // Set the watch on the front rim of the raised tray.
        souvenirPos: new T.Vector3(0.49, -0.398, -1.305),
        dispose
    };
}
