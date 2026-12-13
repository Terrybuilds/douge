// The same renderer produces the live interface, its hit regions and the README previews.
// All coordinates are CSS pixels. The DOM adapter supplies native focus and keyboard controls.
const ink='#20252F', sub='#646A74', pale='#F3F4F5', line='#E5E6E8', sun='#FFCF39', paper='#FFFFFF'
const family='Arial, "Alibaba PuHuiTi 3.0", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const paths={
  import:'3 8 3 5 5 3 13 3|21 11 21 19 19 21 5 21 3 19 3 8|3 17 9 11 15 17 18 14 21 17|18 2 18 8|15 5 21 5',
  save:'4 15 4 19 5 20 19 20 20 19 20 15|12 3 12 15|7 10 12 15 17 10',
  undo:'9 5 4 10 9 15|4 10 14 10 17 11 19 13 20 16 20 19',
  redo:'15 5 20 10 15 15|20 10 10 10 7 11 5 13 4 16 4 19',
  pan:'12 2 12 22|2 12 22 12|9 5 12 2 15 5|9 19 12 22 15 19|5 9 2 12 5 15|19 9 22 12 19 15',
  pen:'3 21 4 16 16 4 18 3 21 6 20 8 8 20 3 21|13 7 17 11',
  pick:'14 5 19 10|17 7 21 3|15 6 18 3 20 3 21 4 21 6 18 9|13 8 4 17 4 19 3 21 5 20 7 20 16 11',
  erase:'9 20 4 15 4 13 14 3 16 3 22 9 22 11 13 20 9 20|8 9 16 17|12 20 21 20',
  check:'5 12 10 17 19 7', prev:'15 6 9 12 15 18', next:'9 6 15 12 9 18',
  down:'6 9 12 15 18 9', plus:'5 12 19 12|12 5 12 19', minus:'5 12 19 12',
  sliders:'3 6 9 6|13 6 21 6|3 17 13 17|17 17 21 17|9 3 13 3 13 9 9 9 9 3|13 14 17 14 17 20 13 20 13 14',
  lock:'5 10 19 10 19 21 5 21 5 10|8 10 8 7 9 4 12 3 15 4 16 7 16 10|12 14 12 17',
  grid:'3 3 21 3 21 21 3 21 3 3|3 12 21 12|12 3 12 21',
  reset:'4 9 4 4 9 4|15 4 20 4 20 9|20 15 20 20 15 20|9 20 4 20 4 15'
}
function brush(c) {
  function rect(x,y,w,h,r,fill,border,lw=1) {
    c.beginPath()
    if (r) c.roundRect(x,y,w,h,r)
    else c.rect(x,y,w,h)
    if(fill){c.fillStyle=fill;c.fill()}
    if(border){c.lineWidth=lw;c.strokeStyle=border;c.stroke()}
  }
  function dot(x,y,r,fill) { c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill() }
  function rule(x,y,u,v,color=line,lw=1) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=lw;c.stroke()
  }
  function txt(str,x,y,size=14,bold=500,color=ink,align='left',max=3000) {
    c.font=(Math.round(bold/100)*100)+' '+size+'px '+family
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle'
    c.fillText(String(str),x,y,max)
  }
  function icon(name,x,y,size=18,color=ink,weight=2) {
    const z=size/24
    c.save();c.translate(x-size/2,y-size/2);c.scale(z,z)
    c.beginPath();c.lineCap='round';c.lineJoin='round'
    for (const part of paths[name].split('|')) {
      const a=part.split(' ').map(Number)
      c.moveTo(a[0],a[1])
      for(let i=2;i<a.length;i+=2) c.lineTo(a[i],a[i+1])
    }
    c.lineWidth=weight;c.strokeStyle=color;c.stroke();c.restore()
  }
  function logo(x,y,k) {
    c.save();c.translate(x,y);c.rotate(-.14)
    ;['#FF5D37','#365BF3',sun,ink].forEach((b,i)=>{
      const xx=(i%2-.5)*k, yy=((i>>1)-.5)*k
      dot(xx,yy,.474*k,b);dot(xx,yy,.155*k,paper)
    })
    c.restore()
  }
  return {dot,rect,rule,txt,icon,logo}
}

