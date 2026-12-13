import {comparison} from './src/simulation.js'
const step=comparison()
for(let time=0;time<80;time++){
  console.log(JSON.stringify(step({fault:time>=20&&time<45})))
}
