from pathlib import Path
import html as markup
import os,subprocess
cache=Path(os.environ['CACHE'])
html=Path('demos/react-native/lab.js').read_text()
import json
html=json.loads(html.removeprefix("export default ").rstrip(";"))
stub="""<script>
let preference='en';
let attempts=0,recoveries=0;
const library=[],played=[];
function audioState(){window.receive({type:'state',value:{...fakeState}})}
function endVoice(id){
  if(id)library.unshift({id,path:id+'.wav',durationMs:3100});
  fakeState.recording=false;
  audioState();audioState();
}
const fakeState={connected:false,steps:21,battery:87,firmware:'secret_version',details:{name:"OpenWalnut Voice Ring",hardware:"HW-02",interval:300}};
window.ReactNativeWebView={postMessage(raw){
if(document.readyState!=='complete')return;
const {id,op,args}=JSON.parse(raw);
if(op==='demoLanguage'){
 if(args.language)preference=args.language;
 queueMicrotask(()=>window.receive({id,value:preference}));
 return;
}
if(op==='prepare' && ++attempts===1){
  queueMicrotask(()=>window.receive({id,error:true}));
  return;
}
if(op==='scan'){
  if(attempts>2){
    for(let i=0;i<2;i++)window.receive({type:'found',value:{id:'test-device',name:'OpenWalnut Voice Ring',rssi:-50}});
  }
  window.receive({type:'scanStopped'});
}
if(op==='connect' && args.id==='test-device')fakeState.connected=true;
if(op==='reconnect')fakeState.connected=true;
if(op==='recoverRecording'&&args.consent&&args.width>0&&args.height>0)recoveries++;
if(op==='startVoiceRecording'){
 if(!args.consent)throw Error('No consent');
 fakeState.recording=true;audioState();
}
if(op==='stopVoiceRecording')endVoice('manual');
if(op==='togglePlayback'){
 played.push(args.id);
 fakeState.playing=args.id+'.wav';audioState();
}
if(op==='measure'){
 const kind=args.kind;
 queueMicrotask(()=>window.receive({type:'vitals',value:{kind,completed:true,oxygen:98,heartRate:73,temperature:3658}}));
}
if(op==='export'){
if(preference==='en'){
 if(/[一-龥]/.test(args.report)||!args.report.includes('Find and vibrate'))throw Error('Report language');
 window.englishReport=true;
}else{
 if(!window.englishReport||!args.report.includes('查找与震动'))throw Error('Chinese report');
const content=document.getElementById('results').textContent;
for(const text of ['87%','secret_version','21 步','HW-02','300 秒','1 个采样点','睡眠中','0 条','98%','73 bpm','36.58 °C']){
 if(!content.includes(text)||args.report.includes(text))throw Error('Invalid display or export: '+text);
}
if(document.documentElement.scrollWidth>window.innerWidth)throw Error('overflow');const r=JSON.parse(args.report);
if(r.rows.filter(x=>x.status==='passed').length===13&&!args.report.includes('secret_version')&&r.manual[0].status==='passed')parent.document.title='EXPORT_OK';
}
}
const data={syncHistory:[{timestamp:123}],sleep:[{at:123,asleep:true}],clips:library};
queueMicrotask(()=>window.receive({id,value:data[op]??fakeState}));
}};
window.addEventListener('load',()=>setTimeout(async()=>{
if(document.getElementById('scan').disabled)throw Error('Scan blocked on startup');
window.receive({type:'state',value:fakeState});
const pause=()=>new Promise(done=>setTimeout(done,20));
const scan=document.getElementById('scan'), hint=document.getElementById('discovery');
const picker=document.getElementById('language');
function choose(language){
 picker.value=language;picker.dispatchEvent(new Event('change'));
 if(preference!==language)throw Error('Preference not saved');
}
function checkEnglish(){
 if(picker.value!=='en'||document.documentElement.lang!=='en'||scan.textContent!=='Scan')throw Error('English expected');
 if(/[一-龥]/.test([...document.querySelectorAll('section')].map(x=>x.innerText).join('')))throw Error('Missing English text');
 if(document.documentElement.scrollWidth>innerWidth)throw Error('English overflow');
}
checkEnglish();
scan.click();await pause();
if(!hint.textContent.includes('Bluetooth unavailable'))throw Error('Missing English guidance');
choose('zh');
if(!hint.textContent.includes('蓝牙未就绪'))throw Error('Missing permission guidance');
scan.click();await pause();
if(!hint.textContent.includes('未发现'))throw Error('Missing empty state');
scan.click();await pause();
const matches=document.querySelectorAll('#devices button');
if(matches.length!==1)throw Error('Expected one deduplicated device');
matches[0].click();await pause();
if(!fakeState.connected||document.querySelector('#devices button'))throw Error('Selection failed');
fakeState.connected=false;
fakeState.savedId='saved-device';
window.receive({type:'state',value:fakeState});
const saved=document.getElementById('saved');
if(saved.hidden||saved.disabled)throw Error('Missing saved ring');
saved.click();await pause();
if(!fakeState.connected||!saved.hidden)throw Error('Reconnect failed');
document.getElementById('worn').checked=true;
document.getElementById('run').click();
choose('en');checkEnglish();
await new Promise(done=>setTimeout(done,4150));
checkEnglish();
const readings=document.getElementById('results').textContent;
for(const part of ['21 steps','300 s','1 sample','Asleep','0 records','73 bpm']){
 if(!readings.includes(part))throw Error('Missing reading '+part);
}
choose('zh');
library.push({id:'old',path:'old.wav'});
const startVoice=async()=>{
 document.getElementById('consent').checked=true;
 document.querySelector('[data-op=startVoiceRecording]').click();await pause();
 if(!fakeState.recording)throw Error('Not recording');
 choose('en');checkEnglish();
 if(document.querySelector('[data-op=stop]').textContent!=='Stop and save')throw Error('Lost recording');
 choose('zh');
};
await startVoice();
document.querySelector('[data-op=stop]').click();await pause();
if(played.join()!=='manual'||!document.getElementById('voice').textContent.includes('3.1 秒'))throw Error('Manual stop');
fakeState.playing=null;audioState();
await startVoice();endVoice('timer');await pause();
if(played.join()!=='manual,timer')throw Error('Automatic stop');
fakeState.playing=null;audioState();
await startVoice();endVoice(null);await pause();
if(played.length!==2||!document.getElementById('voice').textContent.includes('未保存'))throw Error('Played old file');
const recover=document.getElementById('recover');
if(!recover.disabled||recoveries)throw Error('Unexpected recovery');
document.getElementById('allowRecovery').click();
recover.click();await pause();
if(recoveries!==1||!recover.disabled||fakeState.recording||played.length!==2)throw Error('Manual recovery');
setTimeout(()=>{
document.querySelector('[data-op=find]').click();
setTimeout(()=>{
document.getElementById('yes').click();
choose('en');checkEnglish();
document.getElementById('export').click();
setTimeout(()=>{choose('zh');document.getElementById('export').click()},50);
},100);
},100);
},100));
</script>"""
page=cache/'test.html'
page.write_text(html.replace('<title>',stub+'<title>'))
for width in [320,393,768]:
 viewport=cache/'viewport.html'
 content=page.read_text().replace("if(document.documentElement.scrollWidth",f"if(window.innerWidth!=={width})throw Error('width');if(document.documentElement.scrollWidth")
 viewport.write_text(f'<title>WAIT</title><iframe width="{width}" height="1850" style="border:0" srcdoc="{markup.escape(content,quote=True)}"></iframe>')
 result=subprocess.run([os.environ.get('CHROME','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),'--headless','--disable-background-networking','--disable-gpu','--user-data-dir='+str(cache/'headless'),'--window-size='+str(width)+',852','--virtual-time-budget=6500','--dump-dom',viewport.as_uri()],capture_output=True,timeout=35)
 assert b'<title>EXPORT_OK</title>' in result.stdout, result.stderr[-500:]
 print(width,'export OK')