function createView(image=kitten(), cfg={w:58,h:58,limit:12,brand:'mard',keepAlpha:true}) {
  const plan = orderByCount(generate(image,cfg))
  return {plan, tool:'pan', active:Object.keys(plan.colors)[0] || '', filter:'', page:0,
    name:'晴天小橘', demo:true, labels:false, zoom:1, dx:0, dy:0, undo:[], redo:[], dirty:false,
    hover:'', pointer:null, cursor:null}
}
function metrics(width, height) {
  const small=width<900, narrow=width<370, gutter=small ? (narrow?8:12) : 26
  const frame=Math.min(width-2*gutter,small ? 620 : 1240), left=(width-frame)/2
  const top=small ? 128 : 100, rail=width<1130 ? 326 : 364
  const ww=small ? frame : frame-rail-20
  const wh=small ? ww+105 : clamp(height-150,658,902)
  const px=small?left:left+ww+20, pw=small?frame:rail
  const py=small?top+wh+12:top+232, ph=small?0:wh-232
  let rows=small?4:Math.floor((ph-152)/54)
  rows=clamp(rows,small?4:5,6)
  const panel=small?106+rows*60+54:ph
  return {small,narrow,frame,left,top,ww,wh,px,pw,py,ph:panel,rows,height:py+panel+(small?54:50)}
}
function fitGrid(view, area) {
  const {w,h}=view.plan.cfg, {x,y,width,height}=area
  const unit=Math.min(width/w,height/h), d=unit*view.zoom
  const mx=Math.max(0,(d*w-width)/2), my=Math.max(0,(d*h-height)/2)
  view.dx=clamp(view.dx,-mx,mx);view.dy=clamp(view.dy,-my,my)
  return {x:x+(width-d*w)/2+view.dx,y:y+(height-d*h)/2+view.dy,d,unit,w,h,area}
}
function cellAt(layout,x,y) {
  const g=layout.grid, a=g.area
  if(x<a.x || y<a.y || x>=a.x+a.width || y>=a.y+a.height) return null
  const col=Math.floor((x-g.x)/g.d),row=Math.floor((y-g.y)/g.d)
  return col<0 || col>=g.w || row<0 || row>=g.h ? null : [col,row]
}
function zoomView(view, grid, factor, x, y) {
  const z=clamp(factor,1,24), ratio=z/view.zoom, a=grid.area
  const vx=(x ?? (a.x+a.width/2))-a.x-a.width/2
  const vy=(y ?? (a.y+a.height/2))-a.y-a.height/2
  view.dx=vx+(view.dx-vx)*ratio; view.dy=vy+(view.dy-vy)*ratio
  view.zoom=z
  return fitGrid(view,a)
}
function lightText(color) {
  const [r,g,b]=unpack(color)
  return .299*r+.587*g+.114*b<145
}

