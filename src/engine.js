// All arrays in a plan are in row-major order. An empty string is an empty peg.
const MAX_SIDE = 116, MAX_AUTO = 32, MAX_INKS = 48
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
const hex = rgb => '#' + rgb.map(n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase()
const unpack = color => color.slice(1, 7).match(/../g).map(pair => parseInt(pair, 16))
const titleOf = id => id === 'free' ? '照片原色' : palettes[id].label

// Oklab, D65. Distance in this space keeps neutral greys apart from muted colors.
function lab(rgb) {
  const [r, g, b] = rgb.map(v => v < 10.314 ? v / 3294.6 : ((v + 14.025) / 269.025) ** 2.4)
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b)
  const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b)
  const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b)
  return [.2104542553*l + .793617785*m - .0040720468*s,
          1.9779984951*l - 2.428592205*m + .4505937099*s,
          .0259040371*l + .7827717662*m - .808675766*s]
}
const dist = (a,b) => (a[0]-b[0])**2 + 1.25*((a[1]-b[1])**2 + (a[2]-b[2])**2)
function closestIndex(point, options) {
  let best = Infinity, index = 0
  for (let i=0; i<options.length; i++) {
    const d = dist(point, options[i])
    if (d < best) { best = d; index = i }
  }
  return index
}
const brands = Object.fromEntries(Object.entries(palettes).map(([key, p]) => {
  const codes = Object.keys(p.colors).filter(c => c !== p.clear)
  return [key, {codes, labs: codes.map(c => lab(unpack(p.colors[c])))}]
}))
// A custom size can have the exact same dimensions as either preset.
// Projects written before 2.0.1 have no explicit selection.
function sizeChoice({w,h,customSize}) {
  return !customSize && w===h && (w===29 || w===58) ? w : 0
}
function checkConfig(cfg) {
  if (!cfg || !['free','mard','artkal'].includes(cfg.brand) || typeof cfg.keepAlpha !== 'boolean')
    throw Error('请选择有效的色卡和透明区域设置')
  for (const n of [cfg.w, cfg.h]) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_SIDE) throw Error('宽和高都要填 1 到 116 之间的整数')
  }
  if (!Number.isInteger(cfg.limit) || cfg.limit < 2 || cfg.limit > MAX_AUTO)
    throw Error('颜色上限要填 2 到 32 之间的整数')
}

// Center-crop without stretching. Use premultiplied color for transparent edges.
function sampleImage(image, cfg) {
  const {width, height, data} = image, {w, h, keepAlpha} = cfg
  const stride = Math.min(width / w, height / h)
  const x0 = (width - w*stride)/2, y0 = (height - h*stride)/2
  const steps = clamp(Math.ceil(stride),1,Math.min(30,Math.max(10,Math.floor(1700/Math.max(w,h)))))
  const result = []
  for (let row=0; row<h; row++) for (let col=0; col<w; col++) {
    let r=0, g=0, b=0, total=0, darkest=256, darkIndex=0
    for (let j=0; j<steps; j++) {
      const y = Math.min(height-1, Math.floor(y0 + stride*(row+(j+.5)/steps)))
      for (let i=0; i<steps; i++) {
        const x = Math.min(width-1, Math.floor(x0 + stride*(col+(i+.5)/steps)))
        const p = (y*width+x)*4, alpha = data[p+3] / 255
        const white = keepAlpha ? 0 : 255 * (1 - alpha)
        const luma = .28*data[p]+.58*data[p+1]+.14*data[p+2]
        if (alpha>.92 && luma<darkest) {darkest=luma; darkIndex=p}
        total += keepAlpha ? alpha : 1
        r += data[p]*alpha + white
        g += data[p+1]*alpha + white
        b += data[p+2]*alpha + white
      }
    }
    if (total < steps*steps*.5) {result.push(null);continue}
    // Recover narrow dark edges such as eyeglass frames lost in an average.
    const contrast=(.28*r+.58*g+.14*b)/total-darkest
    const weight=steps>=3 && Math.min(w,h)>29 && darkest<85 ?
      clamp((contrast-62)/125,0,.48) : 0
    result.push([r,g,b].map((v,k)=>v/total*(1-weight)+weight*data[darkIndex+k]))
  }
  return result
}

// Deterministic farthest-first seeding, Lloyd refinement, quantize centroids to stock,
// then reassign every cell. Several source tones may share a single stock code.
function generate(image, cfg) {
  checkConfig(cfg)
  const pixels = sampleImage(image, cfg), points = pixels.map(rgb => rgb && lab(rgb))
  const first = points.find(Boolean), centers = first ? [first] : []
  const mins = new Float64Array(points.length).fill(Infinity)
  while (centers.length && centers.length < cfg.limit) {
    let max = .00008, which = -1
    for (let i=0; i<points.length; i++) if (points[i]) {
      mins[i] = Math.min(mins[i], dist(points[i], centers[centers.length-1]))
      if (mins[i]>max) {max=mins[i]; which=i}
    }
    if (which < 0) break
    centers.push(points[which])
  }
  let means = []
  for (let step=0; step<14 && centers.length; step++) {
    const sums = centers.map(()=>[0,0,0,0])
    for (let i=0; i<points.length; i++) if (points[i]) {
      const s = sums[closestIndex(points[i], centers)], p = pixels[i]
      s[0]+=p[0]; s[1]+=p[1]; s[2]+=p[2]; s[3]++
    }
    let drift = 0
    means = sums.map(([r,g,b,n],i) => {
      if (!n) return means[i] || pixels.find(Boolean)
      const rgb = [r/n, g/n, b/n], next = lab(rgb)
      drift += dist(centers[i],next)
      centers[i] = next
      return rgb
    })
    if (drift < 1e-9) break
  }
  const colors = {}, brand = brands[cfg.brand]
  for (const avg of means) {
    if (brand) {
      const id = brand.codes[closestIndex(lab(avg), brand.labs)]
      colors[id] = palettes[cfg.brand].colors[id]
    } else if (!Object.values(colors).includes(hex(avg))) {
      colors['P'+(Object.keys(colors).length+1)] = hex(avg)
    }
  }
  const ids = Object.keys(colors), actual = Object.values(colors).map(c=>lab(unpack(c)))
  const grid = points.map(p=>p ? ids[closestIndex(p,actual)] : '')
  const used = new Set(grid)
  for (const key of ids) if (!used.has(key)) delete colors[key]
  return {cfg:{...cfg}, grid, colors, done:[]}
}

