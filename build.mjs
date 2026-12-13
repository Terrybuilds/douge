// Node.js 18+. No dependencies. Run this file after editing src/.
import { readFileSync,writeFileSync } from 'node:fs'
const read = file=>readFileSync(new URL(file,import.meta.url),'utf8')
const scripts=['engine','example','draw','actions','export','app']
const notices=read('THIRD_PARTY_NOTICES.md').split('```text')[1].split('```')[0].trim()
const parts=[
  '/*\n'+read('LICENSE').trim()+'\n\nColor tables from https://github.com/HansBug/pindou-color-data\n'+notices+'\n*/',
  'const palettes = '+JSON.stringify(JSON.parse(read('src/palettes.json'))),
  ...scripts.map(name=>'// src/'+name+'.js\n'+read('src/'+name+'.js'))
]
const script=parts.join('\n\n')
if (/<\/script/i.test(script))throw new Error('Unexpected closing tag')
const html=read('src/template.html').replace('/*__DOUGE__*/',()=>script)
const dest=new URL('index.html',import.meta.url)
if(process.argv.includes('--check')){
  if(read('index.html')!==html)throw new Error('Rebuild with node build.mjs')
}else writeFileSync(dest,html)
console.log('Douge 2.0.1 · '+Buffer.byteLength(html)+' bytes')
