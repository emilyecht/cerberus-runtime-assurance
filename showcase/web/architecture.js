const fmt=n=>Number.isFinite(n)?n.toFixed(2):'Unknown'
const acceleration=n=>fmt(n)+' m/s²'

// Read-only projection of a single decision record. No estimator or gate reruns.
export function describeDecision(r){
  const a=r.anchor, b=r.evidence.budget
  const provider={'Pilot':'pilot','Watchdog braking':'watchdog','Anchor braking':'anchor'}[r.source]
  const blocked=provider!=='pilot'
  const outcome=provider==='pilot'?'Pilot passed':provider==='anchor'?'Anchor selected':
    provider==='watchdog'?'Watchdog selected':'Command held'
  const nodes={
    shared:['Shared estimate',fmt(r.shared)+' m',
      'Pilot and Watchdog both use this position and a velocity of '+fmt(r.v)+' m/s. An error here can affect both decisions. Vigil also receives this estimate.'],
    geometry:['Geometry',r.geometry===null?'Offline':fmt(r.geometry)+' m',
      r.geometry===null?'The independent observation is unavailable. Vigil reports unknown evidence.':
      'Independent geometry differs from the shared estimate by '+fmt(r.evidence.gap)+' m. Only Vigil receives this second position reading.'],
    pilot:['Pilot',acceleration(r.proposal),
      'Pilot proposes a correction toward zero using the shared estimate. The proposal must pass Watchdog and the authority gate.'],
    watchdog:['Watchdog',r.approved?'Approved':'Vetoed',
      'Using the same estimate, Watchdog predicts '+fmt(r.shared+r.v+r.proposal/2)+' m after one second. It checks acceleration, speed and position limits. Approval alone cannot execute a correction.'],
    vigil:['Vigil',b?(100*b.remaining).toFixed(1)+'% proxy':'Unknown',
      r.evidence.reason+'. '+(b?'Mean gap '+fmt(r.evidence.mean)+' m. '+(r.trip?'The geometry veto blocks Pilot.':'No instantaneous veto.'):'Missing evidence forces A0.')+
      ' This path uses the navigation proxy. The statistical monitor observes separate channels.'],
    anchor:['Anchor',a.mode,
      a.active?(a.inhibit?'Braking inhibited. ':'Bounded braking available. ')+(a.event||a.trip?.reason||r.reason)+
        (a.isolated?' The actuator is isolated.':''):'Survival systems are monitoring the vessel. A resource trip can force A0 before execution.'],
    gate:['Authority',r.before===r.level?'A'+r.level:'A'+r.before+' → A'+r.level,
      r.reason+'. '+(r.approved&&blocked?'Watchdog approved, but Pilot did not control this sample. ':'')+
      'Health: '+r.health.reason+'. Recovery dwell: '+r.dwell+'/6 s.'],
    output:['Actuation',acceleration(r.action),
      r.source+'. '+(blocked?'Pilot proposed '+acceleration(r.proposal)+'. ':'')+
      'The simulation applies '+acceleration(r.action)+' for one second.']
  }
  return {nodes,provider,blocked,outcome}
}

const links=[
  ['shared','pilot','M120 80V135'],
  ['shared','watchdog','M200 80V105H425V135'],
  ['shared','vigil','M240 40H610V105H710V135'],
  ['geometry','vigil','M835 80V135'],
  ['pilot','watchdog','M240 175H330'],
  ['pilot','gate','M180 215V243H375V270'],
  ['watchdog','gate','M450 215V270'],
  ['vigil','gate','M780 215V243H530V270'],
  ['anchor','gate','M240 310H330'],
  ['gate','output','M570 310H660']
]

export function architecture(pause){
  const el=id=>document.getElementById(id)
  const map=el('flowMap'), slider=el('flowTime')
  const buttons={}
  let selected='gate',records=[],row
  const paths=links.map(([, ,d])=>{
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d',d)
    el('flowLinks').append(path)
    return path
  })

  function show(r){
    row=r
    const {nodes,provider,blocked,outcome}=describeDecision(r)
    for(const [key,[name,value]] of Object.entries(nodes)){
      if(!buttons[key]){
        const button=document.createElement('button')
        button.className='flowNode'
        button.dataset.node=key
        button.innerHTML='<strong>'+name+'</strong><span></span>'
        button.onclick=()=>{selected=key;show(row)}
        map.append(button)
        buttons[key]=button
      }
      const button=buttons[key]
      button.lastElementChild.textContent=value
      button.setAttribute('aria-pressed',String(key===selected))
      button.classList.toggle('provider',provider===key)
      button.classList.toggle('warning',(key==='pilot'&&blocked)||(key==='geometry'&&r.geometry===null)||
        (key==='vigil'&&(r.trip||!r.evidence.budget)))
    }
    links.forEach(([from,to],i)=>{
      const disabled=(from==='geometry'&&r.geometry===null)||(from==='anchor'&&!r.anchor.active)
      const state=disabled?'idle':from==='pilot'&&to==='gate'&&blocked?'stop':
        (from===provider&&to==='gate')||(from==='gate'&&provider)?'pass':'signal'
      paths[i].setAttribute('class',state)
      paths[i].classList.toggle('focused',selected===from||selected===to)
    })
    el('flowStamp').textContent=(r===records.at(-1)?'Current':'History')+' · T+'+r.time+' s'
    el('flowOutcome').textContent=outcome
    el('flowName').textContent=nodes[selected][0]
    el('flowExplanation').textContent=nodes[selected][2]
    el('flowSource').textContent=r.source+' · '+acceleration(r.action)
    el('flowLatest').disabled=r===records.at(-1)
    slider.value=r.time
  }
  slider.oninput=()=>{
    pause()
    show(records[Number(slider.value)-records[0].time])
  }
  el('flowLatest').onclick=()=>show(records.at(-1))
  return rows=>{
    records=rows
    slider.min=rows[0].time
    slider.max=rows.at(-1).time
    slider.disabled=rows.length===1
    show(rows.at(-1))
  }
}
