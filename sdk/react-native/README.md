# OpenWalnut Voice Ring Full for React Native

This package needs the matching Android Maven repository and iOS device frameworks from OpenWalnut Voice Ring Full 0.2.0. Install the native host adapters in the native setup sections in [the API reference](../../docs/api.md) first. This package uses React Native's native-module bridge. It does not use react-native-ble-plx. Do not open the lightweight client at the same time.

1. Install the local tarball with npm. Rebuild native code after installation. Expo Go cannot load the module.
2. On Android copy the two Java files in android/src/main/java into the host Java source tree. Add new ai.walnut.owvrrn.OpenWalnutVoiceRingPackage() to the app's package list. The host must be a LifecycleOwner. Forward permissions and optional shortcut keys to the current OpenWalnutVoiceRingFull module. Alternatively grant BLE permissions in the host first.
3. On iOS add ios/OpenWalnutVoiceRingFull.swift and ios/OpenWalnutVoiceRingFull.m to the app target containing FullRing.swift. The Swift compiler must see the React module. Add the Bluetooth usage description. Enable the legacy bridge or its compatibility layer.
4. Register the listener before discovery. Open only one session and await close before switching accounts.

```ts
import {openRing} from '@walnut/openwalnut-voice-ring';

const candidates = new Map<string, string>();
const ring = await openRing(accountId, e => {
  if (e.type === 'found') candidates.set(e.value.id, e.value.name);
  if (e.type === 'pinch') showGesture(e.value.kind);
  if (e.type === 'state') showRecordingIndicator(e.value.recording);
});
await ring.call('prepare', {request:true});
await ring.scan();
// After the user selects a discovered device
await ring.connect(selectedId);
const samples = await ring.syncHistory();
await ring.startVoiceRecording(userAgreedToRecord);
// On the user's stop action
await ring.stopVoiceRecording();
const clips = await ring.clips();
if (clips.length) await ring.togglePlayback(clips[0].id);
await ring.startPinch({action:'soundCue', sensitivity:'medium'});
// On exit
await ring.stopPinch();
await ring.close();
```

Use call(operation, options) for all other commands. Catch errors and do not log personal readings, paths or recordings. See [the API reference](../../docs/api.md) for event payloads and platform limits. Android system shortcut keys require foreground activity forwarding.
