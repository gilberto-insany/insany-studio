'use strict';
const $=id=>document.getElementById(id);
const paths={
  undo:'M9 5 4 10l5 5 M4 10h10a6 6 0 0 1 0 12',
  redo:'m15 5 5 5-5 5 M20 10H10a6 6 0 0 0 0 12',
  upload:'M12 15V3m-5 5 5-5 5 5 M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  download:'M12 3v12m-5-5 5 5 5-5 M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  add:'M5 12h14M12 5v14',minus:'M5 12h14',x:'m6 6 12 12M18 6 6 18',
  reset:'M3 11a9 9 0 1 1 2.7 7.4 M3 4v7h7',
  chevron:'m6 9 6 6 6-6',
  swap:'m16 3 4 4-4 4M4 7h16M8 21l-4-4 4-4m12 4H4',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2 M3 17l5-5 4 4 5-6 4 5 M9.5 8a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0',
  compare:'M12 2v20M8 5H5q-2 0-2 2v10q0 2 2 2h3 M16 5h3q2 0 2 2v10q0 2-2 2h-3',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  fit:'M3 7V3h4m10 0h4v4m0 10v4h-4m-10 0H3v-4M7 8h10v8H7z',
  bookmark:'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5z',
  trash:'M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7'
};
const icon=name=>'<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>{
  el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  if(el.title&&!el.textContent.trim())el.setAttribute('aria-label',el.title);
});
if(!canvasOf(1,1).toDataURL('image/webp').startsWith('data:image/webp'))$('format').querySelector('[value=webp]').remove();
const key='insany-ascii-presets-v1';
let saved=[];
try{saved=JSON.parse(localStorage.getItem(key)||'[]').filter(p=>presets.some(b=>b.mode===p.mode))}catch{}
let state={...presets[0]},img,name,undo=[],redo=[],snapshot,redraw=0,toastTimer,loadId=0;
let zoom=1,panX=0,panY=0,drag=null,comparison=false;
function toast(message){
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3100);
}
function showOriginal(active){
  if(active&&tab!=='photo')return;
  comparison=active;
  $('original').hidden=!active;
  $('art').style.visibility=active?'hidden':'';
  $('compare').setAttribute('aria-pressed',active);
}
function historyButtons(){
  $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
}
function commit(){
  if(!snapshot||JSON.stringify(snapshot)===JSON.stringify(state))return;
  undo.push(snapshot);if(undo.length>80)undo.shift();
  redo=[];snapshot={...state};historyButtons();
}
function restore(from,to){
  commit();
  if(!from.length)return;
  to.push({...state});state=from.pop();snapshot={...state};sync();
}
function change(prop,value,done=false){
  state[prop]=value;showOriginal(false);preview();
  if(done)commit();
}
function applyPreset(p){
  state={...base,...p};commit();sync();
}
function syncColors(){
  const letters=['ascii','binary'].includes(state.mode);
  const second=letters&&state.twoTone&&!state.natural;
  $('toneRow').hidden=!letters||state.natural;
  $('tones').hidden=!second;
  $('accentContainer').hidden=!second&&(state.mode!=='lines'||!state.blocks);
  $('inkContainer').hidden=state.natural;
  $('bgContainer').hidden=state.transparent;
  $('bgContainer').hidden=state.transparent||state.fill==='generator';
  $('swap').hidden=state.natural||$('bgContainer').hidden;
  $('photoFill').hidden=state.transparent;
  syncFill('photo',state);
}
function sync(){
  showOriginal(false);historyButtons();
  document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(state.id)===b.dataset.preset));
  $('alphabet').hidden=!['ascii','binary'].includes(state.mode);
  $('chars').value=state.chars;
  $('warpRow').hidden=$('blocksRow').hidden=state.mode!=='lines';
  syncColors();
  for(const prop of ['ink','bg','accent']){
    $(prop).value=state[prop];$(prop+'Hex').value=state[prop];
  }
  ['invert','natural','transparent','twoTone'].forEach(k=>$(k).checked=state[k]);
  document.querySelectorAll('#photos input[type=range]').forEach(input=>{
    if(!(input.id in state))return;input.value=state[input.id];formatRange(input);
  });
  preview();
}
function formatRange(input){
  input.style.setProperty('--p',(input.value-input.min)/(input.max-input.min)*100+'%');
  $(input.id+'Value').value=input.value+input.dataset.unit;
}
function slider(parent,id,label,min,max,unit='',value=0){
  $(parent).insertAdjacentHTML('beforeend','<div class="slider" id="'+id+'Row"><div class="row"><label for="'+id+'">'+label+'</label><output id="'+id+'Value" for="'+id+'"></output></div><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" data-unit="'+unit+'" value="'+value+'"></div>');
  const input=$(id);formatRange(input);
  input.oninput=()=>{
    formatRange(input);
    if(parent==='quality')return;
    change(id,+input.value);
    if(id==='blocks')$('accentContainer').hidden=!+input.value;
  };
  if(parent!=='quality')input.onchange=commit;
}
slider('params','density','Densidade',24,260);
slider('params','scale','Escala',35,170,'%');
slider('params','brightness','Brilho',-100,100);
slider('params','contrast','Contraste',-100,100);
slider('params','warp','Ondulação',0,100,'%');
slider('params','blocks','Blocos',0,12);
slider('tones','threshold','Limiar da segunda tinta',0,100,'%');
slider('mix','opacity','Opacidade do efeito',0,100,'%');
slider('mix','photo','Imagem de fundo',0,100,'%');
slider('mix','blur','Desfoque do fundo',0,60);
slider('mix','noise','Ruído',0,100,'%');
slider('quality','qualityRange','Qualidade',1,100,'%',96);
for(const [prop,label] of [['ink','Tinta'],['bg','Fundo'],['accent','Destaque']]){
  $('palette').insertAdjacentHTML('beforeend','<div id="'+prop+'Container"><label for="'+prop+'">'+label+'</label><div class="color"><input type="color" id="'+prop+'"><input aria-label="'+label+' em hexadecimal" type="text" maxlength="7" spellcheck="false" id="'+prop+'Hex"></div></div>');
  const picker=$(prop),hex=$(prop+'Hex');
  picker.oninput=()=>{hex.value=picker.value;change(prop,picker.value)};
  picker.onchange=commit;
  hex.onchange=()=>{
    const raw=hex.value.replace(/^#/,'');
    const str=raw.length===3?raw.split('').map(x=>x+x).join(''):raw;
    if(/^[0-9a-f]{6}$/i.test(str))change(prop,'#'+str,true);
    hex.value=picker.value=state[prop];
  };
  hex.onkeydown=e=>{if(e.key==='Enter')hex.blur()};
}
for(const k of ['invert','natural','transparent','twoTone'])$(k).onchange=()=>{change(k,$(k).checked,true);syncColors()};
$('swap').onclick=()=>{
  [state.bg,state.ink]=[state.ink,state.bg];commit();sync();
};
$('chars').oninput=e=>change('chars',e.target.value.trim()?e.target.value:base.chars);
$('chars').onchange=()=>{$('chars').value=state.chars;commit()};
$('chars').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
function sets(open){
  $('sets').hidden=!open;$('toggleSets').setAttribute('aria-expanded',open);
}
$('toggleSets').onclick=()=>sets($('sets').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('.field'))sets(false)});
for(const [title,chars] of [['Clássico',base.chars],['Símbolos','·+×✳✿●■'],['Binário','01'],['Blocos','░▒▓█'],['Numérico','1732456890'],['Insany','.:INSANY#█']]){
  const btn=document.createElement('button');btn.textContent=title;
  const code=document.createElement('code');code.textContent=chars;btn.append(code);
  btn.onclick=()=>{change('chars',chars,true);$('chars').value=chars;sets(false);$('toggleSets').focus()};
  $('sets').append(btn);
}
function thumbnails(){
  $('presets').replaceChildren();
  for(const p of presets){
    const b=document.createElement('button');
    b.className='preset';b.dataset.preset=p.id;
    b.setAttribute('aria-pressed',state.id===p.id);
    const c=render(img,{...p,density:Math.min(p.density,72)},420);
    const thumb=canvasOf(352,246),ctx=thumb.getContext('2d');
    const fit=Math.max(thumb.width/c.width,thumb.height/c.height)*1.12;
    ctx.fillStyle=p.bg;ctx.fillRect(0,0,352,246);
    ctx.drawImage(c,(352-c.width*fit)/2,(246-c.height*fit)*.4,c.width*fit,c.height*fit);
    b.append(thumb,p.name);b.onclick=()=>applyPreset(p);$('presets').append(b);
  }
}
function storePresets(items){
  try{localStorage.setItem(key,JSON.stringify(items));saved=items;customList();return true}
  catch{toast('Não foi possível salvar no navegador.');return false}
}
function customList(){
  $('custom').replaceChildren();
  for(const p of saved){
    const row=document.createElement('div');row.className='saved';
    const b=document.createElement('button');b.innerHTML=icon('bookmark')+'<span></span>';
    b.querySelector('span').textContent=p.name;b.dataset.preset=p.id;b.onclick=()=>applyPreset(p);
    b.setAttribute('aria-pressed',state.id===p.id);
    const del=document.createElement('button');del.className='icon';del.title='Excluir '+p.name;del.setAttribute('aria-label',del.title);
    del.innerHTML=icon('trash');
    del.onclick=()=>{if(confirm('Excluir o preset “'+p.name+'”?'))storePresets(saved.filter(item=>item!==p))};
    row.append(b,del);$('custom').append(row);
  }
}
$('save').onclick=()=>{
  $('presetName').value='';$('saveDialog').showModal();$('presetName').focus();
};
$('saveForm').onsubmit=e=>{
  e.preventDefault();
  const label=$('presetName').value.trim();
  if(!label)return $('presetName').focus();
  if(tab==='design')return saveBackground(label);
  const preset={...state,id:'custom-'+Date.now(),name:label};
  $('saveDialog').close();
  if(storePresets([...saved,preset])){applyPreset(preset);toast('Preset salvo neste navegador.')}
};
$('reset').onclick=()=>applyPreset([...presets,...saved].find(p=>p.id===state.id)||presets.find(p=>p.mode===state.mode));
$('undo').onclick=()=>restore(undo,redo);$('redo').onclick=()=>restore(redo,undo);
document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d&&!d.querySelector('form').contains(e.target)){
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
  }};
});

