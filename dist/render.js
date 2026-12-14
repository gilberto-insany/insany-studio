'use strict';
const base = {
  ...fills,mode:'ascii', density:128, scale:110, contrast:20, brightness:0,
  ink:'#173bfa', bg:'#ffffff', chars:'.:;=+*xX#%@█', invert:false, natural:false,
  transparent:false, opacity:100, photo:0, blur:0, noise:4, warp:30, accent:'#00ee94', blocks:0, twoTone:false, threshold:77
};
const presets = [
  ['ASCII',{ink:'#14141b',accent:'#1642ff',twoTone:true,brightness:-9,contrast:42,density:132,scale:104,noise:8,chars:'.:;+xX#%▓█'}],
  ['Retícula',{mode:'dots',ink:'#e5f6f4',bg:'#191a1a',density:104,scale:107,contrast:39,brightness:-9,noise:12}],
  ['Glifos',{mode:'glyph',ink:'#c1ff08',bg:'#090a0b',density:68,scale:96,contrast:27,brightness:-8}],
  ['Binário',{mode:'binary',ink:'#391866',bg:'#d7c5ff',density:102,scale:111,chars:'01',brightness:-12,photo:23,blur:15}],
  ['Dither',{mode:'dither',ink:'#fe4c0a',bg:'#24130f',density:160,scale:102,contrast:40,brightness:-13,noise:9}],
  ['Linhas',{mode:'lines',ink:'#18191a',bg:'#f7f5f0',density:98,scale:120,contrast:42,brightness:-8,warp:54,blocks:4,noise:0}],
  ['Pixel',{mode:'pixels',density:72,scale:97,bg:'#21134b',ink:'#ed6d3a',natural:true,contrast:5}],
  ['Solar',{mode:'dots',density:93,scale:105,fill:'linear',ink:'#390f19',bg:'#ffea85',end:'#fd5929',angle:70,brightness:-7}],
  ['Trama',{mode:'hatch',density:100,scale:115,bg:'#f8ead6',ink:'#412d23',contrast:35,brightness:-7}],
  ['Terminal',{bg:'#06150a',ink:'#6effab',density:115,scale:115,chars:'./:;!?$#@',brightness:-7}],
  ['Prisma',{mode:'glyph',bg:'#3814e3',end:'#f845b0',fill:'radial',ink:'#ffffe9',density:73,brightness:-6}],
  ['Íris',{mode:'rings',density:64,scale:120,ink:'#fff3cc',bg:'#121820',photo:63,blur:18,brightness:-11}]
].map(([name,settings],id)=>({name,id,...base,...settings}));

