import {monitor} from '../src/residual.js'

// Scenario generation is separate from the detector. Fixed paired noise across cases.
export function replayChannels({samples,threshold},scenario) {
  const read=monitor(threshold)
  const history=[]
  let i=0
  return end=>{
    while (i<=end && i<samples.length) {
      const [env,x,y,term]=samples[i]
      const gain=scenario==='matched'?1:scenario==='weak'?.25:0
      const hidden=scenario==='hidden' && i>=700 ? Math.sin(i/19) : 0
      const result=read(env,x+gain*term+hidden,y+gain*term-hidden)
      if (result) history.push(result)
      i++
    }
    return history
  }
}
