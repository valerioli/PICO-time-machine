const clamp=value=>Math.max(0,Math.min(1,value));
const smooth=value=>{const n=clamp(value);return n*n*(3-2*n)};
const viewSteps=64;

export function riftShape(progress){
    const p=clamp(progress);
    const folded=p*p*p*(p*(p*6-15)+10);
    const growth=.004+folded*.996;
    const tall=.052+.97*smooth((p-.10)/.76);
    const angle=-.29+.23*smooth(p);
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const points=[];
    for(let i=0;i<viewSteps;i++){
        const a=i*Math.PI*2/viewSteps;
        const uneven=1+.071*Math.sin(a*3+.48)+.037*Math.cos(a*7+.23)+.014*Math.sin(a*13);
        const x=Math.cos(a)*growth*uneven;
        const y=Math.sin(a)*growth*tall*uneven+.10*Math.sin(a*2)*growth*(1-p);
        points.push([x*cos-y*sin,x*sin+y*cos]);
    }
    return points;
}

export function desktopRift(host,light){
    const context=light.getContext('2d');
    let width=0,height=0,scale=1,drawn=false;
    function resize(){
        width=innerWidth;height=innerHeight;
        scale=Math.min(1.55,devicePixelRatio||1);
        light.width=Math.round(width*scale);
        light.height=Math.round(height*scale);
        context.setTransform(scale,0,0,scale,0,0);
    }
    function clear(){
        if(!drawn)return;
        drawn=false;context.clearRect(0,0,width,height);
        host.style.removeProperty('--memory-mask');
        host.style.removeProperty('--memory-focus');
    }
    function draw(center,progress){
        if(width!==innerWidth||height!==innerHeight)resize();
        drawn=true;
        const p=clamp(progress);
        const x=center.x,y=center.y-(height*.095)*smooth(p);
        const reach=Math.hypot(width,height)*(.77+.30*smooth((p-.69)/.31));
        const points=riftShape(p).map(([u,v])=>[x+u*reach,y+v*reach]);
        host.style.setProperty('--memory-mask',
            'polygon('+points.map(point=>point.map(value=>value.toFixed(1)+'px').join(' ')).join(',')+')');
        host.style.setProperty('--memory-focus',(11*(1-smooth((p-.10)/.66))).toFixed(1)+'px');

        context.clearRect(0,0,width,height);
        if(p<=.003||p>=.998)return;
        context.save();
        const visible=(1-smooth((p-.78)/.22))*(.22+.78*smooth(p/.22));
        const line=new Path2D();
        points.forEach(([px,py],index)=>index===0?line.moveTo(px,py):line.lineTo(px,py));
        line.closePath();
        const edge=context.createLinearGradient(x-reach*.5,y+reach*.22,x+reach*.3,y-reach*.35);
        edge.addColorStop(0,'#76cbd8');edge.addColorStop(.32,'#fff0cb');
        edge.addColorStop(.65,'#ffc78a');edge.addColorStop(1,'#adcff9');
        context.globalCompositeOperation='screen';
        context.lineJoin='round';
        context.strokeStyle=edge;
        context.globalAlpha=visible*.22;
        context.lineWidth=8+15*Math.sin(p*Math.PI);
        context.shadowBlur=31;context.shadowColor='#66b8d4';
        context.stroke(line);
        context.globalAlpha=visible*.54;
        context.lineWidth=3.4;context.shadowBlur=14;context.shadowColor='#ffbd84';
        context.stroke(line);
        context.globalAlpha=visible*.84;
        context.lineWidth=1.25;context.shadowBlur=2;
        context.stroke(line);
        context.restore();
    }
    resize();
    return {draw,clear};
}
