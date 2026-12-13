// Scale the paper to fit older mobile canvas limits, even for a 116×116 board.
function paperSize(plan) {
  const {w,h}=plan.cfg
  const rows=Math.ceil(tally(plan).used.length/4)
  const cell=Math.floor(Math.min(66, 3380/w, (3590-rows*74)/h))
  return {cell,width:Math.max(1980,220+cell*w),height:452+cell*h+rows*74}
}
function exportPaper(c,plan) {
  const {w,h,brand}=plan.cfg,{width:W,height:H,cell:d}=paperSize(plan)
  const {dot,rect,txt,rule,logo}=brush(c)
  const {total,used}=tally(plan), x=Math.floor((W-d*w)/2),y=219,bottom=y+d*h
  const colors=Object.fromEntries(used.map(item=>[item.id,lightText(item.color)?paper:'#14171E']))
  rect(0,0,W,H,0,paper)
  logo(105,83,33);txt('豆格',157,85,52,800)
  txt('拼豆图纸',303,87,35,600,sub)
  const summary=[titleOf(brand), w+' × '+h+' 格',used.length+' 色',fmt(total)+' 颗'].join('    /    ')
  txt(summary,W-70,86,37,650,ink,'right',W-560)
  rule(70,151,W-70,151,ink,4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const id=plan.grid[j*w+i], X=x+i*d, Y=y+j*d
    if(!id) {dot(X+d/2,Y+d/2,Math.max(1,d/18),'#D4D5D9');continue}
    c.fillStyle=plan.colors[id];c.fillRect(X,Y,d,d)
    txt(id,X+d/2,Y+d/2+1,Math.max(10,Math.min(28,d*(id.length>3?.37:.425))),700,colors[id],'center',d-2)
  }
  function axis(i,n,X,Y,vertical) {
    const edge=!i||i===n,board=!edge&&i%29===0
    const stroke=edge?3.5:board?3.3:i%5===0?1.7:1
    const fc=edge||board?ink:i%5===0?'#1F283C80':'#20253540'
    if(vertical)rule(X,y,X,bottom,fc,stroke)
    else rule(x,Y,x+w*d,Y,fc,stroke)
    if (i===n || i && i!==n-1 && ((i+1)%5 || n-1-i<2))return
    for(const side of [-1,1]) {
      const tx=vertical?X+d/2:side===-1?x-45:x+w*d+45
      const ty=vertical?side===-1?y-30:bottom+32:Y+d/2
      txt(i+1,tx,ty,Math.min(25,d*.5),600,ink,'center')
    }
  }
  for(let i=0;i<=w;i++)axis(i,w,x+i*d,y,true)
  for(let j=0;j<=h;j++)axis(j,h,x,y+j*d,false)
  const ty=bottom+106
  rule(70,ty-42,W-70,ty-42,line,2)
  txt('用豆清单',74,ty+2,37,750)
  txt(brand==='free'?'P 编号仅用于本图，请按实物色卡选色':'屏幕颜色仅供参考，请以实物色卡为准',W-74,ty+3,26,500,sub,'right')
  const gap=(W-142)/4
  used.forEach(({id,color,qty},i)=>{
    const X=72+i%4*gap, Y=ty+78+Math.floor(i/4)*74
    rect(X,Y-23,46,46,9,color,'#20253527')
    txt(id,X+63,Y,31,750,ink,'left',gap*.18)
    txt(color,X+gap*.36,Y+1,24,500,sub,'left',gap*.28)
    txt(fmt(qty)+' 颗',X+gap-32,Y,28,700,ink,'right',gap*.27)
  })
  txt('每格 1 颗，灰点留空。粗线每隔 29 格分板，细线每隔 5 格加深。',73,H-51,23,500,sub)
  txt('DOUGE    /    2.0',W-73,H-51,23,700,sub,'right')
}

function csvText(plan) {
  const lines=[['色卡','色号','HEX','数量（颗）','已拼']]
  tally(plan).used.forEach(item=>lines.push([titleOf(plan.cfg.brand),item.id,item.color,item.qty,item.checked?'是':'否']))
  return '\uFEFF'+lines.map(row=>row.join(',')).join('\r\n')+'\r\n'
}

// A restored plan contains the pattern itself as a new, low-resolution editable source.
function asImage(plan) {
  const {w,h}=plan.cfg, data=new Uint8ClampedArray(w*h*4)
  const pixels=Object.fromEntries(Object.entries(plan.colors).map(([id,col])=>[id,[...unpack(col),255]]))
  plan.grid.forEach((id,n)=>{if(id)data.set(pixels[id],4*n)})
  return {width:w,height:h,data}
}