function drawBoard(c, s, g, small) {
  const {plan,filter,labels}=s, {x,y,d,w,h,area:a}=g, {dot,rect,rule,txt}=brush(c)
  const visible={x:Math.max(x,a.x),y:Math.max(y,a.y),w:Math.min(w*d,a.width),h:Math.min(h*d,a.height)}
  const v=visible
  c.save()
  c.shadowColor='#29261C16';c.shadowBlur=13;c.shadowOffsetY=4
  rect(v.x-5,v.y-5,v.w+10,v.h+10,6,paper)
  c.restore()
  const lowX=Math.max(0,Math.floor((v.x-x)/d)), highX=Math.min(w,Math.ceil((v.x+v.w-x)/d))
  const lowY=Math.max(0,Math.floor((v.y-y)/d)), highY=Math.min(h,Math.ceil((v.y+v.h-y)/d))
  c.save()
  rect(v.x,v.y,v.w,v.h,0,'#DFE1E3');c.clip()
  const textColor=Object.fromEntries(Object.entries(plan.colors).map(([id,color])=>[id,lightText(color)?paper:'#141414']))
  const dim=filter && lightText(plan.colors[filter]) ? "#E1E3E5" : "#343846"
  const labelSize=clamp(d*.42,7.5,20)
  for(let j=lowY;j<highY;j++) for(let i=lowX;i<highX;i++){
    const id=plan.grid[j*w+i], col=plan.colors[id], X=x+i*d, Y=y+j*d, m=X+d/2, n=Y+d/2
    const muted=filter && id!==filter
    c.fillStyle=muted?dim:!id?((i+j)%2?'#FBFBFC':'#E8E9EC'):col
    c.fillRect(X,Y,d+.4,d+.4)
    if (!id || muted) continue
    if (labels && d>=14) {
      txt(id,m,n+.25,labelSize,700,textColor[id],'center',d*.94)
    } else if (d>4) {
      // Recessed bead holes stay legible without covering the image.
      const rad=d*.135
      dot(m,n+rad*.35,rad*1.06,'#FFFFFF48')
      dot(m,n,rad,'#20202F45')
      if (d>13) {
        c.strokeStyle='#FFFFFF40';c.lineWidth=d*.045;c.beginPath()
        c.arc(m,n,d*.435,Math.PI*1.08,Math.PI*1.53);c.stroke()
      }
    }
  }
  function ticks(i,vertical){
    const split=i>0 && i%29===0, major=i%5===0
    const width=split?1.35:major?.76:.48
    const color=split?'#18213380':major?'#15233239':'#15192B23'
    if(vertical) rule(x+i*d,v.y,x+i*d,v.y+v.h,color,width)
    else rule(v.x,y+i*d,v.x+v.w,y+i*d,color,width)
  }
  for(let i=lowX;i<=highX;i++) ticks(i,true)
  for(let i=lowY;i<=highY;i++) ticks(i,false)
  const pointer=s.cursor||s.pointer
  if(pointer){
    const xx=x+pointer[0]*d,yy=y+pointer[1]*d
    rect(xx,yy,d,d,0,null,paper,3)
    rect(xx,yy,d,d,0,null,ink,1.3)
  }
  c.restore()
  rect(v.x,v.y,v.w,v.h,0,null,'#26293729')
  const increment=d<4.7?10:5
  function axis(from,to,pos,mx,vertical) {
    for(let i=from;i<to;i++){
      if(i!==0 && i!==mx-1 && ((i+1)%increment!==0 || i>mx-1-17/d || i<17/d))continue
      if(i===mx-1 && mx>1 && (mx-1)*d<17)continue
      const u=pos+(i+.5)*d
      if(u<(vertical?v.y:v.x)||u>(vertical?v.y+v.h:v.x+v.w))continue
      txt(i+1,vertical?v.x-(small?14:18):u,vertical?u:v.y-(small?13:16),small?9:10.5,500,'#737884','center')
    }
  }
  axis(lowX,highX,x,w,false);axis(lowY,highY,y,h,true)
}

