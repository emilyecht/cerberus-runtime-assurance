import test from 'node:test'
import assert from 'node:assert/strict'
import {comparison,simulation} from '../src/simulation.js'

test('healthy vehicles agree sample for sample and retain their own state',()=>{
  const run=comparison(97)
  for(let i=0;i<100;i++){
    const {baseline,experiment,watchdogOnly,comparison:stats}=run()
    assert.deepEqual(experiment,baseline)
    assert.equal(watchdogOnly.evaluation.truth,experiment.evaluation.truth)
    assert.equal(watchdogOnly.action,experiment.action)
    assert.equal(stats.firstDifference,null)
    assert.equal(stats.separation,0)
  }
})

test('paired AC-01 isolates command policy with identical noise and bias',()=>{
  const pair=comparison(),single=simulation()
  let last
  for(let t=0;t<80;t++){
    const input={fault:t>=20&&t<45}
    const {experiment:a,watchdogOnly:b,comparison:stats}=pair(input)
    assert.deepEqual(a,single(input))
    assert.equal(a.evaluation.bias,b.evaluation.bias)
    for(const key of ['shared','geometry']){
      const error=r=>r[key]-r.evaluation.truth
      assert.ok(Math.abs(error(a)-error(b))<1e-12)
    }
    assert.equal(b.action,b.approved?b.proposal:0)
    if(last) assert.equal(b.evaluation.truth,last.evaluation.truth+(last.v+last.action/2))
    if(t===20){
      assert.equal(stats.firstDifference,20)
      assert.equal(stats.separation,0)
      assert.equal(a.proposal,b.proposal)
      assert.equal(a.action,0)
      assert.notEqual(b.action,0)
    }
    if(t===44) assert.ok(stats.separation>19 && a.approved && b.approved)
    if(t===79){
      assert.equal(stats.protected.firstExit,null)
      assert.equal(stats.conventional.firstExit,32)
      assert.equal(stats.conventional.outsideSamples,25)
      assert.ok(Math.abs(stats.conventional.peak-21.895771)<1e-6)
      assert.ok(stats.separation<.01)
    }
    last=b
  }
})

test('comparison survives display history rollover and keeps system controls isolated',()=>{
  const pair=comparison(),other=comparison()
  let result
  for(let t=0;t<160;t++){
    const inputs={fault:t>=20&&t<45}
    result=pair({...inputs,systems:{actuator:t===100}})
    assert.deepEqual(result.watchdogOnly,other(inputs).watchdogOnly)
  }
  assert.equal(result.comparison.conventional.firstExit,32)
  assert.equal(result.comparison.firstDifference,20)
})
