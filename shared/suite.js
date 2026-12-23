function suite(host) {
  const {call, event, update} = host;
  const valid = (value, test) => { if(!test(value)) throw Error('INVALID_RESPONSE'); return value; };
  const connected = s => valid(s, v => v?.connected === true);
  let aborted = false, rows = [], started, ended, running = false;
  // Keep readings in memory only. The report contains status and timing, never values.
  const readings=new Map();
  const show=(value,note='')=>({value:String(value),note});
  const latest=(rows,key)=>rows.reduce((a,b)=>a[key]>=b[key]?a:b);
  function localTime(ms){
    const d=new Date(ms);
    if(Number.isNaN(d.getTime()))return '';
    const pad=n=>String(n).padStart(2,'0');
    return pad(d.getMonth()+1)+'/'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());
  }
  function vital(kind,n){
    if(kind==='spo2')return n+'%';
    if(kind==='heartRate')return n+' bpm';
    return (n/100).toFixed(2)+' °C';
  }
  let endPause;
  function pause(ms){
    return new Promise(resolve=>{
      const timer=setTimeout(finish,ms);
      function finish(){clearTimeout(timer);endPause=null;resolve()}
      endPause=finish;
    });
  }
  const plan = [
    ['初始化','state', async () => valid(await call('state'), s => typeof s?.connected === 'boolean')],
    ['蓝牙权限','prepare', () => call('prepare',{request:true})],
    ['设备连接','connection',async () => {
      const s=await call('state');
      if(!s.connected && !s.savedId) return 'SELECT_DEVICE';
      connected(s.connected?s:await call('reconnect'));
    }],
    ['电量读取','battery',async()=>{
      const n=valid(connected(await call('refresh')).battery,b=>Number.isInteger(b)&&b>=0&&b<=102);
      return show(n===101?'充电中':n===102?'已充满':n+'%');
    }],
    ['固件版本','firmware',async()=>{
      const version=connected(await call('state')).firmware;
      return version?show(version):'EMPTY';
    }],
    ['步数读取','steps',async()=>{
      const n=connected(await call('state')).steps;
      if(n==null)return 'EMPTY';
      return show(valid(n,v=>Number.isInteger(v)&&v>=0)+' 步');
    }],
    ['设备信息','details',async()=>{
      const d=connected(await call('details')).details;
      if(!d)return 'EMPTY';
      const parts=[];
      if(d.hardware)parts.push('硬件 '+d.hardware);
      if(Number.isFinite(d.interval))parts.push(d.interval===0?'定时测量关闭':'测量间隔 '+d.interval+' 秒');
      return show(d.name||'OpenWalnut Voice Ring',parts.join(' · '));
    }],
    ['历史同步','history',async () => {
      const history=valid(await call('syncHistory'),Array.isArray);
      if(!history.length)return 'EMPTY';
      valid(history,h=>h.every(r=>Number.isFinite(r.timestamp)&&r.timestamp>0));
      const last=latest(history,'timestamp');
      const parts=[localTime(last.timestamp*1000)];
      if(last.heart_rate>0&&last.heart_rate<255)parts.push(vital('heartRate',last.heart_rate));
      if(last.oxygen>0&&last.oxygen<=100)parts.push(vital('spo2',last.oxygen));
      if(last.temperature>0&&last.temperature<=5500)parts.push(vital('temperature',last.temperature));
      return show(history.length+' 条','最近 '+parts.filter(Boolean).join(' · '));
    }],
    ['睡眠记录','sleep',async () => {
      const sleep=valid(await call('sleep',{since:Date.now()-604800000}),Array.isArray);
      if(!sleep.length)return 'EMPTY';
      valid(sleep,h=>h.every(r=>Number.isFinite(r.at)&&typeof r.asleep==='boolean'));
      const last=latest(sleep,'at');
      return show(sleep.length+' 个采样点','最近 '+localTime(last.at)+(last.asleep?' · 睡眠中':' · 清醒'));
    }],
    ['录音列表','clips',async()=>show(valid(await call('clips'),Array.isArray).length+' 条')],
    ...[['血氧','spo2'],['心率','heartRate'],['温度','temperature']].map(([title,kind])=>[title,kind,async()=>{
      // The firmware can own the optical sensor for a full 30-second cycle.
      const maxBusyRetries=6;
      const row=rows.find(item=>item.id===kind);
      for(let attempt=0;attempt<=maxBusyRetries;attempt++){
        if(kind!=='heartRate'||attempt){
          if(attempt){
            row.retries=attempt;
            row.waiting=true;
            notify();
          }
          await pause(attempt?5500:2000);
          if(row.waiting){delete row.waiting;notify()}
          if(aborted)return;
          if(!(await call('state'))?.connected)throw Error('DISCONNECTED');
          if(aborted)return;
        }
        const listener=event('vitals',v=>v?.kind===kind&&!!(v.completed||v.error),45000);
        let v;
        try{
          // The tested firmware returns the short-mode response for temperature.
          await call('measure',{kind,seconds:kind==='temperature'?10:30});
          try{
            v=await listener.promise;
          }catch(error){
            // Only a missing terminal event is recoverable after a successful stop.
            if(error.message!=='TIMEOUT')throw error;
            throw Error('NO_FINAL');
          }
        }finally{
          listener.cancel();
          try{await call('stopMeasurement')}
          catch(error){throw Error(error.message==='TIMEOUT'?'TIMEOUT':'STOP_FAILED')}
        }
        if(aborted)return;
        if(v.error){
          if(v.worn==='busy'||/ring is busy/i.test(v.error)){
            if(attempt<maxBusyRetries)continue;
            throw Error('BUSY');
          }
          if(v.worn==='notWorn')throw Error('NOT_WORN');
          if(v.worn==='charging')throw Error('CHARGING');
          if(/no final reading/i.test(v.error))throw Error('NO_FINAL');
          if(/no valid|temperature check failed/i.test(v.error))throw Error('NO_READING');
          throw Error('MEASUREMENT_FAILED');
        }
        const n=v[kind==='spo2'?'oxygen':kind];
        valid(n,x=>v.completed&&Number.isFinite(x)&&x>0&&(kind!=='spo2'||x<=100));
        return show(vital(kind,n));
      }
    }])
  ];
  // Keep the existing report order. History transfers can block optical sensors.
  const deferred = new Set(['history','sleep','clips']);
  const entries = Array.from(plan.entries());
  const measurementFirst = [
    ...entries.filter(([, [,id]]) => !deferred.has(id)),
    ...entries.filter(([, [,id]]) => deferred.has(id)),
  ];
  const report=()=>({schema:1,host:host.name,kit:'0.2.1',started,ended,running,rows:rows.map(r=>({...r}))});
  const notify=()=>update(report(),new Map(readings));
  return {report,stop(){aborted=true;endPause?.();host.interrupt();},async run(worn=false){
    if(running)return;
    readings.clear();
    running=true;aborted=false;started=new Date().toISOString();ended=null;
    rows=plan.map(([name,id])=>({name,id,status:'pending'}));
    let blocked=false;
    try{
      for(const [i,[,id,fn]] of (worn ? measurementFirst : entries)){
        const row=rows[i];
        if(aborted||blocked||(!worn&&i>=10)){
          row.status='skipped';row.reason=aborted?'CANCELLED':blocked?'DEPENDENCY':'NOT_SELECTED';notify();continue;
        }
        row.status='running';notify();
        const start=Date.now();
        try{
          const result=await fn();
          if(aborted)throw Error('CANCELLED');
          if(result==='SELECT_DEVICE'||result==='EMPTY'){row.reason=result;row.status='skipped';}
          else{
            row.status='passed';
            if(typeof result?.value==='string')readings.set(id,result);
          }
        }catch(e){
          row.status=aborted?'skipped':'failed';
          row.reason=aborted?'CANCELLED':['STOP_FAILED','NOT_WORN','CHARGING','BUSY','NO_FINAL','NO_READING','TIMEOUT','INVALID_RESPONSE','MEASUREMENT_FAILED','DISCONNECTED'].includes(e.message)?e.message:'SDK_ERROR';
          if(['TIMEOUT','DISCONNECTED','STOP_FAILED'].includes(row.reason))blocked=true;
        }
        row.ms=Date.now()-start;
        if(i<4&&row.status!=='passed')blocked=true;
        notify();
      }
    }finally{running=false;ended=new Date().toISOString();notify();}
  }};
}
if(typeof module!=='undefined')module.exports=suite;