function fitView(){
  const frame=frameSource();if(!frame)return;
  const vp=$('viewport'),paper=$('paper'),w=vp.clientWidth,h=vp.clientHeight;
  const pad=Math.min(w,h)<400?6:12;
  const k=Math.max(.001,Math.min((w-2*pad)/frame.naturalWidth,(h-2*pad)/frame.naturalHeight))*zoom;
  const a=frame.naturalWidth*k,b=frame.naturalHeight*k;
  const limitX=Math.max(0,(a-w)/2+pad),limitY=Math.max(0,(b-h)/2+pad);
  panX=clamp(panX,-limitX,limitX);panY=clamp(panY,-limitY,limitY);
  paper.style.width=a+'px';paper.style.height=b+'px';
  paper.style.transform='translate(-50%, -50%) translate('+panX+'px,'+panY+'px)';
  vp.style.cursor=zoom>1?(drag?'grabbing':'grab'):'default';
  $('percent').textContent=Math.round(zoom*100)+'%';
  $('minus').disabled=zoom<=.25;$('plus').disabled=zoom>=6;
}
function setZoom(value,x=0,y=0){
  const next=clamp(value,.25,6);
  panX=x-(x-panX)*next/zoom;panY=y-(y-panY)*next/zoom;
  zoom=next;fitView();
}
$('plus').onclick=()=>setZoom(zoom+.25);$('minus').onclick=()=>setZoom(zoom-.25);
$('fit').onclick=$('percent').onclick=()=>setZoom(1);
$('viewport').onwheel=e=>{
  e.preventDefault();
  const r=$('viewport').getBoundingClientRect();
  setZoom(zoom*Math.exp(-e.deltaY*.002),e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2);
};
$('viewport').onpointerdown=e=>{
  if(zoom<=1)return;
  $('viewport').setPointerCapture(e.pointerId);drag=[e.clientX-panX,e.clientY-panY];fitView();
};
$('viewport').onpointermove=e=>{if(drag){panX=e.clientX-drag[0];panY=e.clientY-drag[1];fitView()}};
$('viewport').onlostpointercapture=()=>{drag=null;fitView()};
$('viewport').ondblclick=()=>setZoom(zoom>1?1:2);

