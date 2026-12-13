const el=id=>document.getElementById(id)
let pending=false
export function clearSystems(){
  pending=false
  for(const key of ['power','actuator','selfFault','noLink']) el(key).checked=false
  el('thermal').value='normal'
}
export function inputs(start){
  const systems={power:el('power').checked,actuator:el('actuator').checked,
    heat:el('thermal').value==='heat',cold:el('thermal').value==='cold',
    link:!el('noLink').checked,selfCheck:!el('selfFault').checked}
  const directive=pending?{id:start+1,start,end:start+12,authenticated:true,flight:true,safety:true}:null
  pending=false
  return {systems,directive}
}
el('clearSystems').onclick=()=>{clearSystems();el('window').textContent='Changes on next sample'}
el('diagnose').onclick=()=>{
  pending=true
  el('diagnose').disabled=true
  el('window').textContent='Queued for next sample'
}
export function renderAnchor(rows){
  const r=rows.at(-1),a=r.anchor
  el('anchorTime').textContent='T + '+r.time+' s'
  el('substate').textContent=a.active?'A0-'+a.mode:'Standby · A'+r.level
  el('anchorReason').textContent=[a.degraded?'Degraded':null,a.isolated?'Actuator isolated':null,
    a.active?a.trip?.reason:'Monitoring resources'].filter(Boolean).join(' · ')
  el('contact').textContent=a.beacon?'Diagnostic beacon sent · '+a.beacon.vigil:
    a.active?'Beacon unavailable':'Beacon on standby'
  el('plant').innerHTML=[['Generation / load',a.generation+' / '+a.load+' W'],
    ['Battery',a.charge.toFixed(3)+' / 48 Wh'],['Power balance',(a.net>0?'+':'')+a.net+' W'],
    ['Hardware',a.temperature.toFixed(1)+' °C'],['Thermal control',a.heater?'Heater':a.radiator?'Radiator':'Passive'],
    ['Mission loads',a.shed?'Shed':'Online']].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')
  el('diagnose').disabled=a.mode!=='COMMS'
  el('window').textContent=a.expiry!=null?(a.expiry-r.time)+' s left · '+a.dwell+'/6 checks':
    a.request==='Rejected'?'Rejected · check link, faults and evidence':a.mode==='COMMS'?'Awaiting directive':'Window closed'
  el('anchorLog').innerHTML=rows.filter(p=>p.anchor.event||p.anchor.request||p.before!==p.level)
    .slice(-6).reverse().map(p=>'<div>'+p.time+' s · '+p.anchor.mode+' · '+
      (p.anchor.event||p.anchor.request||'A'+p.before+' → A'+p.level)+'</div>').join('')||'No transitions'
}
