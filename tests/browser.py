from pathlib import Path
import os,subprocess
cache=Path(os.environ['CACHE'])
html=Path('demos/react-native/lab.js').read_text()
import json
html=json.loads(html.removeprefix("export default ").rstrip(";"))
stub="""<script>
const fakeState={connected:true,steps:21,battery:87,firmware:'secret_version',details:{}};
window.ReactNativeWebView={postMessage(raw){
if(document.readyState!=='complete')return;
const {id,op,args}=JSON.parse(raw);
if(op==='export'){
if(document.documentElement.scrollWidth>window.innerWidth)throw Error('overflow');const r=JSON.parse(args.report);
if(r.rows.filter(x=>x.status==='passed').length===10&&!args.report.includes('secret_version')&&r.manual[0].status==='passed')document.title='EXPORT_OK';
}
const data={syncHistory:[{timestamp:123}],sleep:[{at:123,asleep:true}],clips:[]};
queueMicrotask(()=>window.receive({id,value:data[op]??fakeState}));
}};
window.addEventListener('load',()=>setTimeout(()=>{
if(document.getElementById('scan').disabled)throw Error('Scan blocked on startup');
window.receive({type:'state',value:fakeState});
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
