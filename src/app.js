const $=id=>document.getElementById(id)
const main=$('app'),canvas=$('screen'),ctx=canvas.getContext('2d'),surface=$('surface')
let source=kitten(),state=createView(source),layout
let toastHandle, scheduled=0, token=0
const dialogOpen=()=>document.querySelector('dialog[open]')
function say(text) {
  $('notice').textContent=text
  $('notice').hidden=false
  clearTimeout(toastHandle)
  toastHandle=setTimeout(()=>$('notice').hidden=true,3000)
}
function place(el,x,y,w,h) {
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
}
function syncTargets() {
  const seen=new Set(), parent=$('targets')
  for(const btn of layout.buttons){
    const {id,x,y,w,h,label,selected,disabled}=btn
    seen.add(id)
    let el=controls.get(id)
    if(!el){
      el=document.createElement('button');el.type='button'
      el.addEventListener('click',()=>runCommand(id))
      el.dataset.action=id
      parent.appendChild(el)
      controls.set(id,el)
    }
    el.disabled=disabled
    if(el.title!==label) {
      el.title=label
      el.setAttribute('aria-label',label)
    }
    if(selected!==null)el.setAttribute('aria-pressed',String(selected))
    else el.removeAttribute('aria-pressed')
    place(el,x,y,w,h)
  }
  for(const [id,el] of controls) if(!seen.has(id)){el.remove();controls.delete(id)}
  const a=layout.grid.area
  place(surface,a.x,a.y,a.width,a.height)
  surface.style.cursor=state.tool==='pan'?(state.zoom>1?'grab':'pointer'):'crosshair'
}
const controls=new Map()
function render() {
  if(scheduled)cancelAnimationFrame(scheduled)
  scheduled=0
  const w=main.clientWidth, vh=window.innerHeight
  if (w<1)return
  const h=metrics(w,vh).height
  const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(11000000/(w*h)))
  const cw=Math.ceil(w*ratio),ch=Math.ceil(h*ratio)
  if(canvas.width!==cw||canvas.height!==ch){
    canvas.width=cw;canvas.height=ch;canvas.style.height=h+'px'
  }
  ctx.setTransform(cw/w,0,0,ch/h,0,0)
  layout=drawApp(ctx,w,vh,state)
  syncTargets()
}
function schedule() {if(!scheduled)scheduled=requestAnimationFrame(render)}
function runCommand(id) {
  if(gesture || dialogOpen())return
  state.pointer=null
  const extra=perform(state,layout,id)
  if(!extra) {render();return}
  switch(extra) {
    case 'help':$('guide').showModal();break
    case 'import':$('file').click();break
    case 'save':savePanel();break
    case 'settings':case 'brand':case 'limit':case 'preset0':configure(extra);break
    case 'preset29':case 'preset58':{
      const n=Number(id.slice(6))
      applyOptions({...state.plan.cfg,w:n,h:n,customSize:false})
      break
    }
    case 'swap':case 'pickInk':chooseInk();break
  }
}
document.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>el.closest('dialog').close())
for(const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(event.clientX<b.left || event.clientX>b.right || event.clientY<b.top || event.clientY>b.bottom)dialog.close()
  })
}
function replaceAfterConsent(action) {
  if(!state.dirty)return action()
  $('accept').onclick=()=>{$('question').close();action()}
  $('question').showModal()
}
function replaceImage(image, cfg, name, demo=false, restored=null) {
  try{
    const next=createView(image,cfg)
    if(restored) {next.plan=restored; next.active=Object.keys(restored.colors)[0]||''}
    next.demo=demo;next.name=name
    source=image;state=next
    render()
    if(!tally(state.plan).total)say('这张图没有可见颜色，可以选色绘制或关闭透明留空')
    else if(restored)say('已恢复图纸和勾选进度')
    else say('已生成 '+cfg.w+' × '+cfg.h+' 格图纸')
  }catch(error){say(error.message||'生成失败，请换一张较小的照片')}
}
$('restore').onclick=()=>{
  $('guide').close()
  replaceAfterConsent(()=>replaceImage(kitten(),{w:58,h:58,brand:'mard',limit:12,keepAlpha:true},'晴天小橘',true))
}

