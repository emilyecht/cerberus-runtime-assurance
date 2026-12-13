import test from 'node:test'
import assert from 'node:assert/strict'
import {simulation} from '../src/simulation.js'
import {makeAuthority,makeVigil,execute} from '../src/assurance.js'

function run(inject){
  const step=simulation()
  return Array.from({length:80},(_,t)=>step({fault:inject&&t>=20&&t<45}))
}
test('replay and healthy tracking',()=>{
  assert.deepEqual(run(true),run(true))
  const healthy=run(false)
  assert.ok(healthy.every(r=>r.level===3&&r.approved))
  assert.ok(Math.abs(healthy.at(-1).evaluation.truth)<.1)
})
test('agreement despite bad guidance and same-tick protection',()=>{
  const rows=run(true)
  assert.ok(rows.slice(20,45).every(r=>r.trip&&r.source!=='Pilot'))
  assert.ok(rows.some(r=>r.approved&&r.level===0&&r.proposal===-.4&&Math.abs(r.evaluation.truth)<1&&r.action!==r.proposal))
  assert.ok(rows.every(r=>!r.evaluation.unsafe||r.source!=='Pilot'))
  assert.deepEqual(rows.filter(r=>r.level>r.before).map(r=>r.level),[1,2,3])
  for(const r of rows){
    if(r.level<2||r.level===2&&Math.abs(r.proposal)>.1) assert.notEqual(r.source,'Pilot')
  }
})
test('missing geometry admits uncertainty and preserves noise schedule',()=>{
  const a=simulation(),b=simulation()
  const row=a({independent:false,fault:true})
  b({fault:true})
  assert.equal(row.level,0)
  assert.equal(row.evidence.mean,null)
  const next=a(),other=b()
  assert.ok(Math.abs((next.shared-next.evaluation.truth)-(other.shared-other.evaluation.truth))<1e-10)
})
test('stale data, interrupted dwell and marginal health',()=>{
  const authority=makeAuthority(),vigil=makeVigil()
  const gate=(evidence,healthy)=>authority(evidence,healthy,{ok:true,critical:false})
  const stale=vigil({x:1,geometry:1,time:2,observedAt:1})
  const good={budget:{remaining:1},full:true,mean:0}
  assert.equal(gate(stale,true).level,0)
  for(let i=0;i<5;i++) assert.equal(gate(good,true).level,0)
  assert.equal(gate(stale,true).dwell,0)
  assert.equal(gate(good,true).dwell,1)
  assert.equal(gate(good,false).dwell,0)
  assert.equal(execute({level:2},true,.11,0).action,0)
  assert.equal(execute({level:3},false,.1,0).action,0)
})
