const test=require('node:test'),assert=require('node:assert/strict');
const suite=require('../shared/suite.js');
function fixture(custom={},listener){
 const calls=[];
 const status={connected:true,battery:72,steps:0,firmware:'v1',details:{}};
 const data={syncHistory:[{timestamp:1712345678}],sleep:[{at:1712345678000,asleep:true}],clips:[]};
 let reject;
 const run=suite({name:'test',update(){},async call(op,args){
 calls.push(op);
 return custom[op]?custom[op](args):data[op]??status;
 },interrupt(){reject?.(Error('CANCELLED'))},event(){
 return {promise:listener?listener(r=>reject=r):Promise.resolve({completed:true,heartRate:62,oxygen:99,temperature:3620}),cancel(){}};
 }});
 return {run,calls};
}
test('read only, no automatic audio or measurements',async()=>{
 const {run,calls}=fixture();await run.run();
 assert.equal(run.report().rows.filter(x=>x.status==='passed').length,10);
 assert.deepEqual(calls,['state','prepare','state','refresh','state','state','details','syncHistory','sleep','clips']);
 assert.doesNotMatch(JSON.stringify(run.report()),/1712345678|firmware":"v1/);
});
test('wearing test stops every measurement',async()=>{
 const {run,calls}=fixture();await run.run(true);
 assert.equal(calls.filter(c=>c==='stopMeasurement').length,3);
 assert.ok(run.report().rows.every(r=>r.status==='passed'));
});
test('missing pairing blocks dependent checks',async()=>{
 const {run}=fixture({state:()=>({connected:false})});await run.run();
 assert.equal(run.report().rows[2].reason,'SELECT_DEVICE');
 assert.ok(run.report().rows.slice(2).every(x=>x.status==='skipped'));
});
test('reconnect saved device only',async()=>{
 const {run,calls}=fixture({state:()=>({connected:false,savedId:'x'})});
 await run.run();assert.ok(calls.includes('reconnect'));assert.ok(!calls.includes('connect'));
});
test('empty samples are skipped',async()=>{
 const {run}=fixture({sleep:()=>[],syncHistory:()=>[]});await run.run();
 assert.equal(run.report().rows.filter(x=>x.reason==='EMPTY').length,2);
});
test('no further commands after timeout',async()=>{
 const {run,calls}=fixture({syncHistory:()=>{throw Error('TIMEOUT')}});await run.run();
 assert.equal(calls.at(-1),'syncHistory');assert.equal(run.report().rows[7].status,'failed');
});
test('stop and concurrent start',async()=>{
 const {run,calls}=fixture({},set=>new Promise((ok,no)=>set(no)));
 const first=run.run(true);await run.run(true);
 await new Promise(ok=>setImmediate(ok));run.stop();await first;
 assert.equal(calls.filter(c=>c==='measure').length,1);
 assert.equal(calls.at(-1),'stopMeasurement');assert.equal(run.report().rows[10].reason,'CANCELLED');
});
test('invalid battery and SDK error cannot pass',async()=>{
 for(const refresh of [()=>({connected:true,battery:255}),()=>{throw Error('private details')}]){
 const {run}=fixture({refresh});await run.run();assert.equal(run.report().rows[3].status,'failed');
 assert.doesNotMatch(JSON.stringify(run.report()),/private details/);
 }
});
test('measurement event belongs to the current check',async()=>{
 const kinds=['heartRate','spo2','temperature'];
 const run=suite({name:'sim',update(){},interrupt(){},async call(op){
 if(['syncHistory','sleep','clips'].includes(op))return [];
 return {connected:true,battery:50};
 },event(type,accept){
 const kind=kinds.shift();assert.equal(type,'vitals');
 assert.equal(accept({kind:'other',completed:true}),false);
 assert.equal(accept({kind,completed:true}),true);
 return {promise:Promise.resolve({completed:true,heartRate:72,temperature:3600,oxygen:98}),cancel(){}};
 }});
 await run.run(true);assert.equal(kinds.length,0);assert.ok(run.report().rows.slice(10).every(r=>r.status==='passed'));
});

test('busy oxygen retries once and preserves the temperature check',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let count=0;
  const {run,calls}=fixture({},async()=>{
    count++;
    if(count===2)return {worn:'busy',error:'busy'};
    return {completed:true,heartRate:70,oxygen:97,temperature:3600};
  });
  const task=run.run(true);
  for(const delay of [2000,3000,2000]){
    await new Promise(resolve=>setImmediate(resolve));
    t.mock.timers.tick(delay);
  }
  await task;
  assert.equal(calls.filter(c=>c==='stopMeasurement').length,4);
  assert.ok(run.report().rows.slice(10).every(r=>r.status==='passed'));
});
test('missing oxygen is not a pass and does not prevent temperature',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let count=0;
  const {run}=fixture({},async()=>++count===2?{error:'No final reading arrived.'}:{completed:true,heartRate:70,temperature:3600});
  const task=run.run(true);
  for(let i=0;i<2;i++){
    await new Promise(resolve=>setImmediate(resolve));
    t.mock.timers.tick(2000);
  }
  await task;
  assert.equal(run.report().rows[11].reason,'NO_FINAL');
  assert.equal(run.report().rows[12].status,'passed');
});

test('oxygen event timeout continues only after stop and connection check',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  for(const stopFails of [false,true]){
    let count=0;
    const {run,calls}=fixture({stopMeasurement:()=>{
      if(count===2&&stopFails)throw Error('Failed');
    }},async()=>{
      if(++count===2)throw Error('TIMEOUT');
      return {completed:true,heartRate:72,temperature:3600};
    });
    const task=run.run(true);
    for(let i=0;i<2;i++){
      await new Promise(resolve=>setImmediate(resolve));
      t.mock.timers.tick(2000);
    }
    await task;
    const rows=run.report().rows;
    assert.equal(rows[11].reason,stopFails?'STOP_FAILED':'NO_FINAL');
    assert.equal(rows[12].status,stopFails?'skipped':'passed');
    if(!stopFails)assert.deepEqual(calls.slice(-4),['stopMeasurement','state','measure','stopMeasurement']);
  }
});