async function importFile(file) {
  if(!file||dialogOpen())return
  if(gesture)stopGesture(true)
  const version=++token
  let url
  try{
    const name=(file.name||'照片').replace(/\.[^.]+$/,'').replace(/[\u0000-\u001F\u202A-\u202E\u2066-\u2069]/g,'').slice(0,64)||'照片'
    if(/\.(douge|json)$/i.test(file.name)){
      if(file.size>400000)throw Error('工程文件过大')
      const p=parsePlan(await file.text())
      if(version===token&&!dialogOpen())replaceAfterConsent(()=>replaceImage(asImage(p),p.cfg,name,false,p))
      return
    }
    if(file.size>50*1024*1024)throw Error('请使用小于 50 MB 的图片')
    if((file.type && !/^image\/(png|jpeg|webp|avif|bmp|heic|heif|x-png)$/i.test(file.type)) ||
       (!file.type && !/\.(png|jpe?g|webp|avif|bmp|heic|heif)$/i.test(file.name)))throw Error('请选择照片或 .douge 工程文件')
    const image=new Image()
    url=URL.createObjectURL(file);image.src=url
    try {await image.decode()}catch{throw Error('无法读取这张图，请尝试 JPG、PNG 或 WebP')}
    if (version!==token||dialogOpen())return
    const scale=Math.min(1, 2300/Math.max(image.naturalWidth,image.naturalHeight))
    const p=document.createElement('canvas')
    p.width=Math.max(1,Math.round(image.naturalWidth*scale))
    p.height=Math.max(1,Math.round(image.naturalHeight*scale))
    const pc=p.getContext('2d',{willReadFrequently:true})
    pc.imageSmoothingQuality='high'
    pc.drawImage(image,0,0,p.width,p.height)
    const pixels=pc.getImageData(0,0,p.width,p.height)
    p.width=p.height=1
    replaceAfterConsent(()=>replaceImage(pixels,state.plan.cfg,name))
  }catch(e){if(version===token)say(e instanceof SyntaxError?'工程文件格式不正确':e.message||'无法读取文件')}
  finally{if(url)URL.revokeObjectURL(url)}
}
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';importFile(f)}
window.addEventListener('paste',e=>{
  if(dialogOpen())return
  const file=e.clipboardData?.files[0]
  if(file){e.preventDefault();importFile(file)}
})
window.addEventListener('dragover',e=>{e.preventDefault();if(!dialogOpen())$('drop').hidden=false})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true})
window.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;importFile(e.dataTransfer?.files[0])})

function formConfig(){
  return {w:$('cols').valueAsNumber,h:$('rows').valueAsNumber,brand:$('brand').value,customSize:draftSize===0,
    limit:$('count').valueAsNumber,keepAlpha:$('alpha').checked}
}
let draftSize=0
const sizeButtons=document.querySelectorAll('[data-size]')
function selectSize(n) {
  draftSize=n
  for(const el of sizeButtons)el.setAttribute('aria-pressed',String(n===Number(el.dataset.size)))
}
function updateEstimate(){
  const {w,h,brand}=formConfig()
  const across=Math.ceil(w/29),down=Math.ceil(h/29)
  $('estimate').textContent=Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=116&&h<=116?
    '满格 '+fmt(w*h)+' 颗，需要 '+(across*down)+' 块板（'+across+' 列 × '+down+' 行）。':'宽高各支持 1–116 格。'
  $('brandNote').textContent=brand==='free'?'以照片原色生成 P 编号，仅在本图有效。':
    brand==='mard'?'社区参考色值，自动配色排除透明豆 H1。':'优肯 M 系列 RGB 表，自动配色排除透明豆 MH1。'
}
function configure(which) {
  const {w,h,brand,limit,keepAlpha}=state.plan.cfg
  $('cols').value=w;$('rows').value=h;$('brand').value=brand
  $('count').value=$('range').value=limit;$('alpha').checked=keepAlpha
  $('replaceWarning').hidden=!state.dirty
  selectSize(which==='preset0' ? 0 : sizeChoice(state.plan.cfg))
  updateEstimate()
  $('config').showModal()
  if(which==='brand')$('brand').focus()
  if(which==='limit')$('count').select()
  if(which==='preset0'){$('cols').focus();$('cols').select()}
}
for(const el of sizeButtons)el.onclick=()=>{
  const n=Number(el.dataset.size)
  selectSize(n)
  if(!n){$('cols').focus();$('cols').select();return}
  $('cols').value=$('rows').value=n;updateEstimate()
}
$('range').oninput=()=>$('count').value=$('range').value
$('count').oninput=()=>$('range').value=$('count').value
$('options').oninput=event=>{
  if(event.target===$('cols') || event.target===$('rows'))selectSize(0)
  updateEstimate()
}
$('options').onsubmit=e=>{
  e.preventDefault()
  const cfg=formConfig()
  $('config').close()
  applyOptions(cfg)
}
function applyOptions(cfg){
  try{checkConfig(cfg)}catch(e){say(e.message);return}
  if(!cfg.customSize)delete cfg.customSize
  if(['w','h','limit','brand','keepAlpha'].every(key=>state.plan.cfg[key]===cfg[key])){
    // A tab-only change keeps the image, edits, checked colors and undo stack.
    state.plan.cfg=cfg
    render()
    return
  }
  replaceAfterConsent(()=>replaceImage(source,cfg,state.name,state.demo))
}

