const english=new Map([
  ["设备连接", "Device connection"],
  ["等待连接", "Not connected"],
  ["请将戒指放在手机附近", "Keep the ring near your phone."],
  ["扫描设备", "Scan"],
  ["重连", "Reconnect"],
  ["断开", "Disconnect"],
  ["录音恢复", "Recording recovery"],
  ["若录音灯不亮，请松开触摸面。恢复时戒指会重启并重连，保留数据，原触摸模式将改为长按录音。恢复期间请勿触碰戒指。", "If the recording light stays off, release the touch surface. Recovery restarts and reconnects the ring, keeps your data and switches touch mode to hold-to-record. Avoid touching the ring until it reconnects."],
  ["同意重启戒指并启用长按录音", "Restart the ring and enable hold-to-record"],
  ["恢复录音功能", "Restore recording"],
  ["自动检测", "Automatic checks"],
  ["基础 10 项", "10 core checks"],
  ["首次使用请先扫描并选择戒指。读数只在本页显示，导出报告不含读数。", "Scan and select your ring before the first test. Readings appear only here and are excluded from reports."],
  ["已佩戴，增加心率、血氧、温度测试", "I’m wearing the ring. Include heart rate, blood oxygen and temperature."],
  ["一键测试", "Run tests"],
  ["导出报告", "Export report"],
  ["就绪", "Ready"],
  ["交互测试", "Manual checks"],
  ["操作后核对实际效果，再标记结果。录音结束后自动保存在本机，前台自动回放一次。", "Check each action before marking the result. Recordings save on this phone and play once if the app stays open."],
  ["同意本次录音并保存到本机", "I agree to record and save this clip on my phone"],
  ["确认通过", "Mark passed"],
  ["标记失败", "Mark failed"],
  ["正在播放", "Playing"],
  ["播放失败，请重试", "Playback failed. Try again."],
  ["播放已结束", "Playback ended"],
  ["录音中 · 已收到音频", "Recording · Receiving audio"],
  ["录音中 · 等待戒指音频", "Recording · Waiting for audio"],
  ["正在确认录音已保存…", "Checking saved recording…"],
  ["连接已断开，请检查最近录音", "Disconnected. Check the latest recording."],
  ["无法确定本次录音，未自动播放", "Could not identify the new recording. Autoplay skipped."],
  ["录音保存失败，请检查手机存储空间", "Could not save. Check available storage."],
  ["未收到有效音频，未保存或播放。若灯未亮，请到页面顶部「录音恢复」重启戒指", "No audio received. Nothing was saved or played. If the light stayed off, use Recording recovery at the top."],
  ["秒", "s"],
  ["已保存部分录音", "Partial recording saved"],
  ["已保存", "Saved"],
  ["可手动播放", "Ready to play"],
  ["播放失败，可手动重试", "Playback failed. Tap Play latest to retry."],
  ["无法自动播放，请手动重试", "Autoplay failed. Tap Play latest to retry."],
  ["无法确认保存结果，请检查最近录音", "Could not confirm saving. Check the latest recording."],
  ["正在启动戒指录音…", "Starting recording…"],
  ["录音与自动回放", "Recording and autoplay"],
  ["说话后点「停止并保存」，最长录制 60 秒。", "Speak, then tap Stop and save. Maximum duration is 60 seconds."],
  ["录音启动失败", "Could not start recording"],
  ["正在停止并保存…", "Stopping and saving…"],
  ["麦克风仍在录音，请再次停止", "Still recording. Tap Stop again."],
  ["点此连接", "Tap to connect"],
  ["OpenWalnut Voice Ring 已连接", "OpenWalnut Voice Ring connected"],
  ["已保存 · 未连接", "Saved · Disconnected"],
  ["电量", "Battery"],
  ["充电中", "Charging"],
  ["固件", "Firmware"],
  ["测量中", "Measuring"],
  ["发现已保存的戒指，请点下方设备连接。", "Saved ring found. Tap it below to connect."],
  ["系统已连接", "Connected to phone"],
  ["发现", "Devices found"],
  ["台设备，请点下方设备连接。", "· Tap a device to connect."],
  ["扫描失败，请检查蓝牙权限后重试。", "Scan failed. Check Bluetooth permissions and try again."],
  ["未发现其他戒指。点击已保存的戒指即可重连。", "No other rings found. Tap your saved ring to reconnect."],
  ["未发现 OpenWalnut Voice Ring。请唤醒戒指并靠近手机，断开其他应用或手机的连接后重试。已添加过可直接点重连。", "No OpenWalnut Voice Ring found. Wake the ring, move it closer and disconnect it from other apps or phones. For a saved ring, tap Reconnect."],
  ["触摸", "Touch"],
  ["捏合", "Pinch"],
  ["俯仰", "Pitch"],
  ["横滚", "Roll"],
  ["录音中", "Recording"],
  ["正在检查蓝牙，请在系统提示中允许访问。", "Checking Bluetooth. Allow access when prompted."],
  ["蓝牙未就绪。请开启蓝牙，在系统设置中允许本应用访问蓝牙或附近设备，然后重试。", "Bluetooth unavailable. Turn on Bluetooth and allow Bluetooth or Nearby devices access in Settings, then retry."],
  ["正在连接并读取戒指状态…", "Connecting and checking ring status…"],
  ["已连接，可以开始检测", "Connected. Ready to test."],
  ["连接失败，请断开其他应用与戒指的连接，靠近手机后重新扫描。", "Connection failed. Disconnect the ring from other apps and scan again nearby."],
  ["请先连接戒指", "Connect your ring first."],
  ["请先结束当前操作", "Finish the current action first."],
  ["请点击上方恢复按钮", "Tap Restore recording above."],
  ["请先勾选上方重启授权", "Check the box above to allow a restart."],
  ["停止播放", "Stop playback"],
  ["播放最近录音", "Play latest"],
  ["停止并保存", "Stop and save"],
  ["停止当前测试", "Stop action"],
  ["请求超时，请断开后重试", "Request timed out. Disconnect and retry."],
  ["操作失败，请检查权限、连接和设备状态", "Action failed. Check permissions, connection and ring status."],
  ["操作未完成", "Action incomplete"],
  ["待执行", "Pending"],
  ["进行中", "Running"],
  ["通过", "Passed"],
  ["失败", "Failed"],
  ["跳过", "Skipped"],
  ["未确认停止，请断开后重试", "Stop not confirmed. Disconnect and retry."],
  ["未检测到佩戴，请调整松紧", "Adjust the fit of the ring"],
  ["请从充电座取下", "Remove from charger"],
  ["戒指仍忙，请稍后重试", "Ring busy. Try again later."],
  ["未收到最终结果", "No final result"],
  ["无有效读数，请保持静止", "No reading. Hold still."],
  ["请先扫描选择", "Scan and select a ring"],
  ["前置未通过", "Prerequisite failed"],
  ["未选", "Not selected"],
  ["无记录", "No records"],
  ["已停止", "Stopped"],
  ["调用异常", "SDK error"],
  ["响应异常", "Invalid response"],
  ["超时", "Timed out"],
  ["测量异常", "Measurement failed"],
  ["戒指忙，等待重试", "Ring busy · Retry"],
  ["停止测试", "Stop tests"],
  ["重新测试", "Run again"],
  ["正在检测", "Testing"],
  ["收尾", "Finishing"],
  ["正在停止，等待当前请求结束…", "Stopping after the current request…"],
  ["正在扫描附近的 OpenWalnut Voice Ring，最长 15 秒…", "Scanning for OpenWalnut Voice Ring devices for up to 15 seconds…"],
  ["无法开始扫描，请检查蓝牙后重试。", "Could not scan. Check Bluetooth and try again."],
  ["已断开", "Disconnected"],
  ["已打开系统导出，请选择保存位置或分享对象", "Choose where to save or share the report."],
  ["正在检查、重启并重连，请勿触碰戒指…", "Checking, restarting and reconnecting. Do not touch the ring…"],
  ["已重连，请到下方交互测试授权并手动开始录音", "Reconnected. Give consent and start recording under Manual checks."],
  ["请重连戒指后再试", "Reconnect the ring and retry."],
  ["未确认恢复，请检查连接与触摸设置后重试", "Recovery unconfirmed. Check connection and touch settings."],
  ["触摸手势", "Touch gestures"],
  ["姿态", "Orientation"],
  ["开始录音", "Start recording"],
  ["查找与震动", "Find and vibrate"],
  ["切换指示灯", "Toggle LED"],
  ["请先勾选录音授权", "Allow recording first."],
  ["正在调用…", "Starting…"],
  ["暂无录音", "No recordings"],
  ["测试中，请操作戒指后停止", "Active. Try it on the ring, then tap Stop action."],
  ["请确认实际效果", "Check the result on your device."],
  ["初始化", "Setup"],
  ["蓝牙权限", "Bluetooth access"],
  ["电量读取", "Battery"],
  ["已充满", "Fully charged"],
  ["固件版本", "Firmware"],
  ["步数读取", "Steps"],
  ["步", "steps"],
  ["设备信息", "Device info"],
  ["硬件", "Hardware"],
  ["定时测量关闭", "Monitoring off"],
  ["测量间隔", "Interval"],
  ["历史同步", "History sync"],
  ["条", "records"],
  ["最近", "Latest"],
  ["睡眠记录", "Sleep"],
  ["个采样点", "samples"],
  ["睡眠中", "Asleep"],
  ["清醒", "Awake"],
  ["录音列表", "Recordings"],
  ["血氧", "Blood oxygen"],
  ["心率", "Heart rate"],
  ["温度", "Temperature"],
  ["语言设置未保存", "Language preference could not be saved."],
]);
let locale='en';
const originals=new WeakMap();