$('focus').onclick=()=>{
  const active=document.body.classList.toggle('focus');
  $('focus').innerHTML=icon(active?'shrink':'expand');
  $('focus').title=active?'Sair do modo ampliado (Esc)':'Ampliar área de trabalho (F)';
  $('focus').setAttribute('aria-label',$('focus').title);fitView();
};
$('compare').onclick=()=>showOriginal(!comparison);
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){
    sets(false);showOriginal(false);if(document.body.classList.contains('focus'))$('focus').click();
  }
  if(e.target.matches('input,select,textarea'))return;
  if(tab==='photo'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();$(e.shiftKey?'redo':'undo').click();return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key.toLowerCase()==='f')$('focus').click();
  if(e.code==='Space'&&tab!=='photo'&&!e.target.closest('button')){e.preventDefault();if(!e.repeat&&!$('player').hidden)$('play').click();return}
  if(e.code==='Space'&&!e.repeat&&!e.target.closest('button')){e.preventDefault();showOriginal(true)}
});
document.addEventListener('keyup',e=>{if(e.code==='Space'&&!e.target.closest('button'))showOriginal(false)});

async function loadImage(url,label,isDemo=false){
  const id=++loadId;
  try{
    const next=new Image();next.src=url;await next.decode();
    if(isDemo){
      const n=next.naturalWidth,c=canvasOf(Math.round(n*1.17),Math.round(n*1.035)),ctx=c.getContext('2d');
      ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(next,(c.width-n)/2,c.height-n);
      next.src=c.toDataURL();await next.decode();
    }
    if(id!==loadId)return;
    if(!next.naturalWidth||!next.naturalHeight)throw Error();
    if(img?.src.startsWith('blob:'))URL.revokeObjectURL(img.src);
    img=next;name=label;
    $('original').src=img.src;
    setZoom(1);showOriginal(false);thumbnails();preview();
  }catch{toast('Não consegui abrir a imagem. Tente PNG, JPG ou WebP.')}
  finally{if(url.startsWith('blob:')&&img?.src!==url)URL.revokeObjectURL(url)}
}
function importFile(f){
  if(!f)return;
  if(!/^image\/(jpeg|png|webp|avif|gif|bmp)$/.test(f.type))return toast('Escolha uma imagem PNG, JPG, WebP, AVIF, GIF ou BMP.');
  if(tab==='mock')return mockUpload(f);
  if(tab==='design'||tab==='qr')switchTab('photo');
  loadImage(URL.createObjectURL(f),f.name);
}
$('upload').onclick=()=>$('file').click();
$('file').onchange=e=>{importFile(e.target.files[0]);e.target.value=''};
window.addEventListener('paste',e=>{if(!document.querySelector('dialog[open]'))importFile(e.clipboardData.files[0])});
window.addEventListener('dragover',e=>{
  e.preventDefault();
  if(e.dataTransfer.types.includes('Files')&&!document.querySelector('dialog[open]'))$('drop').hidden=false;
});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
window.addEventListener('drop',e=>{
  e.preventDefault();$('drop').hidden=true;
  if(!document.querySelector('dialog[open]'))importFile(e.dataTransfer.files[0]);
});
