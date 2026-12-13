import test from 'node:test'
import assert from 'node:assert/strict'
import {navigationBudget,ceiling,healthMonitor,restoration} from '../src/budget.js'
import {simulation} from '../src/simulation.js'
import {makeAuthority} from '../src/assurance.js'

test('normalization preserves the weakest margin, exhaustion and unknown',()=>{
  assert.deepEqual(navigationBudget(3,7.75),{sustained:.5,peak:.25,remaining:.25,limiting:'peak'})
  assert.equal(navigationBudget(0,0).remaining,1)
  assert.equal(navigationBudget(6,1).remaining,0)
  assert.equal(navigationBudget(1,8).remaining,0)
  assert.equal(navigationBudget(null,0),null)
  assert.equal(navigationBudget(1,NaN),null)
  assert.deepEqual([undefined,null,0,.01,.5,.51,.75,.76,1].map(ceiling),[0,0,0,1,1,2,2,3,3])
})

test('strict hysteresis, veto and single-level recovery',()=>{
  const gate=makeAuthority()
  const sample=(remaining,trip=false)=>gate({budget:{remaining},trip,full:true},true,{critical:false,ok:true})
  assert.equal(sample(0).level,0)
  for(const [level,boundary] of restoration.entries()){
    for(let i=0;i<7;i++) assert.equal(sample(boundary).dwell,0)
    for(let i=1;i<=5;i++) assert.equal(sample(1).dwell,i)
    assert.equal(sample(1,true).dwell,0)
    for(let i=0;i<5;i++) assert.equal(sample(1).level,level)
    assert.equal(sample(1).level,level+1)
  }
})

test('an improving budget cannot compensate for rising layer latency',()=>{
  for(const slowLayer of ['pilot','watchdog','anchor']){
    const step=simulation()
    for(let t=0;t<45;t++) step({fault:t>=20})
    for(let i=0;i<10;i++){
      const r=step({slowLayer})
      assert.equal(r.level,0)
      assert.equal(r.dwell,0)
      if(i>=4) assert.ok(r.evidence.budget.remaining>.9)
      assert.equal(r.anchor.beacon.budgetMargin,null)
      assert.deepEqual(r.anchor.beacon.proxyBudget,r.evidence.budget)
    }
    for(let i=0;i<5;i++) assert.equal(step().level,0)
    assert.equal(step().level,1)
  }
})

test('late, stale or missing layer readings cannot earn authority',()=>{
  const step=simulation()
  for(let t=0;t<13;t++) assert.equal(step({slowLayer:'watchdog'}).level,3)
  const late=step({slowLayer:'watchdog'})
  assert.equal(late.timing.watchdog,80)
  assert.equal(late.level,0)
  assert.notEqual(late.source,'Pilot')
  for(const diagnostics of [null,late.timing,{time:16,pilot:10,watchdog:10}]){
    const r=step({diagnostics})
    assert.ok(r.health.critical)
    assert.equal(r.dwell,0)
  }
  const monitor=healthMonitor()
  const good=time=>monitor({time,pilot:1,watchdog:1,anchor:1},time)
  assert.equal(good(0).ok,false)
  assert.equal(good(1).ok,true)
  assert.equal(good(3).ok,false)
})

test('missing geometry is unknown even with healthy diagnostics',()=>{
  const step=simulation()
  step()
  const row=step({independent:false})
  assert.equal(row.evidence.budget,null)
  assert.equal(row.anchor.beacon.proxyBudget,null)
  assert.equal(row.anchor.mode,'COMMS')
  assert.equal(row.level,0)
})
