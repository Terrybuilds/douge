// Changes are recorded per stroke, rather than per pointer sample.
function snapshot(s) {
  return {plan:clonePlan(s.plan),active:s.active,dirty:s.dirty}
}
function commit(s,before) {
  s.undo.push(before)
  if(s.undo.length>48)s.undo.shift()
  s.redo=[]
  s.dirty=true
}
function backOrForward(s,dir) {
  if (!s[dir].length) return
  const other=dir==='undo'?'redo':'undo'
  s[other].push(snapshot(s))
  const cfg=s.plan.cfg
  Object.assign(s,s[dir].pop())
  // Changing size tabs without resampling does not belong to the drawing history.
  s.plan.cfg=cfg
  s.filter=''; s.pointer=null; s.page=0
  if(s.tool==='pen' && !s.active)s.tool='pan'
}
function chooseBrush(s,code,rows) {
  if (!s.plan.colors[code])return
  s.tool='pen';s.active=code;s.filter=''
  s.page=Math.max(0,Math.floor(Object.keys(s.plan.colors).indexOf(code)/(rows*2)))
}
function highlight(s,code) {
  s.tool='pan'
  s.filter=s.filter===code?'':code
}
function setLabels(s,grid,on) {
  s.labels=on
  if (on && grid.d<22) zoomView(s,grid,Math.max(s.zoom,22.1/grid.unit))
}
// Reusable actions have no DOM dependency; tests exercise the actual editor state machine.
function perform(s,layout,command) {
  const [id,key]=command.split(':'), g=layout.grid
  if(['pan','pen','erase','pick'].includes(id)){
    if (id==='pen') {
      if (!s.active) return 'pickInk'
      chooseBrush(s,s.filter||s.active,layout.rows)
    } else { s.tool=id; s.filter='' }
    return
  }
  switch(id) {
    case 'undo': case 'redo': backOrForward(s,id);break
    case 'plus': case 'minus':
      zoomView(s,g,s.zoom*(id==='plus'?1.6:1/1.6))
      if (s.zoom*g.unit<14)s.labels=false
      break
    case 'reset': zoomView(s,g,1);s.labels=false;break
    case 'labels': setLabels(s,g,!s.labels);break
    case 'prev':s.page=Math.max(0,s.page-1);break
    case 'next':s.page++;break
    case 'color':
      if(s.tool==='pen'||s.tool==='erase'||s.tool==='pick')chooseBrush(s,key,layout.rows)
      else highlight(s,key)
      break
    case 'unfilter':case 'clear':s.filter='';break
    case 'done': {
      const p=s.plan
      if(!p.grid.includes(key))return
      commit(s,snapshot(s))
      if(p.done.includes(key))p.done=p.done.filter(code=>code!==key)
      else p.done.push(key)
      if(s.filter===key)s.filter=''
      break
    }
    default:return id
  }
}

function beginStroke(s, pos) {
  return {before:snapshot(s), last:pos, changed:false}
}
function extendStroke(s,stroke,pos) {
  if (!pos) {stroke.last=null;return}
  const [x,y]=stroke.last||pos
  const indexes=lineCells(x,y,pos[0],pos[1],s.plan.cfg.w)
  if (colorCells(s.plan,indexes,s.tool==='erase'?'':s.active)) stroke.changed=true
  stroke.last=pos
}
function finishStroke(s,stroke,cancel=false) {
  if (!stroke?.changed)return
  if(cancel)Object.assign(s,stroke.before)
  else commit(s,stroke.before)
}
function pressCell(s,layout,pos) {
  if(!pos)return
  const code=s.plan.grid[pos[0]+pos[1]*s.plan.cfg.w]
  if(s.tool==='pan')highlight(s,code)
  else if(s.tool==='pick')chooseBrush(s,code,layout.rows)
  else {
    const stroke=beginStroke(s,pos)
    extendStroke(s,stroke,pos)
    finishStroke(s,stroke)
  }
}
