import test from 'node:test'
import assert from 'node:assert/strict'
import {simulation} from '../src/simulation.js'
import {describeDecision} from '../web/architecture.js'

test('decision diagram follows recorded sources through demotion and recovery',()=>{
  const step=simulation()
  const rows=Array.from({length:80},(_,t)=>step({fault:t>=20&&t<45}))
  const snapshot=structuredClone(rows)
  for(const [time,expected] of [[19,'pilot'],[20,undefined],[24,'watchdog'],[30,'anchor'],[65,'pilot']]){
    const {provider,blocked,nodes}=describeDecision(rows[time])
    assert.equal(provider,expected)
    assert.equal(blocked,expected!=='pilot')
    assert.equal(nodes.watchdog[1],'Approved')
    assert.equal(nodes.output[1],rows[time].action.toFixed(2)+' m/s²')
  }
  assert.deepEqual(rows,snapshot)
})

test('missing geometry and inhibited actuator stay distinguishable from zero braking',()=>{
  const step=simulation()
  const offline=step({independent:false})
  const view=describeDecision(offline)
  assert.equal(view.nodes.geometry[1],'Offline')
  assert.equal(view.nodes.vigil[1],'Unknown')
  assert.equal(view.provider,'anchor')
  const isolated=describeDecision(step({systems:{actuator:true}}))
  assert.equal(isolated.provider,undefined)
  assert.equal(isolated.outcome,'Command held')
  assert.match(isolated.nodes.anchor[2],/isolated/)
})
