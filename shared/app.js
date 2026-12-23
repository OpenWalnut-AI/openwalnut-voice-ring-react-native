const $=id=>document.getElementById(id);
let seq=0, busy=false, waiter, lastCheck, connected=false, liveMode=null;
const requests=new Map(), manual=[], devices=new Map();
const host=window.HOST;
$('host').textContent=host+' · 0.2.1';
const notice=t=>setLabel($('notice'),t);
function call(op,args={}){
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const timer=setTimeout(()=>{requests.delete(id);reject(Error('TIMEOUT'))},op==='syncHistory'||op==='sleep'?95000:45000);
    requests.set(id,(error,data)=>{clearTimeout(timer);error?reject(Error('SDK_ERROR')):resolve(data)});
    const raw=JSON.stringify({id,op,args});
    if(window.OpenWalnutVoiceRing)window.OpenWalnutVoiceRing.postMessage(raw);
    else if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(raw);
    else window.webkit.messageHandlers.OpenWalnutVoiceRing.postMessage(raw);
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
// Only recordings started here need host playback. Hold shortcuts can play in the SDK.
let capture=null,playing=null,clipLabel='';
function voiceNote(text){setLabel($('voice'),text)}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&capture)capture.autoplay=false;
});
function voiceState(s){
  if(typeof s.recording!=='boolean')return;
  const wasPlaying=playing;
  playing=s.playing||null;
  if(playing)voiceNote(clipLabel+'正在播放');
  else if(wasPlaying&&!s.recording)voiceNote(clipLabel+(/play/i.test(s.voiceMessage||'')?'播放失败，请重试':'播放已结束'));
  if(!capture)return;
  if(!s.connected)capture.autoplay=false;
  if(s.recording){
    capture.started=true;
    if(!capture.stopping)voiceNote(s.hasAudio?'录音中 · 已收到音频':'录音中 · 等待戒指音频');
  }else if(capture.started&&!capture.stopping&&!capture.finishing){
    void finishRecording(capture,s);
  }
}
async function finishRecording(session,state){
  if(session!==capture||session.finishing)return;
  session.finishing=true;
  liveMode=null;
  locks();
  voiceNote('正在确认录音已保存…');
  setLabel($('live'),'');
  let saved=false;
  try{
    const clips=await call('clips');
    const added=clips.filter(c=>c.id&&!session.previous.has(c.id));
    if(added.length!==1){
      voiceNote(!state.connected?'连接已断开，请检查最近录音':
        added.length?'无法确定本次录音，未自动播放':
        /could not save/i.test(state.voiceMessage||'')?'录音保存失败，请检查手机存储空间':'未收到有效音频，未保存或播放。若灯未亮，请到页面顶部「录音恢复」重启戒指');
      return;
    }
    const clip=added[0];
    saved=true;
    const seconds=clip.durationMs>0?' · '+(clip.durationMs/1000).toFixed(1)+' 秒':'';
    clipLabel=(/lost|interrupted/i.test(state.voiceMessage||'')?'已保存部分录音':'已保存')+seconds+' · ';
    voiceNote(clipLabel+'可手动播放');
    if(!session.autoplay||document.hidden||!connected||state.microphoneLive||state.recording)return;
    const current=await call('state');
    if(!session.autoplay||document.hidden||!current.connected||current.recording||current.microphoneLive)return;
    if(current.playing||playing){
      if(current.playing===clip.path)voiceNote(clipLabel+'正在播放');
      return;
    }
    const result=await call('togglePlayback',{id:clip.id});
    voiceState(result);
    if(!result.playing&&/play/i.test(result.voiceMessage||''))voiceNote(clipLabel+'播放失败，可手动重试');
  }catch{
    voiceNote(saved?clipLabel+'无法自动播放，请手动重试':'无法确认保存结果，请检查最近录音');
  }finally{
    capture=null;
    locks();
  }
}
async function startRecording(){
  recoveryMessage="";
  const previous=new Set((await call('clips')).map(c=>c.id));
  const session={previous,autoplay:!document.hidden};
  capture=session;
  clipLabel='';
  $('consent').checked=false;
  voiceNote('正在启动戒指录音…');
  try{
    const s=await call('startVoiceRecording',{consent:true});
    if(capture!==session||session.finishing)return;
    if(!s.recording){await finishRecording(session,s);return}
    liveMode='startVoiceRecording';
    lastCheck='录音与自动回放';
    voiceState(s);
    setLabel($('live'),'说话后点「停止并保存」，最长录制 60 秒。');
  }catch(error){
    capture=null;
    voiceNote('录音启动失败');
    throw error;
  }
}
async function stopRecording(){
  const session=capture;
  if(!session)return;
  session.stopping=true;
  voiceNote('正在停止并保存…');
  try{
    const s=await call('stopVoiceRecording');
    if(!s.recording)await finishRecording(session,s);
    else voiceNote('麦克风仍在录音，请再次停止');
  }finally{session.stopping=false}
}
let savedId=null,recoveryMessage="";
function status(s){
  if(typeof s?.connected!=='boolean')return;
  connected=s.connected;
  savedId=s.savedId||null;
  $('saved').hidden=connected||!savedId;
  setLabel($('saved'),savedId?'已保存 · OpenWalnut Voice Ring · '+savedId.slice(-4)+' · 点此连接':'');

  setLabel($('state'),connected?'OpenWalnut Voice Ring 已连接':s.savedId?'已保存 · 未连接':'等待连接');
  setLabel($('info'),connected?'电量 '+(s.battery>100?'充电中':(s.battery??'—')+'%')+' · 固件 '+(s.firmware||'—'):'请将戒指放在手机附近');
  if(connected){scanning=false;discovery('');clearDevices()}
  if(!connected){lastCheck=null;waiter?.done(null,'DISCONNECTED');liveMode=null;}
  voiceState(s);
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
    const deviceName=document.createTextNode(v.name||'OpenWalnut Voice Ring');
    const signal=document.createElement('span');
    b.append(deviceName,signal);
    setLabel(signal,(v.rssi==null?' · 系统已连接':' · '+v.rssi+' dBm')+' · '+v.id.slice(-4));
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
    if(!devices.size)discovery(savedId?'未发现其他戒指。点击已保存的戒指即可重连。':'未发现 OpenWalnut Voice Ring。请唤醒戒指并靠近手机，断开其他应用或手机的连接后重试。已添加过可直接点重连。');
  }
  if(type==='touch')setLabel($('live'),'触摸 · '+v.label);
  if(type==='pinch')setLabel($('live'),'捏合 · '+v.kind);
  if(type==='motion'&&liveMode==='startImu')setLabel($('live'),'俯仰 '+Math.round(v.pitch)+'° · 横滚 '+Math.round(v.roll)+'°');
  if(type==='levels'&&liveMode==='startVoiceRecording')setLabel($('live'),'录音中 · '+Math.round(Math.max(0,...v)*100)+'%');
  if(waiter?.type===type&&waiter.accept(v))waiter.done(v);
};
setupLanguage();
let scanning=false;
function discovery(message){
  setLabel($('discovery'),message);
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
  $('recover').disabled=busy||!connected||!!liveMode||!!playing||!!capture||!$('allowRecovery').checked;
  setLabel($('recoveryNote'),recoveryMessage||(!connected?'请先连接戒指':busy||liveMode||playing||capture?'请先结束当前操作':$('allowRecovery').checked?'请点击上方恢复按钮':'请先勾选上方重启授权'));
  $('worn').disabled=busy;
  $('yes').disabled=$('no').disabled=busy||!lastCheck||!!liveMode;
  for(const b of $('actions').children){
    const op=b.dataset.op;
    if(op==='play')setLabel(b,playing?'停止播放':'播放最近录音');
    if(op==='stop')setLabel(b,liveMode==='startVoiceRecording'?'停止并保存':'停止当前测试');
    b.disabled=busy||(!connected&&op!=='play')||(liveMode?op!=='stop':op==='stop');
  }
  if(capture?.finishing)for(const b of document.querySelectorAll('button'))b.disabled=true;
  $('scan').disabled=busy||connected;
  $('reconnect').disabled=busy||connected||!savedId;
  $('saved').disabled=busy||connected;
  $('disconnect').disabled=busy||!connected;
}
async function action(fn){
  if(busy||capture?.finishing)return;
  busy=true;locks();
  try{await fn()}catch(e){notice(e.message==='TIMEOUT'?'请求超时，请断开后重试':'操作失败，请检查权限、连接和设备状态');setLabel($('live'),'操作未完成')}
  finally{busy=false;locks()}
}
const labels={pending:'待执行',running:'进行中',passed:'通过',failed:'失败',skipped:'跳过'};
const reasons={STOP_FAILED:'未确认停止，请断开后重试',NOT_WORN:'未检测到佩戴，请调整松紧',CHARGING:'请从充电座取下',BUSY:'戒指仍忙，请稍后重试',NO_FINAL:'未收到最终结果',NO_READING:'无有效读数，请保持静止',SELECT_DEVICE:'请先扫描选择',DEPENDENCY:'前置未通过',NOT_SELECTED:'未选',EMPTY:'无记录',CANCELLED:'已停止',SDK_ERROR:'调用异常',INVALID_RESPONSE:'响应异常',TIMEOUT:'超时',DISCONNECTED:'断开',MEASUREMENT_FAILED:'测量异常'};
function list(target,items,readings){
  $(target).replaceChildren();
  for(const r of items){
    const row=document.createElement('article'), result=document.createElement('em');
    const label=document.createElement('span');
    setLabel(label,r.name);
    row.append(label);
    const reading=readings?.get(r.id);
    if(reading&&r.status==='passed'){
      const value=document.createElement('strong');
      value.className='reading';
      if(r.id==='details'||r.id==='firmware')value.textContent=reading.value;
      else setLabel(value,reading.value);
      row.append(value);
      if(reading.note){
        const note=document.createElement('small');
        setLabel(note,reading.note);
        row.append(note);
      }
    }
    result.className=r.status;setLabel(result,r.waiting?'戒指忙，等待重试 '+r.retries+'/6':labels[r.status]+(r.reason?' · '+reasons[r.reason]:''));
    row.append(result);$(target).append(row);
  }
}
const runner=suite({name:host,call,event,interrupt:()=>waiter?.done(null,'CANCELLED'),update:(r,readings)=>{
  list('results',r.rows,readings);
  const n=s=>r.rows.filter(x=>x.status===s).length;
  const done=n('passed')+n('failed')+n('skipped');
  $('fill').style.width=(100*done/r.rows.length)+'%';
  $('count').textContent=done+' / '+r.rows.length;
  setLabel($('run'),r.running?'停止测试':'重新测试');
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
  discovery('正在扫描附近的 OpenWalnut Voice Ring，最长 15 秒…');
  try{await call('scan')}
  catch{scanning=false;discovery('无法开始扫描，请检查蓝牙后重试。')}
});
$('reconnect').onclick=()=>action(async()=>{
  if(await prepareDiscovery())await connectRing();
});
$('saved').onclick=$('reconnect').onclick;
$('disconnect').onclick=()=>action(async()=>{status(await call('disconnect'));lastCheck=null;notice('已断开')});
$('export').onclick=()=>action(async()=>{
  const snapshot=runner.report();
  const named=row=>({...row,name:translate(row.name)});
  const report=JSON.stringify({...snapshot,rows:snapshot.rows.map(named),manual:manual.map(named),exported:new Date().toISOString()},null,2);
  await call('export',{report});notice('已打开系统导出，请选择保存位置或分享对象');
});
$('allowRecovery').onchange=()=>{recoveryMessage='';locks()};
function recoveryStatus(message){
  recoveryMessage=message;
  setLabel($('recoveryNote'),message);
  voiceNote(message);
}
$('recover').onclick=()=>action(async()=>{
  if(!$('allowRecovery').checked||!connected||capture||liveMode||playing)return;
  $('allowRecovery').checked=false;
  $('consent').checked=false;
  recoveryStatus('正在检查、重启并重连，请勿触碰戒指…');
  try{
    const size=n=>Math.round(n*window.devicePixelRatio);
    const state=await call('recoverRecording',{consent:true,width:size(screen.width),height:size(screen.height)});
    status(state);
    recoveryStatus(state.connected?'已重连，请到下方交互测试授权并手动开始录音':'请重连戒指后再试');
  }catch{
    recoveryStatus('未确认恢复，请检查连接与触摸设置后重试');
  }
});
const ends={startTouch:'stopTouch',startPinch:'stopPinch',startImu:'stopImu',startVoiceRecording:'stopVoiceRecording'};
for(const [op,title] of [['startTouch','触摸手势'],['startPinch','捏合'],['startImu','姿态'],['startVoiceRecording','开始录音'],['stop','停止当前测试'],['play','播放最近录音'],['find','查找与震动'],['led','切换指示灯']]){
  const b=document.createElement('button');setLabel(b,title);b.dataset.op=op;
  b.onclick=()=>action(async()=>{
    if(op==='startVoiceRecording'&&!$('consent').checked){setLabel($('live'),'请先勾选录音授权');return}
    if(op!=='stop'){lastCheck=null;setLabel($('live'),'正在调用…')}
    if(op==='startVoiceRecording')return startRecording();
    if(op==='stop'&&liveMode==='startVoiceRecording')return stopRecording();
    if(op==='play'){
      const clips=await call('clips');
      const clip=playing?clips.find(c=>c.path===playing):clips[0];if(!clip){setLabel($('live'),'暂无录音');return}
      voiceState(await call('togglePlayback',{id:clip.id}));
    }else if(op==='stop'){await call(ends[liveMode]);liveMode=null;}
    else{
      const args=op==='startPinch'?{action:'soundCue'}:op==='led'?{on:!(await call('state')).led}:{};
      await call(op,args);
      if(ends[op])liveMode=op;
    }
    if(op!=='stop'&&connected)lastCheck=title;
    setLabel($('live'),liveMode?title+' · 测试中，请操作戒指后停止':'请确认实际效果');
  });
  $('actions').append(b);
}
for(const id of ['yes','no'])$(id).onclick=()=>{
  manual.push({name:lastCheck,status:id==='yes'?'passed':'failed',at:new Date().toISOString()});
  lastCheck=null;list('manual',manual);locks();
};
// The native host requests the initial snapshot after the WebView finishes loading.
locks();
if (window.OpenWalnutVoiceRing) action(async()=>{status(await call('state'));notice('就绪')});