// Colors are looked up by code, never by the order in the usage list.
function chooseInk(){
  const {brand}=state.plan.cfg
  $('inkTitle').textContent=titleOf(brand)+' · 选色'
  $('search').value=''
  $('customInk').hidden=brand!=='free'
  $('picker').value=state.plan.colors[state.active]||'#FFC935'
  showInks()
  $('chooser').showModal()
  $('catalog').scrollTop=0
}
function selectInk(code,color){
  try{
    const before=snapshot(state)
    const id=addInk(state.plan,code,color)
    if(!(id in before.plan.colors))commit(state,before)
    chooseBrush(state,id,layout.rows)
    $('chooser').close()
    render()
  }catch(e){$('chooser').close();say(e.message)}
}
function showInks(){
  const {brand}=state.plan.cfg
  const choices=brand==='free'?state.plan.colors:palettes[brand].colors
  const keys=brand==='free'?Object.keys(choices):brands[brand].codes
  const query=$('search').value.trim().toUpperCase()
  const area=$('catalog')
  area.replaceChildren()
  for(const code of keys){
    const color=choices[code]
    if(query&&!code.includes(query)&&!color.includes(query))continue
    const b=document.createElement('button')
    b.textContent=code;b.style.background=color;b.style.color=lightText(color)?'#fff':'#121722'
    b.title=code+' '+color
    b.setAttribute('aria-pressed',String(code===state.active))
    b.onclick=()=>selectInk(code,color)
    area.appendChild(b)
  }
  if(!area.childElementCount){
    const p=document.createElement('p')
    p.className='small';p.textContent='没有匹配色号。可尝试缩短关键词。'
    area.appendChild(p)
  }
}
$('search').oninput=showInks
$('pickCustom').onclick=()=>selectInk('', $('picker').value.toUpperCase())