// Translate full messages first. Composed statuses also contain counts, units and timestamps.
function translate(value){
  if(locale==='zh'||!value)return value;
  if(english.has(value))return english.get(value);
  return value.split(/(\s+·\s+|\s{3})/).map(part=>{
    if(english.has(part))return english.get(part);
    if(part==='1 条')return '1 record';
    if(part==='1 个采样点')return '1 sample';
    if(part==='1 步')return '1 step';
    return part.split(/(\s+)/).map(word=>english.get(word)??word).join('');
  }).join('');
}
function setLabel(node,value){
  originals.set(node,value);
  node.dataset.localized='';
  node.textContent=translate(value);
}
function changeLanguage(language){
  locale=language==='zh'?'zh':'en';
  document.documentElement.lang=locale==='zh'?'zh-CN':'en';
  $('language').value=locale;
  $('language').setAttribute('aria-label',locale==='zh'?'界面语言':'Language');
  document.querySelectorAll('[data-localized]').forEach(node=>{
    node.textContent=translate(originals.get(node));
  });
}
function setupLanguage(){
  document.querySelectorAll('[data-zh]').forEach(node=>setLabel(node,node.dataset.zh));
  const picker=$('language');
  let changed=false;
  picker.onchange=()=>{
    changed=true;
    changeLanguage(picker.value);
    call('demoLanguage',{language:locale}).catch(()=>notice('语言设置未保存'));
  };
  changeLanguage('en');
  call('demoLanguage').then(saved=>{if(!changed)changeLanguage(saved)}).catch(()=>{});
}
