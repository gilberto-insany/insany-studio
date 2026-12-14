'use strict';
const mockDefault={
  fit:'cover',zoom:1,panX:0,panY:0,screenBrightness:100,screenContrast:100,screenSaturation:100,screenTemperature:0,
  sceneBrightness:100,sceneContrast:100,sceneSaturation:100,sceneTemperature:0,reflection:1,bodyAmount:0,bodyColor:'#a4b2c0'
};
let model=collection[0],mockState,modelImages,mockRender,modelTicket=0,screen='photo',uploaded,uploadName;
const mockProps=[];
async function loadLayers(m,native=false){
  const files=!native&&m.small?m.small:m.full;
  return Promise.all(files.map(async src=>{
    const image=new Image();image.src=src;
    try { await image.decode() } catch {throw Error('Falha ao carregar o modelo. Selecione-o para tentar novamente.')}
    return image;
  }));
}
function storeMock(){
  try{localStorage.setItem('insany.model.'+model.id,JSON.stringify(mockState))}catch{}
}
function modelList(){
  $('gallery').replaceChildren();
  for(const m of collection.filter(m=>!$('family').value||m.family===$('family').value)){
    const b=document.createElement('button');b.className='model';b.dataset.model=m.id;
    b.title=m.family+' '+m.id+' · '+m.name;b.setAttribute('aria-label',b.title);
    b.setAttribute('aria-pressed',m===model);
    const thumb=document.createElement('img');thumb.loading="lazy";thumb.src=m.thumb;thumb.alt='';
    const label=document.createElement('span');label.textContent=m.id;
    b.append(thumb,label);b.onclick=()=>selectModel(m);$('gallery').append(b);
  }
}
function adjustMock(){
  for(const [id,format] of mockProps){
    const input=$(id);input.value=mockState[id];formatRange(input);
    $(id+'Value').value=format(mockState[id]);
  }
  document.querySelectorAll('[data-fit]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.fit===mockState.fit));
  $('metal').value=mockState.bodyColor;
  $('artSource').value=screen;
  const q=model.quad.map(([x,y])=>[x*model.width,y*model.height]);
  const distance=(i,j)=>Math.hypot(q[i][0]-q[j][0],q[i][1]-q[j][1]);
  const low=screen==='file'&&uploaded&&(uploaded.width<Math.max(distance(0,1),distance(2,3))*mockState.zoom||
    uploaded.height<Math.max(distance(0,3),distance(1,2))*mockState.zoom);
  $('qualityNote').hidden=screen!=='file';
  $('qualityNote').textContent=screen==='file'?uploadName+(low?' · A tela pode perder nitidez neste tamanho.':''):'';
}
async function selectModel(m){
  const ticket=++modelTicket;
  model=m;modelImages=null;mockState={...mockDefault};
  try{Object.assign(mockState,JSON.parse(localStorage.getItem('insany.model.'+m.id)||'{}'))}catch{}
  document.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.model===m.id));
  adjustMock();setZoom(1);preview();
  $('pending').textContent='Carregando '+m.family+' '+m.id+'…';$('pending').hidden=tab!=='mock';
  try{
    mockRender??=new MockupRenderer(canvasOf(768,1024));
    const layers=await loadLayers(m);
    if(ticket!==modelTicket)return;
    mockRender.setModel(m,layers);modelImages=layers;
    $('pending').hidden=true;
    preview();
  }catch(err){
    if(ticket!==modelTicket)return;
    $('pending').textContent=err.message;$('pending').hidden=tab!=='mock';
  }
}
async function mockUpload(file){
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await image.decode();
    if(image.width>mockRender.maxSize||image.height>mockRender.maxSize)throw Error();
    uploaded=image;uploadName=file.name;screen='file';
    Object.assign(mockState,{panX:0,panY:0,zoom:1});storeMock();adjustMock();preview();
  }catch{toast('Tente uma imagem menor em PNG, JPEG ou WebP.')}
  finally{URL.revokeObjectURL(url)}
}
function setupMock(){
  const percent=v=>v+'%',round=v=>Math.round(v*100)+'%';
  function param(parent,id,label,min,max,step=1,format=percent){
    slider(parent,id,label,min,max);
    const input=$(id);input.step=step;
    mockProps.push([id,format]);
    input.oninput=()=>{mockState[id]=+input.value;adjustMock();preview()};
    input.onchange=storeMock;
    input.ondblclick=()=>{mockState[id]=mockDefault[id];adjustMock();preview();storeMock()};
  }
  param('cropParams','zoom','Zoom',1,3,.01,round);
  param('cropParams','panX','Posição horizontal',-1,1,.01,round);
  param('cropParams','panY','Posição vertical',-1,1,.01,round);
  for(const prefix of ['screen','scene']){
    for(const [id,label] of [['Brightness','Brilho'],['Contrast','Contraste'],['Saturation','Saturação']])
      param(prefix+'Params',prefix+id,label,0,200);
    param(prefix+'Params',prefix+'Temperature','Temperatura',-100,100,1,String);
  }
  param('sceneParams','reflection','Reflexo do vidro',0,2,.01,round);
  param('bodyParams','bodyAmount','Intensidade da cor',0,100);
  $('metal').oninput=()=>{mockState.bodyColor=$('metal').value;mockState.bodyAmount||=50;adjustMock();preview();storeMock()};
  document.querySelectorAll('[data-fit]').forEach(b=>b.onclick=()=>{mockState.fit=b.dataset.fit;adjustMock();preview();storeMock()});
  $('family').onchange=modelList;
  $('artSource').onchange=()=>{
    const selected=$('artSource').value;
    if(selected==='file'&&!uploaded){$('artSource').value=screen;$('file').click();return}
    screen=selected;adjustMock();preview();
  };
  $('resetMock').onclick=()=>{mockState={...mockDefault};screen='native';adjustMock();preview();storeMock()};
  modelList();
}
