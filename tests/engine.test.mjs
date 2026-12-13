import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const html = readFileSync(new URL('../index.html',import.meta.url),'utf8')
const js = html.split('<script>')[1].split('</script>')[0]
const bundle = js.split('// src/app.js')[0]
const api = new Function(bundle+';return {generate,kitten,brands,palettes,unpack,tally,checkConfig,createView,snapshot,commit,beginStroke,extendStroke,finishStroke,perform,pressCell,colorCells,addInk,planText,parsePlan,asImage,csvText,paperSize,drawApp,fitGrid,cellAt,zoomView,metrics}')()
const cfg={w:58,h:58,brand:'mard',limit:12,keepAlpha:true}
const make = opts=>api.generate(api.kitten(),{...cfg,...opts})
const fixture=(colors,w=colors.length)=>({width:w,height:colors.length/w,data:new Uint8ClampedArray(colors.flatMap(c=>c?[...api.unpack(c),255]:[255,0,0,0]))})
const area={x:30,y:50,width:350,height:350}
const setup=()=>{const s=api.createView();return {s,l:{grid:api.fitGrid(s,area),rows:4}}}

test('single-file script compiles and uses no remote scripts, fonts or calls',()=>{
  assert.doesNotThrow(()=>new Function(js))
  assert.doesNotMatch(js,/\bfetch\s*\(|XMLHttpRequest|sendBeacon\(|WebSocket\(/)
  assert.doesNotMatch(html,/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/)
  assert.ok(html.includes("connect-src 'none'"))
})
test('221 entries, 220 opaque candidates and valid colors in each brand',()=>{
  for(const [b,p] of Object.entries(api.palettes)){
    assert.equal(Object.keys(p.colors).length,221)
    assert.equal(api.brands[b].codes.length,220)
    assert.ok(!api.brands[b].codes.includes(p.clear))
    for(const id of api.brands[b].codes)assert.match(p.colors[id],/^#[0-9A-F]{6}$/)
  }
})
test('solid stock colors stay on their own code, white does not become clear',()=>{
  for(const brand of ['mard','artkal']){
    const colors=api.palettes[brand].colors
    for(const code of api.brands[brand].codes) {
      const p=api.generate(fixture([colors[code]]),{...cfg,brand,w:1,h:1})
      assert.equal(p.colors[p.grid[0]],colors[code])
    }
    const p=api.generate(fixture(['#FFFFFF','#000000']),{...cfg,w:2,h:1,brand})
    assert.deepEqual(p.grid,brand==='mard'?['H2','H7']:['MH2','MH7'])
  }
})
test('reference pattern count and 29/58 presets',()=>{
  const p=make()
  assert.equal(api.tally(p).total,3364)
  assert.equal(api.tally(p).used.length,12)
  assert.equal(api.tally(make({w:29,h:29})).total,841)
  assert.deepEqual(make(),p)
})
test('rectangles, extreme ratios, all palettes and color limits',()=>{
  for(const brand of ['free','mard','artkal']) for(const [w,h,limit] of [[1,1,2],[1,116,6],[116,1,4],[47,29,7],[26,49,20],[116,116,32]]){
    const p=make({w,h,brand,limit}), stats=api.tally(p)
    assert.equal(stats.total,w*h)
    assert.equal(p.grid.length,w*h)
    assert.ok(stats.used.length<=limit)
    for(const {id,color,qty} of stats.used){
      if(brand!=='free')assert.equal(color,api.palettes[brand].colors[id])
      assert.equal(qty,p.grid.filter(c=>c===id).length)
    }
  }
})
test('center crop does not stretch and transparent background is optional',()=>{
  const img=fixture(['#FF0000','#000000',null,'#0000FF'])
  let p=api.generate(img,{...cfg,w:2,h:1})
  assert.deepEqual(p.grid,['H7',''])
  assert.equal(api.tally(p).total,1)
  p=api.generate(img,{...cfg,w:2,h:1,keepAlpha:false})
  assert.deepEqual(p.grid,['H7','H2'])
  assert.equal(api.tally(api.generate(fixture([null]),cfg)).total,0)
})
test('invalid dimensions and color limits rejected',()=>{
  for(const bad of [{w:0},{h:117},{w:2.33},{w:NaN},{limit:1},{limit:33},{limit:2.2},{brand:'other'}])
    assert.throws(()=>api.checkConfig({...cfg,...bad}))
})
test('erase, usage updates, check, undo and redo',()=>{
  const {s,l}=setup(),code=s.plan.grid[0]
  api.perform(s,l,'done:'+code)
  assert.equal(s.plan.done.length,1)
  api.perform(s,l,'erase')
  api.pressCell(s,l,[0,0])
  assert.equal(s.plan.grid[0],'')
  assert.equal(s.plan.done.length,0)
  assert.equal(api.tally(s.plan).total,3363)
  api.perform(s,l,'undo')
  assert.deepEqual(s.plan.done,[code])
  assert.equal(api.tally(s.plan).total,3364)
  api.perform(s,l,'redo')
  assert.equal(api.tally(s.plan).total,3363)
})
test('filter, choose a stock color, draw connected line, undo in one step',()=>{
  const {s,l}=setup(), original=api.planText(s.plan)
  api.perform(s,l,'color:'+s.plan.grid[0])
  assert.equal(s.filter,s.plan.grid[0])
  api.perform(s,l,'color:'+s.plan.grid[0])
  assert.equal(s.filter,'')
  api.addInk(s.plan,'H7',api.palettes.mard.colors.H7)
  api.perform(s,l,'pen')
  api.perform(s,l,'color:H7')
  const stroke=api.beginStroke(s,[0,0])
  api.extendStroke(s,stroke,[57,57])
  api.finishStroke(s,stroke)
  assert.equal(s.undo.length,1)
  for(let i=0;i<58;i++)assert.equal(s.plan.grid[i*59],'H7')
  api.perform(s,l,'pick');api.pressCell(s,l,[2,2])
  assert.equal(s.tool,'pen');assert.equal(s.active,'H7')
  api.perform(s,l,'undo')
  assert.deepEqual(s.plan.grid,JSON.parse(original).grid)
})
test('pinch cancels provisional stroke and restores progress',()=>{
  const {s,l}=setup(),original=api.planText(s.plan)
  api.perform(s,l,'erase')
  const stroke=api.beginStroke(s,[0,0])
  api.extendStroke(s,stroke,[18,27])
  api.finishStroke(s,stroke,true)
  assert.equal(api.planText(s.plan),original)
  assert.equal(s.undo.length,0)
})
test('free color, branded injection guard and unused inks excluded from CSV',()=>{
  const p=make({brand:'free'})
  const id=api.addInk(p,'','#123456')
  assert.equal(api.addInk(p,'','#123456'),id)
  assert.ok(!api.csvText(p).includes('#123456'))
  api.colorCells(p,[2],id)
  assert.ok(api.csvText(p).includes('#123456,1,否'))
  assert.throws(()=>api.addInk(make(),'H7','#FF0000'))
  assert.throws(()=>api.addInk(make(),'H1','#FFFFFF'))
})
test('safe project round trip without source and restorable preview',()=>{
  const p=make();p.done.push(p.grid[0]);api.colorCells(p,[20*58+24],'')
  const copy=api.parsePlan(api.planText(p))
  assert.deepEqual(copy,p)
  assert.equal(api.asImage(copy).data[(20*58+24)*4+3],0)
  assert.ok(!api.planText(copy).includes('data:image'))
  const rows=api.csvText(copy).trim().split('\r\n').slice(1)
  assert.equal(rows.reduce((s,row)=>s+Number(row.split(',')[3]),0),api.tally(p).total)
})
test('reject broken projects, unknown codes and malformed ink strings',()=>{
  for (const change of [p=>p.cfg.w=117,p=>p.grid.pop(),p=>p.grid[2]='NO',p=>p.colors.H7='<script>',p=>p.done=['missing'],p=>p.colors.H1='#FFFFFF']){
    const p=make();change(p);assert.throws(()=>api.parsePlan(api.planText(p)))
  }
  assert.throws(()=>api.parsePlan('{"format":"other"}'))
  assert.throws(()=>api.parsePlan(' '.repeat(400001)))
})
test('maximum full sheet within 4096 px and 16 megapixels',()=>{
  const p=make({w:116,h:116,brand:'free',limit:32})
  for(let i=0;i<48;i++){
    const code='P'+(i+1)
    p.colors[code]='#000000';p.grid[i]=code
  }
  const {width,height,cell}=api.paperSize(p)
  assert.ok(width<=4096 && height<=4096 && width*height<16000000 && cell>=23)
})
test('board hit test and zoom anchoring',()=>{
  const {s,l}=setup(),g=l.grid
  assert.deepEqual(api.cellAt(l,31,51),[0,0])
  assert.equal(api.cellAt(l,381,401),null)
  const anchor=api.cellAt(l,118,147)
  l.grid=api.zoomView(s,g,4,118,147)
  assert.deepEqual(api.cellAt(l,118,147),anchor)
  api.perform(s,l,'reset')
  assert.equal(s.zoom,1)
  assert.equal(s.dx,0)
})
test('small phones through desktop: all controls stay within bounds, do not overlap and hit the right grid cells',()=>{
  const context=new Proxy({},{get:()=>()=>{}})
  for (const [w,h] of [[320,568],[360,800],[375,812],[390,844],[393,852],[412,915],[430,932],[768,1024],[844,390],[900,700],[1024,768],[1360,934],[1536,960],[1800,1080]]) {
    const s=api.createView()
    for(const tool of ['pan','pen','erase']){
      s.tool=tool
      const l=api.drawApp(context,w,h,s),b=l.buttons
      for(const a of b){
        assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=w+.01&&a.y+a.h<=l.height,w+' '+a.id)
        assert.ok(a.w>=40&&a.h>=44,w+' '+a.id+' hit area too small')
        for(const other of b)if(a!==other){
          const intersection=(axis,size)=>Math.min(a[axis]+a[size],other[axis]+other[size])-Math.max(a[axis],other[axis])
          assert.ok(intersection('x','w')<.01 || intersection('y','h')<.01,w+' '+a.id+' overlaps '+other.id)
        }
      }
      for(const x of [0,13,28,57]) for(const y of [0,22,33,57]){
        const g=l.grid
        assert.deepEqual(api.cellAt(l,g.x+(x+.5)*g.d,g.y+(y+.5)*g.d),[x,y])
      }
    }
  }
})


// Drive the packaged dialog handlers with the actual buttons from the HTML.
// The small element adapter exercises events and aria-pressed without a browser.
function sizeDialog(n=29){
  const fields={}
  const field=id=>fields[id]??={
    id,focus(){this.focused=true},select(){this.selected=true},
    showModal(){this.open=true},close(){this.open=false},
    get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
  }
  const buttons=Array.from(html.matchAll(/data-size="(\d+)"/g),m=>({
    dataset:{size:m[1]},setAttribute(k,v){this[k]=v}
  }))
  const document={querySelectorAll(selector){assert.equal(selector,'[data-size]');return buttons}}
  const state=api.createView(api.kitten(),{...cfg,w:n,h:n})
  const context=new Proxy({},{get:()=>()=>{}})
  const current=()=>api.drawApp(context,1360,934,state).buttons.filter(b=>b.id.startsWith('preset')&&b.selected).map(b=>b.id)
  const block=js.slice(js.indexOf('function formConfig()'),js.indexOf('function chooseInk()'))
  const open=new Function('state','$','document','render','replaceAfterConsent','replaceImage','source',
    bundle+'\n'+block+';return configure')(state,field,document,()=>{},fn=>fn(),
      (img,opts)=>Object.assign(state,api.createView(img,opts)),api.kitten())
  return {state,open,current,field,
    active:()=>buttons.filter(b=>b['aria-pressed']==='true').map(b=>Number(b.dataset.size)),
    click:k=>buttons.find(b=>Number(b.dataset.size)===k).onclick(),
    edit:(id,v)=>{field(id).value=v;field('options').oninput({target:field(id)})},
    submit:()=>field('options').onsubmit({preventDefault(){}})
  }
}

test('custom selects immediately from the dialog or desktop shortcut without changing dimensions',()=>{
  for(const n of [29,58]){
    const ui=sizeDialog(n)
    ui.open('settings');assert.deepEqual(ui.active(),[n])
    ui.click(0)
    assert.deepEqual(ui.active(),[0])
    assert.ok(ui.field('cols').focused && ui.field('cols').selected)
    assert.equal(ui.field('cols').value,n);assert.equal(ui.field('rows').value,n)
    ui.field('config').close()
    ui.open('preset0');assert.deepEqual(ui.active(),[0])
    ui.field('config').close()
    ui.open('settings');assert.deepEqual(ui.active(),[n])
    assert.deepEqual(ui.current(),['preset'+n])
  }
})

test('editing size explicitly selects custom and unrelated controls never reset it',()=>{
  const ui=sizeDialog()
  ui.open('settings')
  ui.edit('cols','');assert.deepEqual(ui.active(),[0])
  ui.edit('cols',29);ui.edit('brand','artkal');ui.edit('count',9)
  assert.deepEqual(ui.active(),[0])
  ui.click(58);assert.deepEqual(ui.active(),[58])
  assert.equal(ui.field('cols').value,58);assert.equal(ui.field('rows').value,58)
  ui.edit('rows',29);assert.deepEqual(ui.active(),[0])
  ui.edit('cols',46);ui.edit('rows',23)
  assert.match(ui.field('estimate').textContent,/1,058 颗，需要 2 块板/)
  ui.submit()
  assert.equal(api.tally(ui.state.plan).total,1058)
  assert.deepEqual(ui.current(),['preset0'])
  ui.open('settings');assert.deepEqual(ui.active(),[0])
  ui.click(29);ui.submit()
  assert.deepEqual(ui.current(),['preset29'])
})

test('applying just the selection keeps edits, progress, undo history and saved custom mode',()=>{
  const ui=sizeDialog(58),s=ui.state,layout={rows:4,grid:{}}
  api.perform(s,layout,'erase')
  api.pressCell(s,layout,[0,0])
  api.perform(s,layout,'done:H6')
  const grid=s.plan.grid
  ui.open('settings');ui.click(0);ui.submit()
  assert.equal(s.plan.grid,grid)
  assert.equal(api.tally(s.plan).total,3363)
  assert.deepEqual(s.plan.done,['H6']);assert.equal(s.undo.length,2)
  assert.deepEqual(ui.current(),['preset0'])
  ui.open('settings');assert.deepEqual(ui.active(),[0])
  s.plan=api.parsePlan(api.planText(s.plan));assert.deepEqual(ui.current(),['preset0'])
  api.perform(s,layout,'undo');assert.deepEqual(ui.current(),['preset0'])
  assert.equal(s.plan.done.length,0)
  api.perform(s,layout,'redo');assert.deepEqual(s.plan.done,['H6'])
  ui.click(58);ui.submit()
  assert.deepEqual(ui.current(),['preset58'])
  assert.equal(api.tally(s.plan).total,3363);assert.deepEqual(s.plan.done,['H6'])
})

test('board count rounds up by axis and honors partially filled panels',()=>{
  const ui=sizeDialog()
  ui.open('preset0')
  for(const [w,h,boards] of [[1,1,1],[29,29,1],[30,29,2],[30,30,4],[58,58,4],[59,87,9],[116,116,16]]){
    ui.edit('cols',w);ui.edit('rows',h)
    assert.ok(ui.field('estimate').textContent.includes('需要 '+boards+' 块板'))
  }
})

test('legacy cat project: prep list, single-color view, check off, save and resume',()=>{
  const {s,l}=setup()
  s.plan=api.parsePlan(readFileSync(new URL('../docs/cat.douge',import.meta.url),'utf8'))
  const expected=readFileSync(new URL('../docs/cat.csv',import.meta.url),'utf8')
  assert.equal(api.csvText(s.plan).replace(/\r/g,''),expected.replace(/\r/g,''))
  api.perform(s,l,'color:F2');assert.equal(s.filter,'F2')
  assert.equal(s.plan.grid.filter(id=>id==='F2').length,106)
  api.perform(s,l,'done:C24');api.perform(s,l,'done:H6')
  s.plan=api.parsePlan(api.planText(s.plan))
  const {total,complete,used}=api.tally(s.plan)
  assert.equal(total,3364);assert.equal(complete,1650)
  for(const item of used)if(!item.checked)api.perform(s,l,'done:'+item.id)
  assert.equal(api.tally(s.plan).complete,total)
  api.perform(s,l,'pen');api.perform(s,l,'color:A6');api.pressCell(s,l,[0,0])
  const after=api.tally(s.plan)
  assert.deepEqual(after.used.filter(item=>!item.checked).map(item=>item.id).sort(),['A6','C24'])
  assert.equal(after.total,3364)
  assert.equal(after.used.find(item=>item.id==='C24').qty,924)
  assert.equal(after.used.find(item=>item.id==='A6').qty,549)
})