function canvasOf(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
const longest=img=>Math.max(img.naturalWidth,img.naturalHeight);
function dims(img,edge){
  const factor=edge/longest(img);
  return [img.naturalWidth,img.naturalHeight].map(n=>Math.max(1,Math.round(n*factor)));
}
// The lattice and noise are source-relative. No export size enters the sampling pass.
const sampleCache=new WeakMap();
function sample(img,density,lines){
  let cache=sampleCache.get(img);
  if(!cache){cache=new Map();sampleCache.set(img,cache)}
  const key=density+'-'+lines;
  if(cache.has(key))return cache.get(key);
  const [w,rows]=dims(img,density);
  const h=lines?rows*5:rows;
  const src=canvasOf(w,h),ctx=src.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data;
  const lum=new Float32Array(w*h);
  for(let i=0;i<lum.length;i++){
    const k=i*4;
    lum[i]=(data[k]*.213+data[k+1]*.715+data[k+2]*.072)/255;
  }
  const result={w,h,lum,data};
  if(cache.size>=6)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}
function hash(x,y){
  let n=Math.imul(374761393,x)+Math.imul(668265263,y);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function glyph(ctx,x,y,r,t){
  const bucket=Math.min(6,Math.floor(t*7));
  ctx.beginPath();
  ctx.lineWidth=r*(bucket===3?.34:.17);
  if(bucket===0||bucket===6){
    if(!bucket)ctx.fillRect(x-r*.21,y-r*.21,r*.42,r*.42);
    else ctx.fillRect(x-r,y-r,2*r,2*r);
  }else if(bucket===1||bucket===3){
    if(bucket===3)ctx.translate(x,y),ctx.rotate(Math.PI/4);
    const a=bucket===3?0:x,b=bucket===3?0:y;
    ctx.moveTo(a-r*.85,b);ctx.lineTo(a+r*.85,b);
    ctx.moveTo(a,b-r*.85);ctx.lineTo(a,b+r*.85);ctx.stroke();
    if(bucket===3)ctx.rotate(-Math.PI/4),ctx.translate(-x,-y);
  }else if(bucket===2||bucket===4){
    ctx.arc(x,y,r*.87,0,Math.PI*2);ctx.stroke();
    if(bucket===4){ctx.beginPath();ctx.arc(x,y,r*.44,0,Math.PI*2);ctx.fill()}
  }else{
    ctx.rect(x-r*.95,y-r*.95,1.9*r,1.9*r);ctx.arc(x,y,r*.51,0,Math.PI*2);ctx.fill('evenodd');
  }
}
function drawPhoto(ctx,img,s,w,h){
  if(!s.photo)return;
  ctx.save();
  ctx.globalAlpha=s.photo/100;
  if(s.blur){
    // Downsample first, so a soft photographic layer also works without canvas filters.
    const [a,b]=dims(img,Math.max(6,Math.round(420/s.blur)));
    const temp=canvasOf(a,b),t=temp.getContext('2d');
    t.imageSmoothingQuality='high';t.drawImage(img,0,0,a,b);
    ctx.drawImage(temp,0,0,w,h);
  }else ctx.drawImage(img,0,0,w,h);
  ctx.restore();
}
function render(img,s,edge,asText=false){
  const lines=s.mode==='lines',binary=s.mode==='binary';
  const {w,h,data,lum}=sample(img,s.density,lines);
  const [width,height]=dims(img,edge);
  const canvas=canvasOf(asText?1:width,asText?1:height);
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Não foi possível criar a tela de saída.');
  const dx=width/w,dy=height/h,cell=Math.min(dx,lines?dy*5:dy);
  const size=s.scale/100*cell;
  const chars=Array.from(s.chars.trim()||base.chars);
  const contrast=Math.pow(2,s.contrast/65);
  if(!asText){
    if(!s.transparent){paintFill(ctx,width,height,s)}
    drawPhoto(ctx,img,s,width,height);
  }
  ctx.font='bold '+(size*1.14)+'px "SFMono-Regular", "Liberation Mono", Menlo, monospace';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineCap='round';ctx.fillStyle=ctx.strokeStyle=s.ink;
  const alpha=s.opacity/100;
  let text='';
  for(let row=0;row<h;row++){
    for(let col=0;col<w;col++){
      const i=row*w+col,k=i*4;
      const rand=hash(col,row);
      const l=s.invert?lum[i]:1-lum[i];
      const t=clamp((l-.5)*contrast+.5-s.brightness/100+(rand-.5)*s.noise/100);
      const a=data[k+3]/255;
      if(t<=.018||!a){if(asText)text+=' ';continue}
      const x=(col+.5)*dx,y=(row+.5)*dy;
      ctx.globalAlpha=a*alpha;
      if(s.natural)ctx.fillStyle=ctx.strokeStyle='rgb('+data[k]+','+data[k+1]+','+data[k+2]+')';
      if(s.mode==='ascii'||binary){
        const char=chars[Math.floor((binary?rand:Math.pow(t,.84)*.9999)*chars.length)];
        if(asText){text+=char;continue}
        ctx.globalAlpha*=binary?Math.pow(t,.68):Math.min(1,t*6);
        if(s.twoTone&&!s.natural)ctx.fillStyle=t>=s.threshold/100?s.accent:s.ink;
        if(char==='█')ctx.fillRect(x-size*.49,y-size*.49,size*.98,size*.98);
        else ctx.fillText(char,x,y+size*.045);
      }else if(s.mode==='dots'){
        const radius=size*.56*Math.sqrt(t);
        ctx.beginPath();ctx.arc(x+(row%2?dx*.25:-dx*.25),y,radius,0,Math.PI*2);ctx.fill();
      }else if(s.mode==='glyph'){
        glyph(ctx,x,y,size*.46,t);
      }else if(s.mode==='dither'){
        if(t>(bayer[(row%4)*4+col%4]+.5)/16)ctx.fillRect(x-size/2,y-size/2,size,size);
      }else if(s.mode==='pixels'){
        ctx.globalAlpha*=Math.min(1,t*3);ctx.fillRect(x-size/2,y-size/2,size,size);
      }else if(s.mode==='rings'){
        ctx.lineWidth=size*(.04+.35*t);
        ctx.beginPath();ctx.arc(x,y,size*(.1+.21*t),0,TAU);ctx.stroke();
      }else if(s.mode==='hatch'){
        ctx.lineWidth=size*t*.75;const r=size*.38;
        ctx.beginPath();ctx.moveTo(x-r,y+r);ctx.lineTo(x+r,y-r);ctx.stroke();
        if(t>.52){ctx.lineWidth=size*(t-.52);ctx.beginPath();ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y+r);ctx.stroke()}
      }else if(lines){
        const offset=Math.sin(7*y/height+4*x/width+Math.sin(10*y/height))*s.warp*.17*cell;
        const next=Math.sin(7*(y+dy)/height+4*x/width+Math.sin(10*(y+dy)/height))*s.warp*.17*cell;
        ctx.lineWidth=Math.max(.06,t)*size;
        ctx.beginPath();ctx.moveTo(x+offset,y-dy/2);ctx.lineTo(x+next,y+dy/2);ctx.stroke();
      }
    }
    if(asText)text+='\n';
  }
  if(lines&&s.blocks){
    ctx.fillStyle=s.accent;ctx.globalAlpha=alpha;
    for(let n=0;n<s.blocks;n++){
      const b=(.035+hash(n,15)*.072)*Math.min(width,height);
      ctx.fillRect(width*(.14+hash(9,n+2)*.66),height*(.17+hash(81,n+3)*.56),b,b);
    }
  }
  return asText?text:canvas;
}
