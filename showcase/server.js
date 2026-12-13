import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const files=new Map([['/','web/index.html'],['/app.js','web/app.js'],['/style.css','web/style.css'],
  ['/architecture.js','web/architecture.js'],
  ['/src/anchor.js','src/anchor.js'],
  ['/src/budget.js','src/budget.js'],
  ['/survival.js','web/survival.js'],
  ['/channels.json','web/channels.json'],['/shadow.js','web/shadow.js'],['/src/residual.js','src/residual.js'],
  ['/src/simulation.js','src/simulation.js'],['/src/assurance.js','src/assurance.js']])
createServer(async(req,res)=>{
  const path=files.get(req.url)
  if(!path) return res.writeHead(404).end()
  const type=path.endsWith('json')?'application/json':path.endsWith('js')?'text/javascript':path.endsWith('css')?'text/css':'text/html'
  try{res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(await readFile(new URL(path,import.meta.url)))}
  catch{res.destroy()}
}).listen(8080,'127.0.0.1',()=>console.log('http://127.0.0.1:8080'))
