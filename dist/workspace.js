'use strict';
let tab='photo',design={...designs[0]},position=0,playing=false,painting=null,exporting=false,clock=0;
const bgKey='insany.backgrounds.v1';
let favorites=[];
try{favorites=JSON.parse(localStorage.getItem(bgKey)||'[]').filter(p=>designs.some(d=>d.shape===p.shape))}catch{}
function setTheme(dark){
  document.documentElement.classList.toggle('dark',dark);
  paths.moon='M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z';
  paths.sun='M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M19 5l-1.4 1.4M6.4 17.6 5 19';
  $('theme').innerHTML=icon(dark?'sun':'moon');$('theme').title=dark?'Tema claro':'Tema escuro';
  $('theme').setAttribute('aria-label',$('theme').title);
  try{localStorage.setItem('insany.theme',dark?'dark':'light')}catch{}
}
let darkMode=false;
try{darkMode=localStorage.getItem('insany.theme')==='dark'}catch{}
setTheme(darkMode);$('theme').onclick=()=>setTheme(!document.documentElement.classList.contains('dark'));
$('more').onclick=()=>{
  const open=$('presets').classList.toggle('all');
  $('more').setAttribute('aria-expanded',open);$('more').textContent=open?'Ver menos':'Ver mais 6 presets';
};
const config=group=>group==='photo'?state:group==='qr'?qr.colors:design;
function edit(group,k,v,done=false){
  if(group==='photo')change(k,v,done);
  else{config(group)[k]=v;preview()}
}
function swatch(parent,group,k,label){
  const id=group+k;
  $(parent).insertAdjacentHTML('beforeend','<div id="'+id+'Wrap"><label for="'+id+'">'+label+'</label><div class="color"><input type="color" id="'+id+'"><input aria-label="'+label+' em hexadecimal" type="text" maxlength="7" spellcheck="false" id="'+id+'Hex"></div></div>');
  const hex=$(id+'Hex');
  $(id).oninput=()=>{hex.value=$(id).value;edit(group,k,hex.value)};
  $(id).onchange=()=>{if(group==='photo')commit()};
  hex.onchange=()=>{
    const color=hex.value.trim().replace(/^#/,'');
    if(/^[0-9a-f]{6}$/i.test(color))edit(group,k,'#'+color,true);
    hex.value=$(id).value=config(group)[k];
  };
  hex.onkeydown=e=>{if(e.key==='Enter')hex.blur()};
}
function rangeFor(parent,group,k,label,min,max,unit=''){
  const id=group+k;
  slider(parent,id,label,min,max,unit);
  $(id).oninput=()=>{formatRange($(id));edit(group,k,+$(id).value)};
  $(id).onchange=()=>{if(group==='photo')commit()};
}
function readRange(id,v){$(id).value=v;formatRange($(id))}
function makeFill(group){
  const parent=group+'Fill';
  $(parent).innerHTML='<label class="row">Fundo<select id="'+group+'Kind"><option value="solid">Sólido</option><option value="linear">Gradiente linear</option><option value="radial">Gradiente radial</option>'+
    (group==='photo'?'<option value="generator">Do gerador</option>':'')+'</select></label><div id="'+group+'Stops" class="stops"></div><label id="'+group+'ThirdRow" class="row">Cor intermediária<input type="checkbox" class="switch" id="'+group+'Third"></label>';
  swatch(group+'Stops',group,'mid','Meio');swatch(group+'Stops',group,'end','Final');
  rangeFor(parent,group,'angle','Ângulo',0,360,'°');
  $(group+'Kind').onchange=()=>{
    edit(group,'fill',$(group+'Kind').value,true);
    if(group==='photo')syncColors();else syncDesign();
  };
  $(group+'Third').onchange=()=>{edit(group,'third',$(group+'Third').checked,true);syncFill(group,config(group))};
}
function syncFill(group,s){
  const gradient=s.fill==='linear'||s.fill==='radial';
  $(group+'Kind').value=s.fill;
  $(group+'ThirdRow').hidden=$(group+'Stops').hidden=!gradient;
  $(group+'Third').checked=s.third;$(group+'midWrap').hidden=!s.third;
  for(const k of ['mid','end'])$(group+k).value=$(group+k+'Hex').value=s[k];
  $(group+'angleRow').hidden=s.fill!=='linear';
  readRange(group+'angle',s.angle);
}
makeFill('photo');makeFill('design');
swatch('qrPalette','qr','ink','Código');swatch('qrPalette','qr','bg','Fundo');
for(const k of ['ink','bg'])$('qr'+k).value=$('qr'+k+'Hex').value=qr.colors[k];
swatch('designPalette','design','ink','Desenho');swatch('designPalette','design','bg','Fundo');
const ranges=[
 ['density','Densidade',24,280],['amount','Intensidade',0,100,'%'],['size','Escala',35,170,'%'],
 ['cycles','Frequência',1,8],['offset','Posição vertical',-50,50,'%'],['duration','Duração do loop',2,20,' s']
];
for(const args of ranges)rangeFor(args[0]==='duration'?'motion':'designParams','design',...args);
$('word').oninput=()=>edit('design','word',$('word').value);
$('ratio').onchange=()=>{edit('design','ratio',$('ratio').value);setZoom(1)};
$('reverse').onchange=()=>edit('design','reverse',$('reverse').checked);
$('swapDesign').onclick=()=>{[design.bg,design.ink]=[design.ink,design.bg];syncDesign()};
$('saveDesign').onclick=$('save').onclick;
$('resetDesign').onclick=()=>pickDesign([...designs,...favorites].find(p=>p.id===design.id)||designs.find(p=>p.shape===design.shape),true);
function pickDesign(item,reset=false){
  design={...item,ratio:reset||typeof item.id==='string'?item.ratio:design.ratio};
  position=0;syncDesign();setZoom(1);
}
function saveBackground(label){
  const item={...design,name:label,id:'saved-'+Date.now()};
  try{localStorage.setItem(bgKey,JSON.stringify([...favorites,item]));favorites.push(item)}
  catch{$('saveDialog').close();toast('Sem espaço para o preset.');return}
  $('saveDialog').close();listSaved();pickDesign(item);toast('Fundo salvo neste navegador.');
}
function listSaved(){
  $('savedDesigns').replaceChildren();
  for(const item of favorites){
    const div=document.createElement('div');div.className='saved';
    const btn=document.createElement('button');btn.innerHTML=icon('bookmark')+'<span></span>';
    btn.lastChild.textContent=item.name;btn.dataset.design=item.id;btn.onclick=()=>pickDesign(item);
    const del=document.createElement('button');del.className='icon';del.innerHTML=icon('trash');del.setAttribute('aria-label','Excluir '+item.name);
    del.onclick=()=>{
      if(!confirm('Excluir “'+item.name+'”?'))return;
      const next=favorites.filter(f=>f!==item);
      try{localStorage.setItem(bgKey,JSON.stringify(next));favorites=next;listSaved();syncDesign()}catch{toast('Erro ao remover preset.')}
    };
    div.append(btn,del);$('savedDesigns').append(div);
  }
}
function syncDesign(){
  const s=design;
  document.querySelectorAll('[data-design]').forEach(b=>b.setAttribute('aria-pressed',String(s.id)===b.dataset.design));
  $('wordLabel').hidden=s.shape!=='orbit';$('word').value=s.word;
  $('ratio').value=s.ratio;$('reverse').checked=s.reverse;
  for(const k of ['bg','ink'])$('design'+k).value=$('design'+k+'Hex').value=s[k];
  for(const [k] of ranges){
    readRange('design'+k,s[k]);
    $('design'+k+'Row').hidden=k!=='duration'&&(s.shape==='plain'||s.shape==='aura'&&['cycles','density'].includes(k));
  }
  $('designinkWrap').hidden=$('swapDesign').hidden=s.shape==='plain';
  syncFill('design',s);preview();
}
for(const item of designs){
  const b=document.createElement('button');b.className='preset';b.dataset.design=item.id;
  b.append(drawDesign(canvasOf(352,246),{...item,density:Math.min(112,item.density)}),item.name);
  b.onclick=()=>pickDesign(item);$('designs').append(b);
}
function frameSource(){
  if(tab==='qr')return {naturalWidth:1024,naturalHeight:1024};
  if(tab==='design')return ratioSource(design.ratio);
  if(tab==='mock')return {naturalWidth:model.width,naturalHeight:model.height};
  return img;
}
function motionAvailable(){
  const source=tab==='mock'?screen:tab;
  return (source==='design'||source==='photo'&&state.fill==='generator'&&!state.transparent)
    &&(design.shape!=='plain'||design.fill!=='solid');
}
function switchTab(next){
  if(exporting)return;
  if(location.protocol!=='file:'&&(!location.hash||location.hash==='#qr')){
    const hash=next==='qr'?'#qr':'';
    if(location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
  }
  tab=next;showOriginal(false);
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===next));
  $('photos').hidden=$('undo').hidden=$('redo').hidden=$('compare').hidden=next!=='photo';
  $('backgrounds').hidden=next!=='design';$('models').hidden=next!=='mock';
  $('qrPanel').hidden=next!=='qr';$('qrEmpty').hidden=true;$('paper').hidden=false;
  $('toMock').hidden=next==='mock'||next==='qr';$('pending').hidden=true;
  $('upload').hidden=next==='design'||next==='qr';
  $('upload').querySelector('span').textContent=next==='mock'?'Importar tela':'Importar imagem';
  if(next==='mock'){if(!modelImages)selectModel(model);else adjustMock()}
  if(next==='design')syncDesign();
  if(next==='photo')historyButtons();
  setZoom(1);preview();
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
  if(b.dataset.tab==='mock'&&tab!=='mock'&&tab!=='qr')screen=tab;
  switchTab(b.dataset.tab);
});
$('useScreen').onclick=$('toMock').onclick=()=>{screen=tab;switchTab('mock')};
$('useBehind').onclick=()=>{
  state.transparent=false;state.fill='generator';commit();sync();switchTab('photo');
  toast('Fundo aplicado. Edite a animação em Fundos.');
};
function makeArtwork(source,w,h,transparent=false){
  if(source==='design'){
    const c=canvasOf(w,h);return phase=>drawDesign(c,design,phase,transparent);
  }
  const animated=state.fill==='generator'&&!transparent;
  const layer=render(img,{...state,transparent:transparent||animated},Math.max(w,h));
  if(!animated&&layer.width===w&&layer.height===h)return ()=>layer;
  const c=canvasOf(w,h),ctx=c.getContext('2d');
  return phase=>{
    if(animated)drawDesign(c,design,phase);
    else ctx.clearRect(0,0,w,h);
    ctx.drawImage(layer,0,0,w,h);return c;
  };
}
function compositor(w,h,transparent=false,layers=modelImages){
  if(tab!=='mock')return makeArtwork(tab,w,h,transparent);
  const source=screen,settings={...mockState};
  let getTexture;
  if(source==='native')getTexture=()=>layers[1];
  else if(source==='file')getTexture=()=>uploaded;
  else{
    const edge=Math.min(mockRender.maxSize,Math.ceil(h*1.14*settings.zoom),6144);
    getTexture=makeArtwork(source,...dims(source==='design'?ratioSource(design.ratio):img,edge));
  }
  return phase=>{
    const art=getTexture(phase);
    settings.artAspect=source==='native'?model.aspect:art.width/art.height;
    mockRender.setTexture(1,art);mockRender.draw(settings,w,h);return mockRender.canvas;
  };
}
function paint(){
  if(!painting||exporting)return;
  const c=painting(position);
  if($('art')!==c){c.id='art';c.setAttribute('aria-label','Prévia da composição');$('art').replaceWith(c)}
  c.style.visibility=comparison?'hidden':'';
  $('seek').value=Math.round(position*1000);$('seek').style.setProperty('--p',position*100+'%');
  $('time').textContent=(position*design.duration).toFixed(1)+' / '+design.duration+' s';
}
function preview(){
  cancelAnimationFrame(redraw);
  painting=null;
  if(tab==='qr'){setPlaying(false);$('player').hidden=true;qr.draw();return}
  redraw=requestAnimationFrame(()=>{
    if(!img||exporting)return;
    const source=frameSource();
    $('filename').textContent=tab==='photo'?name:tab==='design'?design.name+' · '+design.ratio:model.family+' '+model.id+' · '+model.name;
    $('filename').title=$('filename').textContent;
    $('dims').textContent=source.naturalWidth+' × '+source.naturalHeight+' px';
    $('player').hidden=!motionAvailable();
    if($('player').hidden)setPlaying(false);
    $('paper').classList.toggle('alpha',tab==='photo'&&state.transparent);
    $('export').disabled=tab==='mock'&&!modelImages;
    if($('export').disabled){$('art').style.visibility='hidden';return}
    try{
      const edge=tab==='mock'?1024:tab==='design'?1440:Math.min(3200,Math.max(1800,state.density*12));
      painting=compositor(...dims(source,edge),tab==='photo'&&state.transparent);
      paint();
    }catch(e){setPlaying(false);painting=null;toast(e.message)}
  });
}
function tick(now){
  if(!playing)return;
  if(now-clock>=1000/30){
    position=(position+(now-clock)/1000/design.duration)%1;clock=now;
    try{paint()}catch(e){toast(e.message);setPlaying(false);return}
  }
  requestAnimationFrame(tick);
}
function setPlaying(on){
  if(on&&!playing){clock=performance.now();requestAnimationFrame(tick)}
  playing=on;
  paths.play='M7 4l13 8-13 8z';paths.pause='M8 5v14m8-14v14';
  $('play').innerHTML=icon(on?'pause':'play');$('play').title=on?'Pausar':'Reproduzir';
  $('play').setAttribute('aria-label',$('play').title);
}
$('play').onclick=()=>setPlaying(!playing);
$('seek').oninput=()=>{setPlaying(false);position=+$('seek').value/1000;paint()};
new ResizeObserver(fitView).observe($('viewport'));
setupMock();listSaved();customList();snapshot={...state};sync();switchTab(location.hash==='#qr'?'qr':'photo');setPlaying(false);
loadImage("assets/papoula.png",'Papoula.png',true);
