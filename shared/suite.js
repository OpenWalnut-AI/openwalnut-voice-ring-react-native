function suite(host) {
  const {call, event, update} = host;
  const valid = (value, test) => { if(!test(value)) throw Error('INVALID_RESPONSE'); return value; };
  const connected = s => valid(s, v => v?.connected === true);
  let aborted = false, rows = [], started, ended, running = false;
  const plan = [
    ['初始化','state', async () => valid(await call('state'), s => typeof s?.connected === 'boolean')],
    ['蓝牙权限','prepare', () => call('prepare',{request:true})],
    ['设备连接','connection',async () => {
      const s=await call('state');
      if(!s.connected && !s.savedId) return 'SELECT_DEVICE';
      connected(s.connected?s:await call('reconnect'));
    }],
    ['电量读取','battery',async () => valid(connected(await call('refresh')).battery,b=>Number.isInteger(b)&&b>=0&&b<=102)],
    ['固件版本','firmware',async () => {if(!connected(await call('state')).firmware)return 'EMPTY'}],
    ['步数读取','steps',async () => {
      const n=connected(await call('state')).steps;
      if(n==null)return 'EMPTY';
      valid(n,v=>Number.isInteger(v)&&v>=0);
    }],
    ['设备信息','details',async () => {if(!connected(await call('details')).details)return 'EMPTY'}],
    ['历史同步','history',async () => {
      const history=valid(await call('syncHistory'),Array.isArray);
      if(!history.length)return 'EMPTY';
      valid(history,h=>h.every(r=>Number.isFinite(r.timestamp)&&r.timestamp>0));
    }],
    ['睡眠记录','sleep',async () => {
      const sleep=valid(await call('sleep',{since:Date.now()-604800000}),Array.isArray);
      if(!sleep.length)return 'EMPTY';
      valid(sleep,h=>h.every(r=>Number.isFinite(r.at)&&typeof r.asleep==='boolean'));
    }],
    ['录音列表','clips',async () => valid(await call('clips'),Array.isArray)],
    ...[['心率','heartRate'],['血氧','spo2'],['温度','temperature']].map(([title,kind])=>[title,kind,async()=>{
      // Give the sensor time to switch modes. Retry only an explicit busy reply.
      for(let attempt=0;attempt<2;attempt++){
        if(kind!=='heartRate'||attempt){
          await new Promise(resolve=>setTimeout(resolve,attempt?3000:2000));
          if(aborted)return;
          if(!(await call('state'))?.connected)throw Error('DISCONNECTED');
          if(aborted)return;
        }
        const listener=event('vitals',v=>v?.kind===kind&&!!(v.completed||v.error),45000);
        let v;
        try{
          await call('measure',{kind,seconds:30});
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
            if(!attempt)continue;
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
        return;
      }
    }])
  ];
  const report=()=>({schema:1,host:host.name,kit:'0.2.1',started,ended,running,rows:rows.map(r=>({...r}))});
  const notify=()=>update(report());
  return {report,stop(){aborted=true;host.interrupt();},async run(worn=false){
    if(running)return;
    running=true;aborted=false;started=new Date().toISOString();ended=null;
    rows=plan.map(([name,id])=>({name,id,status:'pending'}));
    let blocked=false;
    try{
      for(const [i,[,id,fn]] of plan.entries()){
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
          else row.status='passed';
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
