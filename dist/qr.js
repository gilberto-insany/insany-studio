'use strict';
const qr=(()=>{
  const colors={ink:'#101014',bg:'#ffffff'};
  const input=$('qrText'),level=$('qrLevel'),size=$('qrSize');
  const art=canvasOf(1,1),margin=4;
  art.id='art';
  art.className='qr-preview';
  art.setAttribute('aria-label','Prévia do QR Code');
  let matrix,content,correction;

  // Both exports use the same module coordinates, including the quiet zone.
  function runs(visit){
    const n=matrix.size;
    for(let y=0;y<n;y++){
      let x=0;
      while(x<n){
        if(!matrix.get(y,x)){x++;continue}
        const start=x++;
        while(x<n&&matrix.get(y,x))x++;
        visit(start+margin,y+margin,x-start);
      }
    }
  }
  function raster(canvas,edge){
    canvas.width=canvas.height=edge;
    const ctx=canvas.getContext('2d');
    const px=i=>Math.round(i*edge/(matrix.size+2*margin));
    ctx.fillStyle=colors.bg;
    ctx.fillRect(0,0,edge,edge);
    ctx.fillStyle=colors.ink;
    runs((x,y,w)=>ctx.fillRect(px(x),px(y),px(x+w)-px(x),px(y+1)-px(y)));
    return canvas;
  }
  function vector(){
    const n=matrix.size+2*margin;
    let path='';
    runs((x,y,w)=>{path+='M'+x+' '+y+'h'+w+'v1h-'+w+'z'});
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges">'+
      '<rect width="'+n+'" height="'+n+'" fill="'+colors.bg+'"/><path fill="'+colors.ink+'" d="'+path+'"/></svg>';
    return new Blob([svg],{type:'image/svg+xml'});
  }
  function light(hex){
    const [r,g,b]=hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255);
    return .299*r+.587*g+.114*b;
  }
  function draw(){
    const value=input.value;
    let error='';
    if(!value.trim())error='Digite um link ou texto para gerar o QR Code.';
    else if(value.length>7089)error='Texto muito longo. Reduza o conteúdo.';
    else if(content!==value||correction!==level.value||!matrix){
      try{
        matrix=StudioQR.create(value,{errorCorrectionLevel:level.value}).modules;
        content=value;correction=level.value;
      }catch{error='Não foi possível gerar o código. Reduza o texto ou a correção de erros.'}
    }
    if(error){matrix=null;content=''}
    if(art!==$('art'))$('art').replaceWith(art);
    art.style.visibility='';
    $('paper').classList.remove('alpha');
    $('paper').hidden=!matrix;
    $('qrEmpty').hidden=!!matrix;
    $('qrEmpty').textContent=error;
    $('filename').title=$('filename').textContent='QR Code';
    $('dims').textContent=matrix?matrix.size+' × '+matrix.size+' módulos':'';
    $('export').disabled=!matrix;
    document.querySelectorAll('[data-qr-download]').forEach(b=>b.disabled=!matrix);
    $('qrWarning').hidden=!matrix||light(colors.bg)-light(colors.ink)>.45;
    if(matrix){
      const n=matrix.size+margin*2;
      raster(art,n*Math.ceil(1024/n));
    }
  }
  async function download(format,filename){
    if(!matrix)return;
    try{
      const blob=format==='svg'?vector():await new Promise(resolve=>raster(canvasOf(1,1),+size.value).toBlob(resolve,'image/png'));
      if(!blob)throw Error();
      const a=document.createElement('a');
      a.download=filename+'.'+format;
      a.href=URL.createObjectURL(blob);
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      $('qrExport').close();
      toast('Arquivo gerado · '+a.download);
    }catch{toast('Não foi possível baixar o QR Code. Tente novamente.')}
  }
  input.addEventListener('focus',()=>{if(input.value===input.defaultValue)input.select()},{once:true});
  input.oninput=level.onchange=draw;
  $('qrClear').onclick=()=>{input.value='';draw();input.focus()};
  document.querySelectorAll('[data-qr-download]').forEach(b=>b.onclick=()=>download(b.dataset.qrDownload,'qr-code'));
  $('qrForm').onsubmit=e=>{
    e.preventDefault();
    const name=$('qrName').value.trim().replace(/[\\/:*?"<>|]/g,'-').replace(/\.(png|svg)$/i,'')||'qr-code';
    download($('qrFormat').value,name);
  };
  $('qrFormat').onchange=()=>{$('qrDialogSizeRow').hidden=$('qrFormat').value==='svg'};
  $('qrDialogSize').innerHTML=size.innerHTML;
  $('qrDialogSize').onchange=()=>{size.value=$('qrDialogSize').value};
  function open(){
    $('qrDialogSize').value=size.value;
    $('qrExport').showModal();
  }
  return {colors,draw,open};
})();
