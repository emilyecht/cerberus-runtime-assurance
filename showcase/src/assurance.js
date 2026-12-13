import {navigationBudget,ceiling,restoration} from './budget.js'

export const pilot = ({x,v}) => Math.max(-.4, Math.min(.4, -.12*x-.6*v))
export const watchdog = ({x,v}, a) =>
  Math.abs(a)<=.4 && Math.abs(v+a)<=2 && Math.abs(x+v+a/2)<=40

export function makeVigil(){
  const window=[]
  return ({x,geometry,time,observedAt})=>{
    if(!Number.isFinite(geometry)||!Number.isFinite(x)||!Number.isInteger(time)||observedAt!==time){
      window.length=0
      return {mean:null, budget:null, reason:'Unknown · missing or stale observation'}
    }
    const gap=Math.abs(x-geometry)
    window.push(gap)
    if(window.length>4) window.shift()
    const mean=window.reduce((a,b)=>a+b,0)/window.length
    const budget=navigationBudget(mean,gap)
    const band=ceiling(budget?.remaining)
    return {mean,gap,budget,trip:gap>.6,full:window.length===4,
      reason:['Severe disagreement','Independence alarm','Elevated disagreement',gap>.6?'Geometry veto':'Within limits'][band]}
  }
}

export function makeAuthority(){
  let level=3,dwell=0
  return (evidence,healthy,health,hold=null)=>{
    const before=level
    const remaining=evidence.budget?.remaining
    const target=!healthy||hold||health?.critical!==false?0:Math.min(ceiling(remaining),evidence.trip?2:3)
    let reason=!healthy?'Controller health failed':hold??(health?.critical!==false?health?.reason??'Unknown health':evidence.reason)
    const required=restoration[level]??null
    const eligible=target>level && evidence.full===true && health?.ok===true &&
      !evidence.trip && remaining>required
    if(target<level){
      level=target
      dwell=0
    }else if(eligible){
      if(++dwell===6){
        level++
        dwell=0
        reason='Six valid samples · restored one level'
      }
    }else{
      dwell=0
      if(target>level) reason=!health.ok?health.reason:!evidence.full?'Collecting geometry':
        evidence.trip?'Geometry veto':'Below recovery threshold'
    }
    return {before,level,target,dwell,reason,trip:evidence.trip===true}
  }
}

export function execute({level,trip},approved,proposal,v,anchor,time){
  if(level===0){
    const valid=anchor?.active && !anchor.inhibit && !anchor.isolated && !anchor.degraded &&
      anchor.commandExpires===time+1 && Math.abs(anchor.brake)<=.2 && Number.isFinite(anchor.brake)
    return valid?{action:anchor.brake,source:'Anchor braking'}:{action:0,source:'Anchor inhibit'}
  }
  if(level===1) return {action:Math.max(-.1,Math.min(.1,-v)),source:'Watchdog braking'}
  if(trip) return {action:0,source:'Geometry veto'}
  if(approved && (level===3 || (level===2 && Math.abs(proposal)<=.1)))
    return {action:proposal,source:'Pilot'}
  return {action:0,source:approved?'Authority blocked':'Watchdog veto'}
}