let saveUrls=[]
function clearUrls() {
  for (const url of saveUrls)URL.revokeObjectURL(url)
  saveUrls=[]
  $('sheet').onerror=null
  $('sheet').removeAttribute('src')
  for(const key of ['png','csv','project'])$(key).removeAttribute('href')
}
$('savePanel').addEventListener('close',clearUrls)
function savePanel(){
  const p=state.plan,stats=tally(p)
  const prefix='豆格_'+p.cfg.w+'x'+p.cfg.h+'_'+p.cfg.brand
  clearUrls()
  const link=(id,blob,extension)=>{
    const url=URL.createObjectURL(blob);saveUrls.push(url)
    $(id).href=url;$(id).download=prefix+extension
    return url
  }
  const summary=titleOf(p.cfg.brand)+' · '+stats.used.length+' 色 · '+fmt(stats.total)+' 颗'
  link('csv',new Blob([csvText(p)],{type:'text/csv;charset=utf-8'}),'.csv')
  link('project',new Blob([planText(p)],{type:'application/json'}),'.douge')
  $('summary').textContent=summary
  const previewReady=ok=>{
    for(const el of ['preview','zoomPreview','png'])$(el).hidden=!ok
    $('previewStatus').hidden=ok
  }
  previewReady(false)
  $('previewStatus').textContent='正在绘制图纸…'
  $('savePanel').showModal()
  const job=++token
  function failed(){
    if(job!==token||!$('savePanel').open)return
    previewReady(false)
    $('previewStatus').textContent='当前设备无法生成大图。可以先保存工程和清单，再换台设备导出 PNG。'
  }
  const out=document.createElement('canvas')
  try{
    const size=paperSize(p)
    out.width=size.width;out.height=size.height
    const context=out.getContext('2d')
    if(!context)throw Error()
    exportPaper(context,p)
    out.toBlob(blob=>{
      out.width=out.height=1
      if(job!==token||!$('savePanel').open)return
      if(!blob){failed();return}
      $('sheet').onerror=failed
      $('sheet').src=link('png',blob,'.png')
      $('sheet').style.width='100%'
      $('zoomPreview').textContent='放大预览'
      previewReady(true)
      $('preview').scrollTop=0;$('preview').scrollLeft=0
    },'image/png')
  }catch{
    out.width=out.height=1
    failed()
  }
}
$('zoomPreview').onclick=()=>{
  const img=$('sheet'),large=img.style.width==='100%'
  img.style.width=large?Math.max(200,Math.ceil(state.plan.cfg.w*26/$('preview').clientWidth*100))+'%':'100%'
  $('zoomPreview').textContent=large?'还原预览':'放大预览'
}

// Pointer capture keeps drags inside the tool even if the contact leaves the board.
// When a second touch starts, roll back any provisional stroke before pinching.
let gesture=null
const contacts=new Map()
function coord(e) {
  const b=canvas.getBoundingClientRect()
  return {x:e.clientX-b.left,y:e.clientY-b.top}
}
const at=p=>cellAt(layout,p.x,p.y)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function pinchInfo() {
  const [a,b]=contacts.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(1,distance(a,b))}
}
function stopGesture(cancel) {
  if (gesture?.stroke) finishStroke(state,gesture.stroke,cancel)
  gesture=null;contacts.clear();state.pointer=null;schedule()
}
surface.addEventListener('pointerdown',e=>{
  if(e.button!==0 || contacts.size>=2)return
  const pt=coord(e)
  if (e.pointerType==='mouse')surface.focus({preventScroll:true})
  surface.setPointerCapture(e.pointerId)
  contacts.set(e.pointerId,pt)
  state.cursor=null
  if(contacts.size===2) {
    if(gesture?.stroke)finishStroke(state,gesture.stroke,true)
    gesture={kind:'pinch',pair:pinchInfo()}
    state.pointer=null
  } else {
    const pos=at(pt)
    gesture={kind:state.tool,start:pt,dx:state.dx,dy:state.dy,moved:false}
    if(state.tool==='pen'||state.tool==='erase') {
      gesture.stroke=beginStroke(state,pos)
      extendStroke(state,gesture.stroke,pos)
    }
    state.pointer=pos
  }
  schedule()
})
surface.addEventListener('pointermove',e=>{
  const pt=coord(e)
  if(!contacts.has(e.pointerId)){
    if(!gesture && e.pointerType==='mouse'){
      const pos=at(pt)
      if(!state.cursor && pos?.[0]===state.pointer?.[0] && pos?.[1]===state.pointer?.[1])return
      state.pointer=pos;state.cursor=null;schedule()
    }
    return
  }
  contacts.set(e.pointerId,pt)
  if(gesture.kind==='pinch'&&contacts.size===2) {
    const pair=pinchInfo(),prev=gesture.pair
    const g=zoomView(state,layout.grid,state.zoom*(pair.span/prev.span),prev.x,prev.y)
    state.dx+=pair.x-prev.x;state.dy+=pair.y-prev.y
    if (g.d<14)state.labels=false
    layout.grid=fitGrid(state,g.area)
    gesture.pair=pair
  }else if(gesture.kind!=='pinch'){
    if(distance(gesture.start,pt)>5)gesture.moved=true
    if(gesture.kind==='pan'&&gesture.moved){
      state.dx=gesture.dx+pt.x-gesture.start.x
      state.dy=gesture.dy+pt.y-gesture.start.y
      state.pointer=null
    }else{
      state.pointer=at(pt)
      if(gesture.stroke)extendStroke(state,gesture.stroke,state.pointer)
    }
  }
  schedule()
})
surface.addEventListener('pointerup',e=>{
  if(!contacts.has(e.pointerId)||!gesture)return
  const pos=at(coord(e))
  contacts.delete(e.pointerId)
  if(gesture.kind==='pinch'&&contacts.size)return
  if(gesture.stroke)extendStroke(state,gesture.stroke,pos)
  else if(gesture.kind==='pick'||(gesture.kind==='pan'&&!gesture.moved))pressCell(state,layout,pos)
  stopGesture(false)
})
for(const type of ['pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{
  if(contacts.has(e.pointerId))stopGesture(true)
})
surface.addEventListener('pointerleave',()=>{if(!gesture&&state.pointer){state.pointer=null;schedule()}})
surface.addEventListener('contextmenu',e=>e.preventDefault())
surface.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault()
  if(gesture)return
  const pt=coord(e)
  const g=zoomView(state,layout.grid,state.zoom*Math.exp(-e.deltaY*.012),pt.x,pt.y)
  if(g.d<14)state.labels=false
  state.pointer=null;schedule()
},{passive:false})

