import test from 'node:test'
import assert from 'node:assert/strict'
import {simulation} from '../src/simulation.js'
import {execute,makeAuthority} from '../src/assurance.js'
import {makeAnchor} from '../src/anchor.js'

const request=(start,id=1)=>({start,end:start+12,id,authenticated:true,flight:true,safety:true})
function settled(){
  const step=simulation()
  for(let i=0;i<20;i++) step()
  return step
}

test('combined power and thermal stress preserves beacon and reserves',()=>{
  for(const thermal of ['heat','cold']){
    const step=settled()
    const rows=Array.from({length:300},()=>step({systems:{power:true,[thermal]:true}}))
    assert.ok(rows.every(r=>r.level===0&&r.anchor.mode==='POWER'&&r.anchor.shed&&
      r.anchor.beacon&&r.anchor.charge>12&&Math.abs(r.anchor.temperature-20)<10))
    assert.ok(rows[0].anchor.net<0 && rows[4].anchor.net>0)
    assert.equal(step({systems:{actuator:true}}).anchor.mode,'CONTAIN')
  }
})

test('thermal recovery requires link and six diagnostic ticks before ordinary promotion dwell',()=>{
  const step=settled()
  assert.equal(step({systems:{heat:true}}).anchor.mode,'THERMAL')
  const dark=step({systems:{link:false}})
  assert.equal(dark.anchor.beacon,null)
  assert.equal(dark.anchor.mode,'THERMAL')
  assert.equal(step().anchor.mode,'COMMS')
  assert.equal(step({directive:request(23)}).anchor.mode,'RECOVERY')
  const rows=Array.from({length:24},()=>step())
  assert.equal(rows[5].anchor.mode,'NOMINAL')
  assert.equal(rows[5].dwell,0)
  assert.deepEqual(rows.filter(r=>r.level>r.before).map(r=>[r.time,r.level]),[[35,1],[41,2],[47,3]])
})

test('isolation survives failed checks, expiry and replay until diagnostics pass',()=>{
  const step=settled()
  for(const systems of [{actuator:true},{heartbeat:false},{selfCheck:false}]){
    const r=step({systems})
    assert.equal(r.anchor.mode,'CONTAIN')
    assert.equal(r.anchor.degraded,!systems.actuator)
    assert.equal(r.action,0)
  }
  assert.equal(step().anchor.mode,'COMMS')
  let time=24
  for(const change of [{safety:false},{authenticated:false},{level:3},{end:999},{id:'1'}]){
    const r=step({directive:{...request(time++),...change}})
    assert.equal(r.anchor.request,'Rejected')
  }
  assert.equal(step({directive:{...request(29),end:31}}).anchor.request,'Accepted')
  step()
  assert.equal(step().anchor.event,'Window expired')
  assert.equal(step({directive:request(32)}).anchor.request,'Rejected')
  assert.equal(step({directive:request(33,2)}).anchor.mode,'RECOVERY')
  assert.equal(step({independent:false}).anchor.mode,'COMMS')
  for(let i=0;i<8;i++) assert.equal(step().anchor.isolated,true)
  assert.equal(step({directive:request(43,3)}).anchor.mode,'RECOVERY')
  assert.equal(step({systems:{link:false}}).anchor.mode,'COMMS')
  step({directive:request(45,4)})
  for(let i=0;i<5;i++) assert.equal(step().anchor.isolated,true)
  assert.equal(step().anchor.isolated,false)
})

test('bounded braking has a duty limit, expiry and fail-closed gate',()=>{
  const anchor=makeAnchor(),authority=makeAuthority()
  const rows=Array.from({length:10},(_,time)=>anchor({time,v:2,healthy:true,
    evidence:{level:0,mean:7,reason:'Severe'}},authority))
  assert.deepEqual(rows.map(r=>r.anchor.brake),[-.2,-.2,-.2,-.2,0,-.2,-.2,-.2,-.2,0])
  const a=rows[0].anchor
  for(const patch of [{brake:.21},{commandExpires:0},{isolated:true},{degraded:true}]){
    assert.equal(execute(rows[0].gate,true,.4,2,{...a,...patch},0).action,0)
  }
})

test('AC-01 remains automatic while missing observations latch COMMS',()=>{
  const step=simulation()
  const rows=Array.from({length:80},(_,i)=>step({fault:i>=20&&i<45}))
  assert.deepEqual(rows.filter(r=>r.before!==r.level).map(r=>r.time),[20,24,27,53,59,65])
  assert.equal(step({independent:false}).anchor.mode,'COMMS')
  for(let i=0;i<25;i++) assert.equal(step().level,0)
})
