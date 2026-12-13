// Shadow monitor. Inputs are measured samples, never scenario labels or dynamics.
function moments(rows, a, b) {
  let x=0, y=0, xx=0, yy=0, xy=0
  for (const row of rows) {
    const u=row[a], v=row[b]
    x+=u; y+=v; xx+=u*u; yy+=v*v; xy+=u*v
  }
  const n=rows.length
  return {x:x/n, y:y/n, vx:xx-x*x/n, vy:yy-y*y/n, cov:xy-x*y/n}
}

function correlation(rows, a, b) {
  const {vx,vy,cov}=moments(rows,a,b)
  return vx>1e-10 && vy>1e-10 ? cov/Math.sqrt(vx*vy) : null
}

export function monitor(threshold) {
  if (!Number.isFinite(threshold)) throw new Error('Missing calibration')
  const training=[], history=[]
  let fit, streak=0, first=null, index=-1
  return (environment,left,right)=>{
    index++
    const sample=[environment,left,right]
    const valid=sample.every(Number.isFinite)
    if (index<500) {
      training.push(sample)
      if (index===499 && training.every(row=>row.every(Number.isFinite))) {
        fit=[1,2].map(i=>{
          const {x,y,vx,cov}=moments(training,0,i)
          return vx>1e-10 ? e=>y+(e-x)*cov/vx : null
        })
        if (fit.every(Boolean)) history.push(...training.slice(-119))
        else fit=null
      }
      return null
    }
    if (!valid || !fit) history.length=0
    else history.push(sample)
    if (history.length>120) history.shift()
    let raw=null, residual=null, upper=null
    if (history.length===120) {
      raw=correlation(history,1,2)
      residual=correlation(history.map(([e,x,y])=>[x-fit[0](e),y-fit[1](e)]),0,1)
      if (residual!==null) upper=Math.tanh(Math.atanh(Math.min(.999999,Math.abs(residual)))+1.6448536269514722/Math.sqrt(117))
    }
    streak=upper!==null && upper>threshold ? streak+1 : 0
    if (streak===10 && first===null) first=index
    return {index,raw,residual,upper,streak,first}
  }
}
