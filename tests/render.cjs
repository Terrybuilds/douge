// Optional, for README contributors only. The application runs without npm packages.
const { createCanvas } = require('@napi-rs/canvas')
const fs=require('node:fs'),path=require('node:path')
const base=path.resolve(__dirname,'..')
const html=fs.readFileSync(path.join(base,'index.html'),'utf8')
const src=html.split('<script>')[1].split('// src/app.js')[0]
const {metrics,drawApp,createView,perform,paperSize,exportPaper,csvText,planText}=new Function(src+
  ';return {metrics,drawApp,createView,perform,paperSize,exportPaper,csvText,planText}')()
const save=(name,data)=>fs.writeFileSync(path.join(base,'docs',name),data)
function capture(name,w,h,actions=[]){
  const d=2,app=createView()
  const canvas=createCanvas(w*d,metrics(w,h).height*d)
  const context=canvas.getContext('2d')
  context.scale(d,d)
  let layout=drawApp(context,w,h,app)
  for(const action of actions){
    perform(app,layout,action)
    layout=drawApp(context,w,h,app)
  }
  save(name+'.png',canvas.toBuffer('image/png'))
  return app.plan
}
const plan=capture('desktop',1360,934)
capture('phone',390,844)
capture('detail',390,844,['labels','pen','color:A6'])
capture('progress',390,844,['done:C24','done:H6','color:F2'])
const size=paperSize(plan), paper=createCanvas(size.width,size.height)
exportPaper(paper.getContext('2d'),plan)
save('cat.png',paper.toBuffer('image/png'))
save('cat.csv',csvText(plan))
save('cat.douge',planText(plan))
console.log('Rendered README assets from the packaged app')