function moveCursor(key) {
  const g=layout.grid
  const start=cellAt(layout,g.area.x+g.area.width/2,g.area.y+g.area.height/2)||[0,0]
  const [col,row]=state.cursor||start
  const x=clamp(col+Number(key==='ArrowRight')-Number(key==='ArrowLeft'),0,g.w-1)
  const y=clamp(row+Number(key==='ArrowDown')-Number(key==='ArrowUp'),0,g.h-1)
  state.cursor=[x,y]
  const cx=g.x+(x+.5)*g.d, cy=g.y+(y+.5)*g.d, a=g.area, pad=Math.min(g.d/2,24)
  state.dx+=clamp(cx,a.x+pad,a.x+a.width-pad)-cx
  state.dy+=clamp(cy,a.y+pad,a.y+a.height-pad)-cy
  const code=state.plan.grid[y*g.w+x]||'空格'
  surface.setAttribute('aria-label','第 '+(x+1)+' 列，第 '+(y+1)+' 行，'+code)
}
surface.addEventListener('blur',()=>{state.cursor=null;schedule()})
window.addEventListener('keydown',e=>{
  if(dialogOpen()||e.altKey||e.isComposing)return
  if(gesture){if(e.key==='Escape')stopGesture(true);return}
  const key=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey
  if(mod){
    if(key==='z'||key==='y'){e.preventDefault();runCommand(key==='y'||e.shiftKey?'redo':'undo')}
    return
  }
  if(e.target===surface){
    if(e.key.startsWith('Arrow')){e.preventDefault();moveCursor(e.key);render();return}
    if([' ','Enter','Delete','Backspace'].includes(e.key)){
      e.preventDefault()
      if(!state.cursor)moveCursor('')
      const tool=state.tool
      if(['Delete','Backspace'].includes(e.key))state.tool='erase'
      pressCell(state,layout,state.cursor)
      if(state.tool==='erase')state.tool=tool
      render();return
    }
  }
  const action={v:'pan',b:'pen',e:'erase',i:'pick','+':'plus','=':'plus','-':'minus','0':'reset',escape:'clear'}[key]
  if(action){e.preventDefault();runCommand(action)}
})
window.addEventListener('blur',()=>{if(gesture)stopGesture(true)})
window.addEventListener('resize',schedule)
window.addEventListener('beforeunload',e=>{
  if(state.dirty && !dialogOpen()){e.preventDefault();e.returnValue=''}
})
if('ResizeObserver' in window)new window.ResizeObserver(schedule).observe(main)
render()
