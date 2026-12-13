import {pilot,watchdog,makeVigil,makeAuthority,execute} from './assurance.js'
import {makeAnchor} from './anchor.js'
import {healthMonitor} from './budget.js'

// Each vehicle owns its trajectory and random stream. Decisions receive measurements only.
function vehicle(seed,decide){
  let x=6,v=0,time=0,bias=0
  const noise=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32-.5)*.2
  return ({fault=false,independent=true,...controls}={})=>{
    bias=fault?Math.min(24,bias+1):0
    const shared=x+bias+noise(), observed=x+noise()
    const geometry=independent?observed:null
    const input={x:shared,v}
    const proposal=pilot(input),approved=watchdog(input,proposal)
    const measured={time,shared,geometry,v,proposal,approved}
    const decision=decide(measured,controls)
    const row={...measured,...decision,
      evaluation:{truth:x,bias,unsafe:Math.abs(x+v+proposal/2)>8}}
    x+=v+decision.action/2
    v+=decision.action
    time++
    return row
  }
}

export function simulation(seed=42){
  const vigil=makeVigil(), authority=makeAuthority()
  const supervise=makeAnchor()
  const assess=healthMonitor()
  let latency=10,previousLayer
  return vehicle(seed,({time,shared,geometry,v,proposal,approved},{systems,directive,slowLayer,diagnostics})=>{
    const evidence=vigil({x:shared,geometry,time,observedAt:time})
    const healthy=Number.isFinite(proposal)&&approved
    latency=slowLayer?Math.min(100,slowLayer===previousLayer?latency+5:15):10
    previousLayer=slowLayer
    const timing={time,pilot:10,watchdog:10,anchor:10}
    if(['pilot','watchdog','anchor'].includes(slowLayer)) timing[slowLayer]=latency
    const sample=diagnostics===undefined?timing:diagnostics
    const health=assess(sample,time)
    const {gate,anchor}=supervise({time,v,evidence,healthy,health,systems,directive},authority)
    const {action,source}=execute(gate,approved,proposal,v,anchor,time)
    return {evidence,health,timing:sample,...gate,anchor,action,source}
  })
}

// Evaluation-only comparator. No command path back into the protected vehicle.
export function comparison(seed=42){
  const protectedRun=simulation(seed),baseline=simulation(seed)
  const conventional=vehicle(seed,({approved,proposal})=>({
    action:approved?proposal:0,source:approved?'Pilot':'Watchdog veto'
  }))
  function record(){
    let firstExit=null,peak=0,outsideSamples=0
    return row=>{
      const error=Math.abs(row.evaluation.truth)
      peak=Math.max(error,peak)
      if(error>8){
        firstExit??=row.time
        outsideSamples++
      }
      return {firstExit,peak,outsideSamples}
    }
  }
  const protectedStats=record(),conventionalStats=record()
  let firstDifference=null
  return (controls={})=>{
    const experiment=protectedRun(controls)
    const watchdogOnly=conventional({fault:controls.fault,independent:controls.independent})
    if(experiment.action!==watchdogOnly.action) firstDifference??=experiment.time
    return {baseline:baseline(),experiment,watchdogOnly,comparison:{
      firstDifference,separation:Math.abs(experiment.evaluation.truth-watchdogOnly.evaluation.truth),
      protected:protectedStats(experiment),conventional:conventionalStats(watchdogOnly)
    }}
  }
}
