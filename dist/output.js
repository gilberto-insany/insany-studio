'use strict';
let stopExport=false;
function outputEdge(){
  const value=$('size').value;
  if(value==='original'||tab==='mock')return longest(frameSource());
  return value==='custom'?+$('edge').value:+value;
}
function videoDimensions(){
  return dims(frameSource(),+$('videoSize').value).map(v=>Math.max(2,Math.round(v/2)*2));
}
function updateExport(){
  const fmt=$('format').value,txt=fmt==='txt',video=fmt==='video';
  $('resolution').hidden=txt||video;
  $('videoSettings').hidden=!video;
  $('customSize').hidden=$('size').value!=='custom'||tab==='mock';
  $('edge').disabled=txt||video||$('customSize').hidden;
  $('alphaRow').hidden=fmt==='jpg'||tab==='mock'||tab==='design'&&design.shape==='plain';
  $('quality').hidden=fmt==='png';
  const [w,h]=video?videoDimensions():dims(frameSource(),txt?state.density:outputEdge());
  $('summary').textContent=txt?w+' colunas × '+h+' linhas. Texto simples sem cores.':
    w+' × '+h+' px · '+(video?design.duration+' s · MP4 ou WebM conforme o navegador':tab==='mock'?'Resolução nativa':!$('alphaRow').hidden&&$('alpha').checked?'Sem cor de fundo':'Com fundo');
}
$('export').onclick=()=>{
  if(tab==='qr')return qr.open();
  setPlaying(false);showOriginal(false);
  $('outName').value=tab==='photo'?name.replace(/\.[^.]+$/,'')+'-'+state.mode:tab==='design'?design.name:'Insany-'+model.family+'-'+model.id;
  const txt=$('format').querySelector('[value=txt]'),video=$('format').querySelector('[value=video]');
  txt.disabled=tab!=='photo'||!['ascii','binary'].includes(state.mode);
  video.disabled=!motionAvailable();
  if($('format').selectedOptions[0].disabled)$('format').value='png';
  const orig=$('size').querySelector('[value=original]');
  orig.disabled=longest(frameSource())>8192;
  if(tab==='mock')$('size').value='original';
  else if(orig.disabled&&$('size').value==='original')$('size').value='4096';
  $('size').disabled=tab==='mock';
  orig.textContent=(tab==='mock'?'Nativa':'Original')+' · '+longest(frameSource())+' px';
  $('alpha').checked=tab==='photo'&&state.transparent;
  updateExport();$('exportDialog').showModal();
};
for(const id of ['size','format','edge','alpha','videoSize','fps'])$(id).oninput=updateExport;
async function makeMovie(){
  const {canEncodeVideo,Output,BufferTarget,CanvasSource,Mp4OutputFormat,WebMOutputFormat}=Mediabunny;
  const [width,height]=videoDimensions(),fps=+$('fps').value,count=design.duration*fps;
  const opts={width,height,bitrate:Math.round(width*height*fps*.23)};
  let codec;
  for(const candidate of ['avc','vp9','vp8'])if(await canEncodeVideo(candidate,opts)){codec=candidate;break}
  if(!codec)throw Error('O navegador não suporta este vídeo. Tente 1280 px no Chrome.');
  const mp4=codec==='avc',draw=compositor(width,height);
  const canvas=draw(0),target=new BufferTarget();
  const output=new Output({format:mp4?new Mp4OutputFormat():new WebMOutputFormat(),target});
  const stream=new CanvasSource(canvas,{codec,bitrate:opts.bitrate});
  output.addVideoTrack(stream,{frameRate:fps});
  await output.start();
  try{
    for(let i=0;i<count;i++){
      if(stopExport)throw Error('Exportação cancelada.');
      if(i)draw(i/count);
      await stream.add(i/fps,1/fps);
      if(i%4===0){
        $('download').textContent='Gerando vídeo · '+Math.round(100*i/count)+'%';
        await new Promise(r=>setTimeout(r,0));
      }
    }
    await output.finalize();
  }catch(e){await output.cancel().catch(()=>{});throw e}
  const ext=mp4?'mp4':'webm';
  return [new Blob([target.buffer],{type:'video/'+ext}),ext];
}
$('exportDialog').onclose=()=>{if(exporting)stopExport=true};
$('downloadForm').onsubmit=async e=>{
  e.preventDefault();
  if(exporting)return;
  const fmt=$('format').value;
  const filename=$('outName').value.trim().replace(/[\\/:*?"<>|]/g,'-')||'arte';
  const btn=$('download'),quality=+$('qualityRange').value/100;
  const transparent=!$('alphaRow').hidden&&$('alpha').checked;
  const controls=[...$('downloadForm').querySelectorAll('input:enabled,select:enabled')];
  controls.forEach(c=>c.disabled=true);
  exporting=true;stopExport=false;$('export').disabled=btn.disabled=true;btn.textContent='Preparando arquivo…';
  let native;
  await new Promise(resolve=>setTimeout(resolve,50));
  try{
    let blob,ext=fmt;
    if(fmt==='txt')blob=new Blob([render(img,state,1,true)],{type:'text/plain;charset=utf-8'});
    else if(fmt==='video')[blob,ext]=await makeMovie();
    else{
      const [w,h]=dims(frameSource(),outputEdge());
      if(tab==='mock'&&model.previewAsset){
        native=await loadLayers(model,true);mockRender.setModel(model,native);
      }
      const canvas=compositor(w,h,transparent,native||modelImages)(position);
      const mime='image/'+(fmt==='jpg'?'jpeg':fmt);
      blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
      if(tab!=='mock')canvas.width=canvas.height=1;
      if(!blob||blob.type!==mime)throw Error('Tente PNG ou uma resolução menor.');
    }
    if(stopExport)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download=filename+'.'+ext;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    $('exportDialog').close();toast('Arquivo gerado · '+link.download);
  }catch(error){
    $('summary').textContent=error.message;
  }finally{
    if(native){try{mockRender.setModel(model,modelImages)}catch(error){toast(error.message)}}
    controls.forEach(c=>c.disabled=false);
    exporting=false;btn.disabled=false;btn.innerHTML=icon('download')+'Baixar arquivo';preview();
  }
};
