from pathlib import Path
import os,subprocess
cache=Path(os.environ['CACHE'])
html=Path('demos/react-native/lab.js').read_text()
import json
html=json.loads(html.removeprefix("export default ").rstrip(";"))
stub="""<script>
let attempts=0;
const fakeState={connected:false,steps:21,battery:87,firmware:'secret_version',details:{}};
window.ReactNativeWebView={postMessage(raw){
if(document.readyState!=='complete')return;
const {id,op,args}=JSON.parse(raw);
if(op==='prepare' && ++attempts===1){
  queueMicrotask(()=>window.receive({id,error:true}));
  return;
}
if(op==='scan'){
  if(attempts>2){
    for(let i=0;i<2;i++)window.receive({type:'found',value:{id:'test-device',name:'IZ16',rssi:-50}});
  }
  window.receive({type:'scanStopped'});
}
if(op==='connect' && args.id==='test-device')fakeState.connected=true;
if(op==='export'){
if(document.documentElement.scrollWidth>window.innerWidth)throw Error('overflow');const r=JSON.parse(args.report);
if(r.rows.filter(x=>x.status==='passed').length===10&&!args.report.includes('secret_version')&&r.manual[0].status==='passed')document.title='EXPORT_OK';
}
const data={syncHistory:[{timestamp:123}],sleep:[{at:123,asleep:true}],clips:[]};
queueMicrotask(()=>window.receive({id,value:data[op]??fakeState}));
}};
window.addEventListener('load',()=>setTimeout(async()=>{
if(document.getElementById('scan').disabled)throw Error('Scan blocked on startup');
window.receive({type:'state',value:fakeState});
const pause=()=>new Promise(done=>setTimeout(done,20));
const scan=document.getElementById('scan'), hint=document.getElementById('discovery');
scan.click();await pause();
if(!hint.textContent.includes('蓝牙未就绪'))throw Error('Missing permission guidance');
scan.click();await pause();
if(!hint.textContent.includes('未发现'))throw Error('Missing empty state');
scan.click();await pause();
const matches=document.querySelectorAll('#devices button');
if(matches.length!==1)throw Error('Expected one deduplicated device');
matches[0].click();await pause();
if(!fakeState.connected||document.querySelector('#devices button'))throw Error('Selection failed');
document.getElementById('run').click();
setTimeout(()=>{
document.querySelector('[data-op=find]').click();
setTimeout(()=>{
document.getElementById('yes').click();
document.getElementById('export').click();
},100);
},100);
},100));
</script>"""
page=cache/'test.html'
page.write_text(html.replace('<title>',stub+'<title>'))
for width in [320,393,768]:
 result=subprocess.run([os.environ.get('CHROME','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),'--headless','--disable-background-networking','--disable-gpu','--user-data-dir='+str(cache/'headless'),'--window-size='+str(width)+',852','--virtual-time-budget=2000','--dump-dom',page.as_uri()],capture_output=True,timeout=35)
 assert b'<title>EXPORT_OK</title>' in result.stdout, result.stderr[-500:]
 print(width,'export OK')
