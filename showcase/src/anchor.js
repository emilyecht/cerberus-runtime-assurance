// Fictional one-second plant and A0 supervisor. No Pilot input or truth access.
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))

function authorized(d,time,lastId){
  return d && Number.isSafeInteger(d.id) && d.id>lastId &&
    d.authenticated===true && d.flight===true && d.safety===true &&
    d.start===time && Number.isSafeInteger(d.end) && d.end>time && d.end<=time+12 &&
    Object.keys(d).every(key=>['id','authenticated','flight','safety','start','end'].includes(key))
}

export function makeAnchor(){
  let mode='NOMINAL', charge=36, temperature=20, isolated=false
  let expiry=null, lastId=0, dwell=0, trip=null, outage=0
  const pulses=[]
  return ({time,v,evidence,healthy,health,systems={},directive},authority)=>{
    const {power=false,heat=false,cold=false,actuator=false,link=true,selfCheck=true,heartbeat=true}=systems
    const degraded=!selfCheck || !heartbeat
    const unknown=!Number.isFinite(evidence.mean)
    const thermal=heat || cold || temperature>=30 || temperature<=10
    const low=power || charge<=12
    const failed=actuator || degraded || !healthy
    const before=mode
    let event=null
    function enter(next,reason){
      mode=next
      event=reason
      if(before==='NOMINAL') trip={time,reason}
    }
    if(failed) isolated=true
    const valid=!unknown && health?.ok===true && evidence.full && evidence.mean<1 && !evidence.trip &&
      healthy && !degraded && !actuator && !low && !thermal
    let request=directive==null?null:'Rejected'
    switch(mode){
      case 'NOMINAL':
        if(failed) enter('CONTAIN',degraded?'Heartbeat or self-check failed':'Actuation or controller trip')
        else if(low) enter('POWER','Generation margin lost')
        else if(thermal) enter('THERMAL','Thermal margin lost')
        else if(unknown) enter('COMMS','Vigil unknown')
        break
      case 'POWER':
      case 'THERMAL':
        if(failed) enter('CONTAIN','Resource isolated')
        else if(!low && !thermal && link) enter('COMMS','Resources stable')
        break
      case 'CONTAIN':
        if(!failed) enter('COMMS','Fault cleared · isolation retained')
        break
      case 'COMMS':
        if(link && valid && authorized(directive,time,lastId)){
          lastId=directive.id
          expiry=directive.end
          request='Accepted'
          enter('RECOVERY','Diagnostic window opened')
        }
        break
      case 'RECOVERY':
        if(time>=expiry || !valid || !link){
          enter('COMMS',time>=expiry?'Window expired':'Diagnostic evidence lost')
          dwell=0
          expiry=null
        }else if(++dwell===6){
          isolated=false
          enter('NOMINAL','Diagnostics complete')
          dwell=0
          expiry=null
        }
    }

    // Hold A0 through the completion tick. Promotion dwell starts next tick.
    const hold=mode!=='NOMINAL'||before==='RECOVERY'
    const gate=authority(evidence,healthy,health,hold?event||'Anchor · '+mode:null)
    const active=gate.level===0
    if(active && gate.before!==0 && !event) trip={time,reason:gate.reason}

    // Each pulse expires after one tick. At most four pulses per five seconds.
    const inhibit=isolated || degraded || pulses.filter(Boolean).length>=4
    const brake=active && !inhibit ? clamp(-v,-.2,.2) : 0
    pulses.push(brake!==0)
    if(pulses.length>4) pulses.shift()

    // Bus and thermal protection remain independent of the selected substate.
    const beaconOn=active && link && charge>1
    const radiator=heat || temperature>23
    const heater=!radiator && (cold || temperature<17)
    outage=power?outage+1:0
    const generation=power?(outage<=4?10:68):160
    const load=(active?30:130)+(beaconOn?5:0)+(radiator?8:0)+(heater?10:0)+
      (brake!==0?12:0)+(mode==='RECOVERY'?5:0)
    const net=generation-load
    const beacon=beaconOn?{time,mode,trip,isolated,degraded,expiry,
      vigil:unknown?'Unknown':evidence.reason,budgetMargin:null,
      proxyBudget:evidence.budget??null,layerHealth:health?.reason??'Unknown'}:null
    const anchor={mode:active?mode:'STANDBY',before,event,active,trip,isolated,degraded,
      expiry,dwell,request,beacon,charge,temperature,generation,load,net,radiator,heater,
      shed:active,brake,inhibit,commandExpires:time+1}
    charge=clamp(charge+net/3600,0,48)
    temperature+=((20-temperature)*4+(heat?100:cold?-75:0)-(radiator?75:0)+(heater?50:0))/100
    return {gate,anchor}
  }
}
