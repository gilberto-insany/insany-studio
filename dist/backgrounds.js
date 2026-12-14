'use strict';
const TAU=Math.PI*2;
const fills={fill:'solid',end:'#8963ff',angle:115,mid:'#ff97ac',third:false};
const sceneDefaults={...fills,shape:'wave',ratio:'16:9',density:218,ink:'#f12881',bg:'#041121',end:'#412257',
  word:'INSANY',size:100,amount:58,cycles:3,offset:0,duration:8,reverse:false};
const designs=[
  ['Wave',{}],
  ['Órbita',{shape:'orbit',bg:'#080808',ink:'#ffffff',density:52,amount:70,cycles:4,size:95}],
  ['Relevo',{shape:'terrain',bg:'#010204',ink:'#e6edff',density:174,amount:70,size:96}],
  ['Aurora',{shape:'aura',bg:'#1927e0',end:'#ff9f58',ink:'#ff85db',fill:'linear',angle:108,amount:84}],
  ['Pulso',{shape:'ripple',bg:'#170524',end:'#642097',fill:'radial',ink:'#ffbaff',density:125,amount:66,cycles:5}],
  ['Grade',{shape:'matrix',bg:'#0c1013',ink:'#c1ff08',density:76,amount:72,cycles:4}],
  ['Névoa',{shape:'terrain',bg:'#051727',end:'#315a83',fill:'linear',ink:'#9ffde4',density:240,amount:42,size:132,cycles:5}],
  ['Eco',{shape:'orbit',bg:'#e6e0d6',ink:'#182fe3',word:'FORMA',density:32,amount:39,size:122,cycles:2}],
  ['Degradê',{shape:'plain',fill:'linear',bg:'#ffb068',end:'#1312a1',third:true,mid:'#ff4d79',angle:132}]
].map(([name,s],id)=>({...sceneDefaults,...s,id,name}));
function ratioSource(ratio){
  const [w,h]=ratio.split(':').map(Number),scale=1920/Math.max(w,h);
  return {naturalWidth:Math.round(w*scale),naturalHeight:Math.round(h*scale)};
}
function paintFill(ctx,w,h,s,phase=0){
  if(s.fill==='solid'||!s.fill){ctx.fillStyle=s.bg}
  else{
    const angle=s.angle*Math.PI/180+phase,x=Math.cos(angle),y=Math.sin(angle);
    const length=(Math.abs(w*x)+Math.abs(h*y))*.5;
    const cx=w*(.5+.21*Math.sin(phase)),cy=h*(.5+.18*Math.sin(phase*2));
    const gradient=s.fill==='radial'?ctx.createRadialGradient(cx,cy,0,cx,cy,Math.hypot(w,h)*.56):
      ctx.createLinearGradient(w/2-length*x,h/2-length*y,w/2+length*x,h/2+length*y);
    gradient.addColorStop(0,s.bg);
    if(s.third)gradient.addColorStop(.5,s.mid);
    gradient.addColorStop(1,s.end);
    ctx.fillStyle=gradient;
  }
  ctx.fillRect(0,0,w,h);
}
// Every oscillator is periodic over a single turn. Preview, PNG and video
// share the same spatial coordinates and use the same normalized playhead.
function drawDesign(c,s,position=0,transparent=false){
  const {width:w,height:h}=c,ctx=c.getContext('2d');
  const phase=position*TAU*(s.reverse?-1:1);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  if(!transparent)paintFill(ctx,w,h,s,phase);
  ctx.fillStyle=ctx.strokeStyle=s.ink;
  const a=s.amount/100,scale=s.size/100,n=s.density,k=s.cycles;
  const d=Math.max(w,h)/n,ox=w/2,oy=h*(.5+s.offset/100);
  switch(s.shape){
    case 'plain':break;
    case 'aura':{
      for(let j=0;j<4;j++){
        const t=phase+j*1.73,px=w*(.5+.4*Math.sin(t)),py=oy+h*.45*Math.cos(t+j);
        const r=Math.max(w,h)*(.39+.19*Math.sin(t+j))*scale;
        const color=[s.ink,s.bg,s.end,s.ink][j],g=ctx.createRadialGradient(px,py,0,px,py,r);
        g.addColorStop(0,color);g.addColorStop(.92,color+'05');g.addColorStop(1,color+'00');
        ctx.fillStyle=g;ctx.globalAlpha=a;ctx.fillRect(0,0,w,h);
      }
      break;
    }
    case 'orbit':{
      const letters=Array.from(s.word.trim()||'INSANY');
      const stride=d*.72;
      ctx.translate(ox,oy);
      ctx.font='bold 100px Arial,sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
      const extent=Math.hypot(ox,Math.max(oy,h-oy));
      for(let j=2;j*stride<extent+stride;j++){
        const radius=j*stride,count=Math.max(letters.length,Math.round(TAU*j/letters.length)*letters.length);
        for(let i=0;i<count;i++){
          const theta=TAU*i/count+phase-Math.PI/2;
          const px=Math.cos(theta)*radius,py=Math.sin(theta)*radius;
          if(Math.abs(px)>ox+stride||py+oy<-stride||py+oy>h+stride)continue;
          const u=theta-phase*2+.72*Math.sin(phase+j*.135);
          const strength=.5+.32*Math.cos(u*k+j*.17)+.18*Math.sin(j*.56-u*2);
          const f=scale*stride*(.14+a*1.31*Math.pow(clamp(strength),1.6))/100;
          ctx.save();ctx.translate(px,py);ctx.rotate(theta+Math.PI/2);
          ctx.scale(f,f);ctx.globalAlpha=clamp(strength*1.6+.14);
          ctx.fillText(letters[i%letters.length],0,0);ctx.restore();
        }
      }
      break;
    }
    case 'terrain':{
      // Perspective grid with a travelling height field. Distant points fade.
      for(let row=0;row<n*.77;row++){
        const z=row/(n*.77),depth=1/(1.75-z*1.2);
        ctx.globalAlpha=.23+.72*z;
        ctx.beginPath();
        const step=d*depth,limit=Math.ceil(ox/step)+1;
        for(let i=-limit;i<=limit;i++){
          const x=i/n*k*3,v=z*6+phase;
          const height=.54*Math.sin(x+v+1.5*Math.cos(z*9-phase))+
            .32*Math.cos(x*2.46-v*2+.8*Math.sin(x+phase))+.16*Math.sin(5*x+z*41+phase*3);
          const px=ox+i*step+step*.36*Math.cos(v+x*3);
          const py=oy+h*((depth-.64)*.72-.27+height*a*.29);
          const r=step*scale*.132*(1.18-height*.52);
          ctx.moveTo(px+r,py);ctx.arc(px,py,r,0,TAU);
        }
        ctx.fill();
      }
      break;
    }
    default:{
      for(let i=0;i*d<w;i++){
        const x=(i+.5)*d,u=x/w*k*2.1;
        const crest=oy+h*a*(.33*Math.cos(u+phase+.2)+.105*Math.sin(1.6*u-phase*2)+.047*Math.cos(u*3+phase));
        for(let j=0;j*d<h;j++){
          const y=(j+.5)*d;
          if(s.shape==='wave'){
            const t=clamp(.5+(y-crest)/h*1.52);
            if(t>(bayer[(i%4)*4+j%4]+.5)/16){
              const r=d*scale*.5;
              ctx.fillRect(Math.floor(x-r),Math.floor(y-r),Math.ceil(x+r)-Math.floor(x-r),Math.ceil(y+r)-Math.floor(y-r));
            }
          }else if(s.shape==='ripple'){
            const rad=Math.hypot(x-ox,y-oy)/Math.max(w,h);
            const v=.5+.5*Math.sin(rad*TAU*k*1.85-phase*2+a*3*Math.sin(u+phase)*Math.cos(y/h*7));
            const r=d*scale*(.06+.46*v);
            ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
          }else{
            const t=clamp(.45+a*(Math.sin(u+y/h*6+phase)+Math.sin(5*y/h-phase+Math.sin(u)))*.44+.16*(hash(i,j)-.5)-s.offset/90);
            if(t>.055)glyph(ctx,x,y,d*.43*scale,t);
          }
        }
      }
    }
  }
  ctx.restore();return c;
}
