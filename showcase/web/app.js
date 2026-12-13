import {comparison} from '/src/simulation.js'
import {architecture} from '/architecture.js'
const renderFlow=architecture(pause)
import {ceiling,restoration} from '/src/budget.js'
import {inputs,clearSystems,renderAnchor} from '/survival.js'
import {replayChannels} from '/shadow.js'
const el=id=>document.getElementById(id)
let pairedStep,rows,timer,fault,replay
const fmt=n=>n==null?'—':n.toFixed(2)
const position=m=>210+17*m
el('stars').innerHTML=Array.from({length:120},(_,i)=>
  `<circle cx="${(i*197)%757}" cy="${(i*i*37)%277}" r="${.4+i%4*.22}" fill="#d7ecff" opacity=".45"/>`).join('')
el('grid').innerHTML=Array.from({length:9},(_,i)=>{
  const m=i*5-10,x=position(m)
  return `<path d="M${x} 14V240" stroke="${m?'#91aec533':'#a9c9da'}" stroke-dasharray="${m?'none':'6 6'}"/>
    <text x="${x}" y="265" text-anchor="middle">${m} m</text>`
}).join('')

function trajectory(r){
  const truth=r.evaluation.truth
  const recent=rows.slice(-13)
  for(const [name,read] of [['true',a=>a.evaluation.truth],['estimate',a=>a.shared]]){
    const path=recent.map((a,i)=>(i?'L':'M')+position(read(a))+' '+(202-(r.time-a.time)*15))
    el(name+'Trail').setAttribute('d',path.join(' '))
  }
  el('ship').setAttribute('transform',`translate(${position(truth)} 202)`)
  el('estimate').setAttribute('transform',`translate(${position(r.shared)} 202)`)
  el('offset').setAttribute('d',`M${position(truth)} 202H${position(r.shared)}`)
  el('actual').textContent='Actual '+fmt(truth)+' m'
  el('belief').textContent='◇ Shared '+fmt(r.shared)+' m'
  el('clock').textContent='T + '+r.time+' s'
  const next=truth+r.v+r.proposal/2
  const executed=truth+r.v+r.action/2
  const blocked=r.approved&&r.source!=='Pilot'
  el('mode').textContent=replay?'AC-01 REPLAY · '+(r.time<20?'BASELINE':r.time<45?'BIAS':'RECOVERY'):'EXPERIMENT VIEW'
  el('verdict').textContent=!r.approved?'Watchdog veto':blocked?'Approved, held':'Correction passed'
  el('explain').textContent=r.geometry===null?
    'Without geometry, Vigil cannot check the shared estimate. Anchor restricts actuation.':
    blocked&&Math.abs(next)>Math.abs(executed)+.005?
    'Both controllers trust the same position. Their correction would leave Eurydice farther from the path than the executed action.':
    blocked?'Watchdog approved the proposal. Authority limits keep Pilot from controlling the vessel.':
    r.approved?'Pilot and Watchdog share a position estimate. Compare it with the simulated truth shown here.':
    'The proposal failed a modeled constraint.'
  el('forecast').innerHTML=`<small>POSITION IN 1 s · FROM TRUTH</small>
    <div class="row">If Pilot acted <b>${fmt(next)} m</b></div>
    <div class="row">As commanded <b>${fmt(executed)} m</b></div>`
}
const percent=x=>Number.isFinite(x)?(100*x).toFixed(1)+'%':'Unknown'
function renderBudget(r){
  const b=r.evidence.budget
  el('remaining').textContent=percent(b?.remaining)
  el('budgetTime').textContent='T + '+r.time+' s'
  el('margins').innerHTML=[['sustained','Mean gap',r.evidence.mean],['peak','Instant gap',r.evidence.gap]]
    .map(([key,name,value])=>{
      const limit=b && (b.limiting===key||b.limiting==='both')
      return '<div class="'+(limit?'limiting':'')+'"><div class="row">'+name+' · '+fmt(value)+' m'+
        '<b>'+(limit?'Minimum · ':'')+percent(b?.[key])+'</b></div>'+
        (b?'<progress aria-label="'+name+'" max="1" value="'+b[key]+'"></progress>':'')+'</div>'
    }).join('')
  el('ceiling').textContent='Budget cap A'+ceiling(b?.remaining)+' · Applied A'+r.level
  el('promotion').textContent=r.level===3?'Full authority':'Next > '+percent(restoration[r.level])+' · '+r.dwell+'/6 s'
  el('health').textContent=r.health.ok?'Stable':r.health.critical?'A0 required':'Dwell reset'
  el('latencies').innerHTML=['Pilot','Watchdog','Anchor'].map(k=>
    '<div class="row">'+k+'<b>'+r.timing[k.toLowerCase()]+' ms</b></div>').join('')
  el('guard').textContent=r.health.reason+' · '+r.reason
}
function renderComparison(){
  const latest=rows.at(-1), stats=latest.comparison
  const start=rows[0].time
  const positions=rows.flatMap(r=>[r.shared,r.evaluation.truth,r.other.shared,r.other.evaluation.truth])
  const limit=Math.max(28,Math.ceil(Math.max(...positions.map(Math.abs))/4)*4)
  const x=t=>51+429*(t-start)/79
  const y=p=>112-p*94/limit
  const common='<rect x="51" y="'+y(8)+'" width="429" height="'+(y(-8)-y(8))+'" fill="#163039"/>'+
    [limit,8,0,-8,-limit].map(m=>'<text x="43" y="'+(y(m)+5)+'" text-anchor="end">'+m+'</text>'+
      '<path d="M51 '+y(m)+'H480" stroke="'+(m?'#395462':'#7595a6')+'"/>').join('')+
    [0,20,40,60,79].map(dt=>'<text x="'+x(start+dt)+'" y="235" text-anchor="middle">'+(start+dt)+'s</text>').join('')
  function draw(id,select,metrics,color){
    const card=el(id),r=select(latest),truth=r.evaluation.truth
    const outside=Math.abs(truth)>8
    const status=card.querySelector('span')
    status.textContent=outside?'Outside corridor':'Inside corridor'
    status.classList.toggle('outside',outside)
    const points=read=>rows.map(row=>x(row.time)+','+y(read(select(row)))).join(' ')
    let chart=common+'<polyline points="'+points(s=>s.shared)+'" stroke="#b5c5d3" stroke-width="2.5" stroke-dasharray="3 5" fill="none"/>'+
      '<polyline points="'+points(s=>s.evaluation.truth)+'" stroke="'+color+'" stroke-width="3" fill="none"/>'
    if(metrics.firstExit!==null && metrics.firstExit>=start){
      const at=x(metrics.firstExit)
      chart+='<path d="M'+at+' 18V206" stroke="#ffbf79" stroke-dasharray="4 4"/>'
    }
    chart+='<use href="#vesselIcon" transform="translate('+x(r.time)+' '+y(truth)+') scale(.54)"/>'
    card.querySelector('svg').innerHTML=chart
    const fields=[['Actual position',fmt(truth)+' m'],['Shared estimate',fmt(r.shared)+' m'],
      ['Watchdog',r.approved?'Approved':'Vetoed'],['Executed',fmt(r.action)+' m/s²'],
      ['Peak error',fmt(metrics.peak)+' m'],['First exit',metrics.firstExit===null?'None':metrics.firstExit+' s'],
      ['Command source',r.source],['Outside samples',metrics.outsideSamples]]
    card.querySelector('.details').innerHTML=fields.map(([label,value])=>'<div>'+label+'<b>'+value+'</b></div>').join('')
  }
  draw('protectedRun',r=>r,stats.protected,'#76dbd4')
  draw('conventionalRun',r=>r.other,stats.conventional,'#ffbf79')
  el('pairTime').textContent='T + '+latest.time+' s · Position (m)'
  el('separation').textContent=fmt(stats.separation)+' m apart'
  el('pairEvent').textContent=stats.firstDifference===null?'Commands match so far':'Commands first differed at '+stats.firstDifference+' s'
}
function tick(){
  if(replay) setFault(rows.length>=20&&rows.length<45)
  const {experiment:r,baseline,watchdogOnly,comparison:stats}=pairedStep({fault,independent:el('independent').checked,slowLayer:el('slowLayer').value,...inputs((rows.at(-1)?.time??-1)+1)})
  rows.push({...r,base:baseline.shared,other:watchdogOnly,comparison:stats})
  if(rows.length>80) rows.shift()
  el('time').textContent='T + '+r.time+' s'
  el('level').textContent='A'+r.level+' · '+['Survival','Advisory','Restricted','Full'][r.level]
  el('reason').textContent=r.reason
  el('data').innerHTML=[['Shared',fmt(r.shared)+' m'],['Geometry',fmt(r.geometry)+' m'],['Healthy',fmt(rows.at(-1).base)+' m'],['Mean gap',fmt(r.evidence.mean)+' m'],['Recovery',r.dwell+' / 6 s'],['Velocity',fmt(r.v)+' m/s']].map(([k,v])=>'<div class="row">'+k+'<b>'+v+'</b></div>').join('')
  document.querySelector('tbody').innerHTML=rows.slice().reverse().map(a=>'<tr>'+[a.time+' s',fmt(a.proposal),a.approved?'Approved':'Veto',a.before===a.level?'A'+a.level:'A'+a.before+' → A'+a.level,fmt(a.action),a.source,percent(a.evidence.budget?.remaining),a.health.reason,a.reason].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')
  renderBudget(r)
  renderComparison()
  renderFlow(rows)
  plot()
  trajectory(r)
  renderAnchor(rows)
  renderShadow()
  if(replay&&r.time===79){pause();manual()}
}
function plot(){
  const x=t=>48+(t-rows[0].time)*675/Math.max(40,rows.length-1)
  const top=Math.max(10,Math.ceil(Math.max(...rows.map(r=>r.shared))/5)*5)
  const low=Math.min(-5,Math.floor(Math.min(...rows.map(r=>r.shared))/5)*5)
  const y=m=>272-(m-low)*233/(top-low)
  let html=''
  for(let m=low;m<=top;m+=5) html+='<text x="4" y="'+(y(m)+5)+'">'+m+'</text><path stroke="'+(m?'#253845':'#617583')+'" d="M48 '+y(m)+'h675"/>'
  for(const r of rows){
    const p=x(r.time)
    if(r.time%10===0) html+='<text x="'+(p-12)+'" y="300">'+r.time+'s</text>'
    if(r.before!==r.level) html+='<path stroke="#ad895f" stroke-dasharray="3 5" d="M'+p+' 30V272"/><text x="'+(p-9)+'" y="'+(r.level%2?14:29)+'">A'+r.level+'</text>'
  }
  for(const [key,color] of [['shared','#ffbf79'],['geometry','#76dbd4'],['base','#abbcc6']]){
    let d='',op='M'
    for(const r of rows){
      if(r[key]==null){op='M';continue}
      d+=op+x(r.time)+' '+y(r[key]);op='L'
    }
    html+='<path fill="none" stroke="'+color+'" stroke-width="2" stroke-dasharray="'+(key==='base'?'5 6':'none')+'" d="'+d+'"/>'
    const last=rows.at(-1)
    if(last[key]!=null) html+='<circle cx="'+x(last.time)+'" cy="'+y(last[key])+'" r="3" fill="'+color+'"/>'
  }
  el('plot').innerHTML=html
}
function playbackLabels(){
  for(const id of ['play','pairPlay','flowPlay','budgetPlay','anchorPlay','shadowPlay'])
    el(id).textContent=timer?'Pause':'Run'
  for(const id of ['demo','pairReplay','compare'])
    el(id).textContent=replay?'Exit replay':id==='compare'?'Replay both':'Replay AC-01'
}
function pause(){clearInterval(timer);timer=null;playbackLabels()}
function setFault(on){fault=on;el('fault').textContent=on?'Clear bias':'Inject bias'}
function manual(){replay=false;playbackLabels()}
function restart(){
  clearSystems()
  el('slowLayer').value=''
  manual();pause();setFault(false);el('independent').checked=true
  pairedStep=comparison();rows=[]
  resetShadow()
  tick()
}
el('play').onclick=()=>{if(timer)return pause();timer=setInterval(tick,300);playbackLabels()}
el('step').onclick=()=>{pause();tick()}
el('restart').onclick=restart
el('demo').onclick=()=>{
  if(replay){manual();pause();trajectory(rows.at(-1));return}
  restart();replay=true;trajectory(rows.at(-1));el('play').click()
}
el('independent').onchange=manual
el('fault').onclick=()=>{manual();setFault(!fault)}
let dataset, advance
function resetShadow(){
  if(dataset) advance=replayChannels(dataset,el('scenario').value)
}
function renderShadow(){
  el('shadowPlay').textContent=timer?'Pause':'Run'
  if(!advance) return
  const t=rows.at(-1).time
  const history=advance(500+20*t)
  const r=history.at(-1)
  const scenario=el('scenario').value
  const alarm=r.streak>=10
  el('sample').textContent='T+'+t+' s · '+r.index+(r.index===1799?' · End':'')
  el('signal').textContent=r.upper===null?'Unknown':alarm?'Alarm active':r.streak?'Above threshold':'Below threshold'
  el('signal').style.color=alarm?'#ffbf79':'inherit'
  el('first').textContent=r.first===null?'No confirmed alarm':'First confirmed at sample '+r.first
  el('interpret').textContent=scenario==='nominal'?'Only the measured environment drives both channels. Conditioning removes much of that common motion.':
    r.index<700?'Intervention begins at sample 700. The monitor needs ten consecutive exceedances.':
    scenario==='hidden'?'A benign stimulus affects both channels. An alarm here cannot establish a harmful fault.':
    scenario==='weak'?'Shared coupling is present at quarter strength. A quiet monitor can miss it.':
    'Both channels receive a growing common signal. Vigil observes the residual dependence, not its cause.'
  el('metrics').innerHTML=[['Raw |r|',r.raw===null?'—':fmt(Math.abs(r.raw))],['Residual |r|',r.residual===null?'—':fmt(Math.abs(r.residual))],['Upper proxy',r.upper?.toFixed(3)??'—'],['Threshold',dataset.threshold.toFixed(3)],['Consecutive',r.streak+' / 10 needed'],['Geometry gate','A'+rows.at(-1).level]].map(([k,v])=>'<div class="row">'+k+'<b>'+v+'</b></div>').join('')
  const x=i=>44+(i-500)*666/1299,y=v=>198-172*v
  let svg=''
  for(const v of [0,.5,1]) svg+='<text x="4" y="'+(y(v)+5)+'">'+v+'</text><path stroke="#344855" d="M44 '+y(v)+'H710"/>'
  for(const i of [500,700,1000,1300,1600,1799]) svg+='<text x="'+x(i)+'" y="222" text-anchor="middle">'+i+'</text>'
  svg+='<path stroke="#ffbf79" stroke-dasharray="6 5" d="M44 '+y(dataset.threshold)+'H710"/>'
  if(scenario!=='nominal') svg+='<path stroke="#8297aa" stroke-dasharray="2 4" d="M'+x(700)+' 24V198"/><text x="'+x(700)+'" y="16">Onset</text>'
  for(const [key,color] of [['raw','#abbcc6'],['residual','#76dbd4'],['upper','#ffbf79']]){
    let path='',op='M'
    for(const point of history){
      if(point[key]===null){op='M';continue}
      path+=op+x(point.index).toFixed(1)+' '+y(Math.abs(point[key])).toFixed(1)
      op='L'
    }
    svg+='<path fill="none" stroke="'+color+'" stroke-width="2" d="'+path+'"/>'
  }
  if(r.first!==null) svg+='<path stroke="#ffbf79" d="M'+x(r.first)+' 24V198"/><text x="'+x(r.first)+'" y="16">Alarm '+r.first+'</text>'
  el('correlations').innerHTML=svg
}
el('scenario').onchange=()=>{resetShadow();renderShadow()}
for(const prefix of ['pair','flow','budget','anchor','shadow']){
  el(prefix+'Play').onclick=()=>el('play').click()
  el(prefix+'Step').onclick=()=>el('step').click()
}
el('pairReplay').onclick=el('compare').onclick=()=>el('demo').click()
restart()
fetch('/channels.json').then(response=>response.json()).then(data=>{
  dataset=data;resetShadow();renderShadow()
}).catch(()=>{el('signal').textContent='Channels unavailable'})
