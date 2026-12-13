import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { probabilisticOverlap, classBudget, independenceBudget } from '../analysis/framework.js'

const report = JSON.parse(readFileSync(new URL('../models/ac01.report.json', import.meta.url)))
test('pre-gate minimal cuts agree with hand enumeration', () => {
  for (const [name, alternate, count] of [['shared','estimate',1],['separate','alternate',0]]) {
    const {layers, pairs:[pair]} = report[name]
    assert.deepEqual(layers.Pilot.minimal_cut_sets,[['estimate'],['planning']])
    assert.deepEqual(layers.Watchdog.minimal_cut_sets,[['checking'],[alternate]].sort())
    assert.deepEqual(pair.shared_root_causes,count ? ['estimate'] : [])
    assert.equal(pair.intersection_count,count)
    assert.equal(pair.union_count,4-count)
    assert.equal(pair.exact_structural_fcoi,count/(4-count))
  }
})
test('conditional shared-root exposure requires a valid nonzero failure union', () => {
  assert.equal(probabilisticOverlap(.02,.08),.25)
  assert.equal(probabilisticOverlap(0,.08),0)
  for (const args of [[0,0],[.2,.1],[-1,.1],[0,2],[null,.1]])
    assert.equal(probabilisticOverlap(...args),null)
})
const sample = {upper:{PW:.25, PA:.125, WA:.25, PWA:.375},
  threshold:.625, baseline:.125, fresh:true, consistent:true}
test('worst overlap, signed margin, clipping and weakest required class', () => {
  assert.deepEqual(classBudget(sample),{overlap:.375,margin:.25,budget:.5})
  const worse = {...sample,upper:{...sample.upper,WA:.5}}
  assert.equal(independenceBudget(['nav','power'],{nav:sample,power:worse}),.25)
  assert.equal(classBudget({...sample,baseline:.5}).budget,1)
  assert.equal(classBudget({...sample,threshold:.25}).budget,0)
})
test('unknown remains distinct from exhausted and healthy budgets', () => {
  for (const change of [{fresh:false},{consistent:false},{baseline:.625},
      {upper:{...sample.upper,PA:null}},{upper:{PW:.3}},{upper:{...sample.upper,PWA:NaN}}])
    assert.equal(classBudget({...sample,...change}),null)
  assert.equal(independenceBudget(['nav','power'],{nav:sample}),null)
  assert.equal(independenceBudget([],{}),null)
})
