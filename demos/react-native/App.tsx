import React, {useEffect, useRef, useState} from 'react';
import {SafeAreaView, Text, NativeModules} from 'react-native';
import {WebView} from 'react-native-webview';
import {openRing, FullRing} from '@walnut/openwalnut-voice-ring';
// @ts-ignore Generated from the shared local test suite.
import html from './lab';
const source = {html};
export default function App() {
  const browser = useRef<WebView>(null);
  const [session,setSession]=useState<FullRing>();
  const [failed,setFailed]=useState(false);
  function send(data:unknown){
    browser.current?.injectJavaScript('window.receive && window.receive('+JSON.stringify(data)+');true;');
  }
  useEffect(()=>{
    let active=true;
    const opening=openRing('lab',send);
    opening.then(s=>{if(active)setSession(s);},()=>setFailed(true));
    return ()=>{active=false;opening.then(s=>s.close()).catch(()=>{});};
  },[]);
  async function handle(raw:string){
    const {id,op,args}=JSON.parse(raw);
    try{
      if(op==='demoLanguage'){
        const value=await NativeModules.LabReport.language(args.language??'');
        send({id,value});
        return;
      }
      const value=op==='export'?await NativeModules.LabReport.save(args.report):await session!.call(op,args);
      send({id,value});
    }catch{send({id,error:true});}
  }
  return <SafeAreaView style={{flex:1}}>
    {session?<WebView ref={browser} source={source} originWhitelist={['*']} allowFileAccess={false}
      onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url.startsWith('data:')}
      onLoadEnd={() => {
        session.call('state').then(
          value => send({type: 'state', value}),
          () => send({type: 'scanError'}),
        );
      }}
      onMessage={e=>handle(e.nativeEvent.data)} />:
      <Text>{failed?'SDK initialization failed':'Opening OpenWalnut Voice Ring…'}</Text>}
  </SafeAreaView>;
}