// Controls are laid out here once. This keeps accessible HTML button targets aligned at every size.
function drawApp(c,width,screenHeight,s) {
  const {small,narrow,frame,left,top,ww,wh,px,pw,py,ph,rows,height} = metrics(width,screenHeight)
  const {plan,tool}=s,{cfg}=plan
  const {txt,dot,rect,rule,icon,logo}=brush(c)
  const buttons=[], stats=tally(plan), right=left+frame
  const add=(id,label,x,y,w,h,disabled=false,selected=null)=>{
    buttons.push({id,label,x,y,w,h,disabled,selected})
  }
  const card=(x,y,w,h)=>{
    rect(x,y+2,w,h,16,'#1C1D2710')
    rect(x,y,w,h,16,paper,'#20252F18')
  }
  const pill=(x,y,w,h,label,bg,fg,sz=13)=>{
    rect(x,y,w,h,h/2,bg)
    txt(label,x+w/2,y+h/2+.25,sz,650,fg,'center',w-8)
  }
  rect(0,0,width,height,0,'#F5F5F1')
  const head=small?64:76, cy=head/2
  rect(0,0,width,head,0,paper)
  rule(0,head,width,head,'#E3E4DE')
  logo(left+(small?17:20),cy,small?14:17)
  txt('豆格',left+(small?39:48),cy+1,small?21:25,850,ink)
  if(!small){
    txt('DOUGE',left+108,cy+2,14,800,ink)
    rule(left+180,cy-10,left+180,cy+10,'#DEDFE3')
    txt('拼豆图纸',left+199,cy+1,14,550,sub)
  }
  const btnW=small?(narrow?70:82):124
  function headButton(id,label,x,style,glyph) {
    rect(x,cy-(small?19:21),btnW,small?38:42,11,style,style===paper?'#D6D9DE':null,1.2)
    icon(glyph,x+(small?18:23),cy,small?16:19,ink)
    txt(label,x+(small?btnW/2+10:74),cy+.6,small?13:15,700,ink,'center')
    add(id,label,x,cy-22,btnW,44)
  }
  headButton('save',small?'导出':'导出图纸',right-btnW,sun,'save')
  const imp=right-2*btnW-(small?7:12)
  headButton('import',small?'导入':'导入照片',imp,paper,'import')
  const helpX=imp-(small?24:103)
  dot(helpX,cy,9,sub);dot(helpX,cy,7.6,paper);txt('?',helpX,cy+.6,13,750,sub,'center')
  if(!small)txt('使用说明',helpX+17,cy+.5,14,550,sub)
  add('help','使用说明与示例',helpX-21,cy-22,small?42:106,44)

  if(small){
    const yy=96
    rect(left,yy-22,frame,44,12,paper,'#E0E1DB')
    icon('grid',left+19,yy,16)
    txt(cfg.w+' × '+cfg.h,left+34,yy+1,13,700,ink,'left',61)
    rule(left+100,yy-8,left+100,yy+8)
    txt(titleOf(cfg.brand),left+112,yy+.5,13,600,ink,'left',Math.min(89,frame-178))
    if(frame>=341)txt('最多 '+cfg.limit+' 色',left+205,yy+.5,12,500,sub)
    icon('sliders',right-48,yy,16)
    txt('设置',right-11,yy+.5,13,650,ink,'right')
    add('settings','图纸设置',left,yy-22,frame,44)
  }else{
    card(px,top,pw,214)
    txt('图纸设置',px+20,top+31,18,750)
    icon('sliders',right-74,top+31,16,sub)
    txt('调整',right-20,top+32,14,600,sub,'right')
    add('settings','调整图纸设置',right-99,top+7,90,45)
    const opt=(pw-40)/3
    const selectedSize=sizeChoice(cfg), custom=selectedSize===0
    rect(px+18,top+58,pw-36,65,11,'#F4F4F1')
    ;[[29,'一块板'],[58,'四块板'],[0,'自定义']].forEach(([n,t],i)=>{
      const on=n===selectedSize
      const x=px+20+i*opt
      if(on)rect(x+1,top+61,opt-2,59,9,sun)
      txt(t,x+opt/2,top+80,14,700,on?ink:'#535863','center')
      txt(n?n+' × '+n:custom?cfg.w+' × '+cfg.h:'设置宽高',x+opt/2,top+102,12,550,on?ink:sub,'center')
      add('preset'+n,t,x,top+59,opt,63,false,on)
    })
    const aw=(pw-47)*.59
    ;[['brand','品牌色卡',titleOf(cfg.brand),px+18,aw],['limit','配色上限',cfg.limit+' 色',px+29+aw,pw-47-aw]].forEach(([id,title,value,x,bw])=>{
      txt(title,x+2,top+143,12.5,500,sub)
      rect(x,top+156,bw,41,9,paper,'#DADDE2')
      txt(value,x+13,top+177,14,650,ink,'left',bw-36)
      icon('down',x+bw-18,top+176,15,sub)
      add(id,title+' '+value,x,top+154,bw,45)
    })
  }
  card(left,top,ww,wh)
  const bar=small?54:62, bottom=small?48:54, bottomY=top+wh-bottom
  const bY=top+bar/2
  const labels=['移动','画笔','擦除','取色'], toolIds=['pan','pen','erase','pick']
  const tw=small ? Math.min(74,(ww-98)/4) : Math.min(92,(ww-130)/4)
  const pad=small?6:14
  toolIds.forEach((id,i)=>{
    const x=left+pad+tw*i,on=tool===id
    if(on)rect(x,bY-18,tw-2,36,9,ink)
    const fg=on?paper:sub
    icon(id,x+(tw<60?tw/2-1:tw/2-19),bY,small?17:18,fg)
    if(tw>=60)txt(labels[i],x+tw/2+10,bY+1,small?13:14,650,fg,'center')
    if(id==='pen' && on && s.active)dot(x+tw-6,bY-13,4.5,plan.colors[s.active])
    add(id,labels[i],x,bY-22,tw,44,false,on)
  })
  const end=left+ww-(small?3:12)
  ;['undo','redo'].forEach((id,i)=>{
    const enabled=s[id].length>0,x=end-44*(2-i)
    icon(id,x+22,bY,20,enabled?ink:'#B1B6BF')
    add(id,i?'重做':'撤销',x,bY-22,44,44,!enabled)
  })
  const bodyH=wh-bar-bottom
  rect(left+.5,top+bar,ww-1,bodyH,0,'#EFF0EC')
  for (let y=top+bar+8;y<bottomY-3;y+=16) for(let x=left+9;x<left+ww-3;x+=16)
    dot(x,y,.85,'#242C421F')
  rule(left,top+bar,left+ww,top+bar)
  rule(left,bottomY,left+ww,bottomY)
  const margin=small?23:39
  const area={x:left+margin+(small?5:4),y:top+bar+margin+(small?5:4),width:ww-2*margin,height:bodyH-2*margin}
  const grid=fitGrid(s,area)
  drawBoard(c,s,grid,small)
  const by=bottomY+bottom/2
  const suffix=small?'':'格'
  const meta=s.cursor||s.pointer
  const zoomX=left+ww-(small?7:13)
  const labelX=zoomX-(small?188:210)
  const a=left+(small?12:20)
  const infoW=labelX-a-(small?44:56)
  if(tool==='pen') {
    dot(a+7,by,7,plan.colors[s.active]||'#DDDDDD')
    txt(s.active ? s.active+(infoW>80?'  换色':'') : '选颜色',a+20,by+.5,13,700,ink,'left',Math.max(infoW-20,28))
    add('swap','更换画笔颜色',a,by-22,infoW,44)
  }else if(meta){
    txt((meta[0]+1)+', '+(meta[1]+1)+'  '+(plan.grid[meta[1]*cfg.w+meta[0]]||'空格'),a,by+1,13,600,ink,'left',infoW)
  }else if(s.filter){
    txt('只看 '+s.filter+'  ×',a,by+1,13,650,ink,'left',infoW)
    add('unfilter','取消高亮',a,by-22,infoW,44)
  }else{
    const name=s.name.length>15?s.name.slice(0,13)+'…':s.name
    if(s.demo && infoW>93) {
      pill(a,by-11,39,22,'示例','#FFF2C2','#725100',11)
      txt(name,a+47,by+.5,13,600,ink,'left',infoW-47)
    } else txt(name,a,by+.5,13,600,ink,'left',infoW)
    if(!small && infoW>260)txt(cfg.w+' × '+cfg.h+' '+suffix,a+Math.min(155,infoW-86),by+.5,13,500,sub)
  }
  txt('色号',labelX-7,by+.5,13,550,sub,'right')
  rect(labelX,by-10,33,20,10,s.labels?ink:'#D5D8DE')
  dot(labelX+(s.labels?23:10),by,7,paper)
  add('labels','显示色号',labelX-40,by-22,80,44,false,s.labels)
  const spacing=small?0:6
  for (const [id,k,xx,active] of [['minus','缩小',zoomX-122-spacing*2,s.zoom>1],['plus','放大',zoomX-22,s.zoom<24]]) {
    icon(id,xx,by,18,active?ink:'#A1A6AD')
    add(id,k,xx-22,by-22,44,44,!active)
  }
  txt(Math.round(s.zoom*100)+'%',zoomX-72-spacing,by+1,13,650,ink,'center',51)
  add('reset','还原比例',zoomX-100-spacing*2,by-22,56+spacing*2,44)
  drawInventory()
  function drawInventory(){
    card(px,py,pw,ph)
    const inset=small?13:18, x=px+inset, bound=px+pw-inset
    txt(tool==='pen'?'画笔颜色':'用豆清单',x,py+30,small?16:18,750)
    txt(stats.used.length+' 色',x+(small?79:88),py+31,13,550,sub)
    icon('plus',bound-43,py+30,15)
    txt('选色',bound,py+31,14,650,ink,'right')
    add('pickInk','从色卡选颜色',bound-68,py+8,76,44)
    txt('已拼 '+fmt(stats.complete)+' / '+fmt(stats.total)+' 颗',x,py+61,13,550,sub)
    const pct=stats.total?stats.complete/stats.total:0, pwidth=pw-inset*2
    txt((pct===1?100:Math.floor(pct*100))+'%',bound,py+61,13,650,ink,'right')
    rect(x,py+75,pwidth,6,3,'#EDEEEA')
    if(pct)rect(x,py+75,Math.max(pwidth*pct,5),6,3,sun)
    const step=(ph-96-52)/rows, bw=(pwidth-8)/2
    const per=rows*2,pages=Math.max(1,Math.ceil(stats.items.length/per))
    s.page=clamp(s.page,0,pages-1)
    if(!stats.items.length) {
      txt('图纸是空的',px+pw/2,py+ph/2-8,17,700,ink,'center')
      txt('点「选色」开始画第一颗豆子',px+pw/2,py+ph/2+22,13,500,sub,'center')
    }
    stats.items.slice(s.page*per,s.page*per+per).forEach((item,i)=>{
      const {id,color,qty,checked}=item
      const bx=x+(i%2)*(bw+8), by=py+94+(Math.floor(i/2)+.5)*step
      const current=tool==='pen'?s.active===id:s.filter===id
      const bh=Math.min(step-6,57)
      rect(bx,by-bh/2,bw,bh,10,current?'#FFF7DB':checked?'#F1F2EF':'#F8F8F6',current?'#C68F00':null,1.5)
      const r=small?13:14, bx0=bx+(bw<137?20:24), leftText=bx0+r+9
      dot(bx0,by,r+1,'#14192222');dot(bx0,by,r,color);dot(bx0,by,r*.34,'#00000016');dot(bx0,by,r*.25,paper)
      txt(id,leftText,by-8,14,700,ink,'left',bw-(leftText-bx)-35)
      txt(fmt(qty)+' 颗',leftText,by+10,11.8,500,sub,'left',bw-(leftText-bx)-35)
      const cb=bx+bw-21
      rect(cb-9,by-9,18,18,5,checked?ink:paper,checked?ink:'#B4B9C0',1.3)
      if(checked)icon('check',cb,by,15,paper,2.7)
      const th=Math.min(step,60)
      add('color:'+id,(tool==='pen'?'选用 ':'高亮 ')+id+'，'+qty+' 颗',bx,by-th/2,bw-43,th,false,current)
      add('done:'+id,'标记 '+id+' 已拼',bx+bw-43,by-th/2,44,th,!qty,checked)
    })
    const bottom=py+ph-26
    if(pages>1){
      icon('prev',bound-104,bottom,17,s.page?ink:'#B4B6BB')
      icon('next',bound-6,bottom,17,s.page+1<pages?ink:'#B4B6BB')
      txt((s.page+1)+' / '+pages,bound-55,bottom+1,13,600,sub,'center')
      add('prev','上一页',bound-126,bottom-22,44,44,s.page===0)
      add('next','下一页',bound-28,bottom-22,44,44,s.page===pages-1)
    }
    const hint=s.filter?'取消高亮 ×': tool==='pen'?'点色块换画笔':tool==='pick'?'点图纸取色':'点色块高亮，勾选已拼'
    txt(hint,x,bottom+1,12.5,550,s.filter?ink:sub,'left',pwidth-(pages>1?130:0))
    if(s.filter)add('clear','显示所有颜色',x,bottom-22,pwidth-(pages>1?130:0),44)
  }
  const yy=py+ph+24
  icon('lock',left+8,yy,15,sub)
  txt('照片仅在本机处理',left+21,yy+.5,12.5,500,sub)
  const msg=cfg.brand==='free'?'P 编号仅用于本图':'色差请以实物色卡为准'
  txt(msg,right,yy+.5,12.5,500,sub,'right')
  return {height,buttons,grid,rows}
}
