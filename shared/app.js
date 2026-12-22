const $=id=>document.getElementById(id);
let seq=0, busy=false, waiter, lastCheck, connected=false, liveMode=null;
const requests=new Map(), manual=[], devices=new Map();
const host=window.HOST;
$('host').textContent=host+' · 0.2.1';
const notice=t=>$('notice').textContent=t;
function call(op,args={}){
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const timer=setTimeout(()=>{requests.delete(id);reject(Error('TIMEOUT'))},op==='syncHistory'||op==='sleep'?95000:45000);
    requests.set(id,(error,data)=>{clearTimeout(timer);error?reject(Error('SDK_ERROR')):resolve(data)});
    const raw=JSON.stringify({id,op,args});
    if(window.IZ16)window.IZ16.postMessage(raw);
    else if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(raw);
    else window.webkit.messageHandlers.IZ16.postMessage(raw);
  });
}
function event(type,accept,ms){
  let done;
  const promise=new Promise((ok,fail)=>{
    const timeout=setTimeout(()=>done(null,'TIMEOUT'),ms);
    done=(v,e)=>{clearTimeout(timeout);waiter=null;e?fail(Error(e)):ok(v)};
    waiter={type,accept,done};
  });
  promise.catch(()=>{});
  return {promise,cancel:()=>done(null,'CANCELLED')};
}
let savedId=null;
function status(s){
  if(typeof s?.connected!=='boolean')return;
  connected=s.connected;
  savedId=s.savedId||null;
  $('saved').hidden=connected||!savedId;
  $('saved').textContent=savedId?'已保存 · IZ16 · '+savedId.slice(-4)+'　点此连接':'';

  $('state').textContent=connected?'IZ16 已连接':s.savedId?'已保存 · 未连接':'等待连接';
  $('info').textContent=connected?'电量 '+(s.battery>100?'充电中':(s.battery??'—')+'%')+'   ·   固件 '+(s.firmware||'—'):'请将戒指放在手机附近';
  if(connected){scanning=false;discovery('');clearDevices()}
  if(!connected){lastCheck=null;waiter?.done(null,'DISCONNECTED');liveMode=null;}
  if(liveMode==='startVoiceRecording'&&!s.recording){liveMode=null;$('live').textContent='录音已停止，请确认结果'}
  locks();
}
window.receive=m=>{
  if(m.id){const cb=requests.get(m.id);requests.delete(m.id);cb?.(m.error,m.value);return}
  const {type,value:v}=m;
  if(type==='state')status(v);
  if(type==='vitals'&&v&&!v.completed&&!v.error)notice('测量中 · '+(v.progress??0)+'%');
  if(type==='found'){
    if(connected||busy&&!scanning||devices.has(v.id))return;
    if(savedId===v.id){discovery('发现已保存的戒指，请点下方设备连接。');return}
    const b=document.createElement('button');
    b.textContent=(v.name||'IZ16')+(v.rssi==null?' · 系统已连接':' · '+v.rssi+' dBm')+' · '+v.id.slice(-4);
    b.onclick=()=>action(()=>connectRing(v.id));
    devices.set(v.id,b);$('devices').append(b);locks();
    discovery('发现 '+devices.size+' 台设备，请点下方设备连接。');
  }
  if(type==='scanError'&&scanning){
    scanning=false;
    discovery('扫描失败，请检查蓝牙权限后重试。');
  }
  if(type==='scanStopped'&&scanning){
    scanning=false;
    if(!devices.size)discovery(savedId?'未发现其他戒指。点击已保存的戒指即可重连。':'未发现 IZ16。请唤醒戒指并靠近手机，断开其他应用或手机的连接后重试。已添加过可直接点重连。');
  }
  if(type==='touch')$('live').textContent='触摸 · '+v.label;
  if(type==='pinch')$('live').textContent='捏合 · '+v.kind;
  if(type==='motion'&&liveMode==='startImu')$('live').textContent='俯仰 '+Math.round(v.pitch)+'° · 横滚 '+Math.round(v.roll)+'°';
  if(type==='levels'&&liveMode==='startVoiceRecording')$('live').textContent='录音中 · '+Math.round(Math.max(0,...v)*100)+'%';
  if(waiter?.type===type&&waiter.accept(v))waiter.done(v);
};
let scanning=false;
function discovery(message){
  $('discovery').textContent=message;
}
async function prepareDiscovery(){
  scanning=false;
  discovery('正在检查蓝牙，请在系统提示中允许访问。');
  try{
    await call('stopScan');
    await call('prepare',{request:true});
    return true;
  }catch{
    discovery('蓝牙未就绪。请开启蓝牙，在系统设置中允许本应用访问蓝牙或附近设备，然后重试。');
    return false;
  }
}
async function connectRing(id){
  scanning=false;
  discovery('正在连接并读取戒指状态…');
  try{
    await call('stopScan');
    const result=id?await call('connect',{id}):await call('reconnect');
    status(result);
    if(!result.connected)throw Error('DISCONNECTED');
    clearDevices();
    discovery('');
    notice('已连接，可以开始检测');
  }catch{
    discovery('连接失败，请断开其他应用与戒指的连接，靠近手机后重新扫描。');
  }
}
function clearDevices(){devices.clear();$('devices').replaceChildren()}
function locks(){
  for(const b of document.querySelectorAll('button'))b.disabled=busy;
  $('run').disabled=busy&&!runner.report().running||!!liveMode;
  $('export').disabled=busy||(!runner.report().ended&&!manual.length)||!!liveMode;
  $('worn').disabled=busy;
  $('yes').disabled=$('no').disabled=busy||!lastCheck||!!liveMode;
  for(const b of $('actions').children)b.disabled=busy||!connected||(liveMode?b.dataset.op!=='stop':b.dataset.op==='stop');
  $('scan').disabled=busy||connected;
  $('reconnect').disabled=busy||connected||!savedId;
  $('saved').disabled=busy||connected;
  $('disconnect').disabled=busy||!connected;
}
async function action(fn){
  if(busy)return;
  busy=true;locks();
  try{await fn()}catch(e){notice(e.message==='TIMEOUT'?'请求超时，请断开后重试':'操作失败，请检查权限、连接和设备状态');$('live').textContent='操作未完成'}
  finally{busy=false;locks()}
}
const labels={pending:'待执行',running:'进行中',passed:'通过',failed:'失败',skipped:'跳过'};
const reasons={STOP_FAILED:'未确认停止，请断开后重试',NOT_WORN:'未检测到佩戴，请调整松紧',CHARGING:'请从充电座取下',BUSY:'戒指仍忙，请稍后重试',NO_FINAL:'未收到最终结果',NO_READING:'无有效读数，请保持静止',SELECT_DEVICE:'请先扫描选择',DEPENDENCY:'前置未通过',NOT_SELECTED:'未选',EMPTY:'无记录',CANCELLED:'已停止',SDK_ERROR:'调用异常',INVALID_RESPONSE:'响应异常',TIMEOUT:'超时',DISCONNECTED:'断开',MEASUREMENT_FAILED:'测量异常'};
function list(target,items,readings){
  $(target).replaceChildren();
  for(const r of items){
    const row=document.createElement('article'), result=document.createElement('em');
    const label=document.createElement('span');
    label.textContent=r.name;
    row.append(label);
    const reading=readings?.get(r.id);
    if(reading&&r.status==='passed'){
      const value=document.createElement('strong');
      value.className='reading';
      value.textContent=reading.value;
      row.append(value);
      if(reading.note){
        const note=document.createElement('small');
        note.textContent=reading.note;
        row.append(note);
      }
    }
    result.className=r.status;result.textContent=r.waiting?'戒指忙，等待重试 '+r.retries+'/6':labels[r.status]+(r.reason?' · '+reasons[r.reason]:'');
    row.append(result);$(target).append(row);
  }
}
const runner=suite({name:host,call,event,interrupt:()=>waiter?.done(null,'CANCELLED'),update:(r,readings)=>{
  list('results',r.rows,readings);
  const n=s=>r.rows.filter(x=>x.status===s).length;
  const done=n('passed')+n('failed')+n('skipped');
  $('fill').style.width=(100*done/r.rows.length)+'%';
  $('count').textContent=done+' / '+r.rows.length;
  $('run').textContent=r.running?'停止测试':'重新测试';
  notice(r.running?'正在检测 · '+(r.rows.find(x=>x.status==='running')?.name||'收尾'):'通过 '+n('passed')+'   失败 '+n('failed')+'   跳过 '+n('skipped'));
  locks();
}});
$('run').onclick=()=>runner.report().running?(runner.stop(),notice('正在停止，等待当前请求结束…')):action(async()=>{
  manual.length=0;lastCheck=null;list('manual',manual);clearDevices();
  await call('stopScan');
  await runner.run($('worn').checked);
});
$('scan').onclick=()=>action(async()=>{
  clearDevices();
  if(!await prepareDiscovery())return;
  scanning=true;
  discovery('正在扫描附近的 IZ16，最长 15 秒…');
  try{await call('scan')}
  catch{scanning=false;discovery('无法开始扫描，请检查蓝牙后重试。')}
});
$('reconnect').onclick=()=>action(async()=>{
  if(await prepareDiscovery())await connectRing();
});
$('saved').onclick=$('reconnect').onclick;
$('disconnect').onclick=()=>action(async()=>{status(await call('disconnect'));lastCheck=null;notice('已断开')});
$('export').onclick=()=>action(async()=>{
  const report=JSON.stringify({...runner.report(),manual,exported:new Date().toISOString()},null,2);
  await call('export',{report});notice('已打开系统导出，请选择保存位置或分享对象');
});
const ends={startTouch:'stopTouch',startPinch:'stopPinch',startImu:'stopImu',startVoiceRecording:'stopVoiceRecording'};
for(const [op,title] of [['startTouch','触摸手势'],['startPinch','捏合'],['startImu','姿态'],['startVoiceRecording','开始录音'],['stop','停止当前测试'],['play','播放最近录音'],['find','查找与震动'],['led','切换指示灯']]){
  const b=document.createElement('button');b.textContent=title;b.dataset.op=op;
  b.onclick=()=>action(async()=>{
    if(op==='startVoiceRecording'&&!$('consent').checked){$('live').textContent='请先勾选录音授权';return}
    if(op!=='stop'){lastCheck=null;$('live').textContent='正在调用…'}
    if(op==='play'){
      const [clip]=await call('clips');if(!clip){$('live').textContent='暂无录音';return}
      await call('togglePlayback',{id:clip.id});
    }else if(op==='stop'){await call(ends[liveMode]);liveMode=null;}
    else{
      const args=op==='startPinch'?{action:'soundCue'}:op==='startVoiceRecording'?{consent:true}:op==='led'?{on:!(await call('state')).led}:{};
      await call(op,args);
      if(ends[op])liveMode=op;
      if(op==='startVoiceRecording')$('consent').checked=false;
    }
    if(op!=='stop'&&connected)lastCheck=title;
    $('live').textContent=liveMode?title+' · 测试中，请操作戒指后停止':'请确认实际效果';
  });
  $('actions').append(b);
}
for(const id of ['yes','no'])$(id).onclick=()=>{
  manual.push({name:lastCheck,status:id==='yes'?'passed':'failed',at:new Date().toISOString()});
  lastCheck=null;list('manual',manual);locks();
};
// The native host requests the initial snapshot after the WebView finishes loading.
locks();
if (window.IZ16) action(async()=>{status(await call('state'));notice('就绪')});
