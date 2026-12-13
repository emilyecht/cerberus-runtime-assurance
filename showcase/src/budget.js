// Unit-independent normalization shared with the offline FCOI calculation.
export function normalizedMargin(value,baseline,threshold){
  if(![value,baseline,threshold].every(Number.isFinite) || baseline>=threshold) return null
  return Math.max(0,Math.min(1,(threshold-value)/(threshold-baseline)))
}

// Two views of the same measurement pair. Neither is a probability.
export function navigationBudget(mean,gap){
  if(![mean,gap].every(x=>Number.isFinite(x)&&x>=0)) return null
  const sustained=normalizedMargin(mean,0,6)
  const peak=normalizedMargin(gap,7,8)
  const remaining=Math.min(sustained,peak)
  const limiting=sustained===peak?'both':remaining===peak?'peak':'sustained'
  return {sustained,peak,remaining,limiting}
}

export const ceiling=b=>!Number.isFinite(b)||b<=0||b>1?0:b<=.5?1:b<=.75?2:3
export const restoration=[1/3,2/3,5/6]

// Per-layer processing latency proxies, in ms. A worsening sample breaks dwell.
export function healthMonitor(){
  const layers=['pilot','watchdog','anchor']
  let previous=null
  return (sample,time)=>{
    if(!Number.isInteger(time)||sample?.time!==time||
       !layers.every(k=>Number.isFinite(sample[k])&&sample[k]>=0)){
      previous=null
      return {ok:false,critical:true,reason:'Missing or stale health'}
    }
    const late=layers.find(k=>sample[k]>=80)
    const rising=previous && layers.find(k=>sample[k]>previous[k])
    const continuous=previous?.time===time-1
    previous={...sample}
    const reason=late?late+' latency high':!continuous?'Collecting health history':
      rising?rising+' latency rising':'Stable'
    return {ok:!late&&!rising&&continuous,critical:!!late,reason}
  }
}
