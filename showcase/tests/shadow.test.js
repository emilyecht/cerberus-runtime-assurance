import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {monitor} from '../src/residual.js'
import {replayChannels} from '../web/shadow.js'
import {simulation} from '../src/simulation.js'

const load=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)))
const data=load('../web/channels.json')
const oracle=load('./vigil-checkpoints.json')

for (const [scenario,expected] of Object.entries(oracle)) {
  test(scenario+' matches Python without affecting AC-01',()=>{
    const baseline=simulation(),live=simulation(),advance=replayChannels(data,scenario)
    for(let t=0;t<80;t++){
      const inputs={fault:t>=20 && t<45}
      advance(500+t*20)
      assert.deepEqual(live(inputs),baseline(inputs))
    }
    const trace=advance(1799)
    assert.equal(trace.at(-1).first,expected.first)
    for(const [index,values] of Object.entries(expected.points)){
      const row=trace[index-500]
      const actual=[row.raw,row.residual,row.upper]
      values.forEach((v,i)=>assert.ok(Math.abs(v-actual[i])<1e-9))
      assert.equal(row.first,expected.first!==null&&index>=expected.first?expected.first:null)
    }
  })
}

test('a missing sample resets persistence and requires a fresh 120-sample window',()=>{
  const read=monitor(0)
  let r
  for(let i=0;i<=638;i++){
    const [e,x,y]=data.samples[i]
    r=read(e,i===509?null:x,y)
    if(i>=509&&i<629) assert.equal(r.upper,null)
    if(i<500) assert.equal(r,null)
    else if(i<638) assert.equal(r.first,null)
  }
  assert.equal(r.first,638)
})