function tally(plan) {
  const counts = new Map()
  let total=0, complete=0
  for (const id of plan.grid) if (id) {
    counts.set(id,(counts.get(id)||0)+1)
    total++
  }
  const items = Object.keys(plan.colors).map(id=>{
    const qty = counts.get(id)||0, checked = plan.done.includes(id) && qty>0
    if (checked) complete+=qty
    return {id, color:plan.colors[id], qty, checked}
  })
  return {total, complete, items, used:items.filter(item=>item.qty>0)}
}
function orderByCount(plan) {
  const sorted = tally(plan).items.sort((a,b)=>b.qty-a.qty)
  plan.colors = Object.fromEntries(sorted.map(item=>[item.id,item.color]))
  return plan
}
function lineCells(x1,y1,x2,y2,width) {
  const dx=x2-x1, dy=y2-y1, steps=Math.max(Math.abs(dx),Math.abs(dy))
  const out=[]
  for (let n=0;n<=steps;n++) {
    const t = steps ? n/steps : 0
    out.push(Math.round(y1+dy*t)*width+Math.round(x1+dx*t))
  }
  return out
}
function colorCells(plan, indexes, code) {
  if (code && !Object.hasOwn(plan.colors,code)) return false
  const changed = new Set()
  for (const i of indexes) {
    if (i<0 || i>=plan.grid.length || plan.grid[i]===code) continue
    changed.add(plan.grid[i]); changed.add(code); plan.grid[i]=code
  }
  if (changed.size) plan.done = plan.done.filter(id=>!changed.has(id))
  return !!changed.size
}
function addInk(plan, code, color) {
  const {brand}=plan.cfg
  if (brand !== 'free' && (!brands[brand].codes.includes(code) || palettes[brand].colors[code]!==color))
    throw Error('色号不在这张色卡中')
  if (brand === 'free' && !/^#[0-9A-F]{6}$/i.test(color)) throw Error('颜色格式不正确')
  const duplicate = Object.keys(plan.colors).find(k=>brand==='free' ? plan.colors[k]===color : k===code)
  if (duplicate) return duplicate
  if (tally(plan).used.length>=MAX_INKS) throw Error('已用满 48 色，请先擦掉一种颜色')
  if (Object.keys(plan.colors).length>=MAX_INKS) {
    const unused = tally(plan).items.find(i=>!i.qty)
    delete plan.colors[unused.id]
  }
  if (brand==='free') {
    let n=1
    while (plan.colors['P'+n]) n++
    code='P'+n
  }
  plan.colors[code]=color
  return code
}

function clonePlan(p) {
  return {cfg:{...p.cfg}, colors:{...p.colors}, grid:p.grid.slice(), done:p.done.slice()}
}
function planText(p) {
  return JSON.stringify({format:'douge/1', ...clonePlan(p)})
}
// No photos, scripts, URLs or HTML in a project. Trust only known codes and colors.
function parsePlan(text) {
  if (text.length>400000) throw Error('工程文件过大')
  const obj=JSON.parse(text)
  if (obj?.format!=='douge/1') throw Error('请打开豆格导出的工程文件')
  checkConfig(obj.cfg)
  const {w,h,limit,brand,keepAlpha}=obj.cfg
  const bad = () => {throw Error('工程数据不完整，请换一个文件')}
  if (!obj.colors || Array.isArray(obj.colors) || typeof obj.colors!=='object' || Object.keys(obj.colors).length>MAX_INKS) bad()
  const colors={}
  for (const [id,color] of Object.entries(obj.colors)) {
    if (typeof color!=='string' || !/^#[0-9A-F]{6}$/.test(color)) bad()
    if (brand==='free' ? !/^P([1-9]|[1-3]\d|4[0-8])$/.test(id) :
      !brands[brand].codes.includes(id) || palettes[brand].colors[id]!==color) bad()
    colors[id]=color
  }
  if (!Array.isArray(obj.grid) || obj.grid.length!==w*h ||
      !obj.grid.every(id=>typeof id==='string' && (!id || Object.hasOwn(colors,id)))) bad()
  const used = new Set(obj.grid.filter(Boolean))
  if (!Array.isArray(obj.done) || !obj.done.every(id=>used.has(id)) || new Set(obj.done).size!==obj.done.length) bad()
  const cfg={w,h,limit,brand,keepAlpha}
  if(obj.cfg.customSize===true) cfg.customSize=true
  return {cfg, colors, grid:obj.grid, done:obj.done}
}

