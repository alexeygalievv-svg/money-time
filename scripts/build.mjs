import {readFileSync as read,writeFileSync as write,copyFileSync,mkdirSync,rmSync,readdirSync} from 'node:fs'
const assets={}
for (const name of readdirSync('web')) {
  if (name.endsWith('.css')) continue
  let bytes=read('web/'+name)
  if (name.endsWith('.html')) {
    const html=bytes.toString('utf8').replace(/<link rel="stylesheet" href="\/?([\w.-]+\.css)">/g, (_,file)=>{
      const css=read('web/'+file,'utf8')
      if (!css.trim()) throw Error('Empty stylesheet '+file)
      return '<style>'+css+'</style>'
    })
    if (!html.includes('<style>')||html.includes('rel="stylesheet"')) throw Error('Missing inline styles in '+name)
    bytes=Buffer.from(html)
  }
  assets['/'+name]=bytes.toString('base64')
}
const source=read('worker/index.js','utf8')
rmSync('dist',{recursive:true,force:true})
for (const dir of ['dist/server','dist/.openai']) mkdirSync(dir,{recursive:true})
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
write('dist/server/index.js','const files='+JSON.stringify(assets)+';\n'+source)
