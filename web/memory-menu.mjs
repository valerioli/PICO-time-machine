import * as T from 'three';

// The controls share the brass bezels and smoked glass of the tabletop clock.
const paths={
    pause:'M-5 -8v16 M5 -8v16', resume:'M-6 -9l15 9 -15 9z',
    mute:'M-10 -3h5l6 -5v16l-6 -5h-5z M5 -6q8 6 0 12',
    subtitles:'M-10 -7h20v14h-20z M-7 2h6 M2 2h5',
    recenter:'M-9 -3v-6h6 M3 -9h6v6 M9 3v6h-6 M-3 9h-6v-6 M-3 0h6 M0 -3v6',
    again:'M-8 -2a8 8 0 1 1 1 8 M-9 -9v8h8',
    desk:'M-10 -5h20v4h-20z M-7 0v9 M7 0v9',
    reset:'M-9 -6h18 M-4 -9h8 M-6 -3l1 12h10l1 -12',
    back:'M2 -8l-8 8 8 8 M-5 0h15'
};

export function memoryButton(width,height,action){
    const canvas=document.createElement('canvas');
    canvas.width=640;canvas.height=Math.round(640*height/width);
    const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({
        map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false
    }));
    let label='',focus=false;
    const icon=new Path2D(paths[action]);
    function render(){
        g.clearRect(0,0,w,h);
        const fill=g.createLinearGradient(0,0,w,h);
        fill.addColorStop(0,focus?'#537879':'#314e55');
        fill.addColorStop(.58,focus?'#284952':'#182d39');fill.addColorStop(1,'#13252e');
        g.beginPath();g.roundRect(7,7,w-14,h-14,34);
        g.fillStyle=fill;g.fill();g.lineWidth=focus?9:4;g.strokeStyle=focus?'#ffe1a2':'#bc9d70';g.stroke();
        g.beginPath();g.roundRect(18,18,w-36,h-36,25);g.lineWidth=2;g.strokeStyle='#e2d6b168';g.stroke();
        g.save();g.translate(97,h/2);g.strokeStyle=focus?'#fff3cc':'#e1c99a';
        g.beginPath();g.arc(0,0,53,0,Math.PI*2);g.stroke();
        for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.beginPath();g.moveTo(0,-52);g.lineTo(0,-46);g.stroke();}
        g.scale(2.6,2.6);g.lineCap='round';g.lineJoin='round';g.lineWidth=1.8;g.stroke(icon);g.restore();
        g.fillStyle='#fff4df';g.textBaseline='middle';g.textAlign='left';
        g.font='600 75px "Microsoft YaHei",sans-serif';g.fillText(label,178,h*.51,w-220);
        map.needsUpdate=true;
    }
    mesh.userData.paint=text=>{if(text!==label){label=text;render();}};
    mesh.userData.focus=value=>{if(value!==focus){focus=value;render();}};
    return mesh;
}
