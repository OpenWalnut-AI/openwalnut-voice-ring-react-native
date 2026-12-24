# OpenWalnut Voice Ring SDK for React Native

[Feature guide](docs/features.md) · [Integration examples](docs/api.md#integration-examples)

The demo starts in English. Use the header menu to switch between English and Simplified Chinese without disconnecting the ring or restarting tests. Each app remembers its own language. Exported check names follow the current language. IDs and status codes stay unchanged.

[English API reference](docs/api.md) · [Device checklist](docs/device-checklist.md) · [Demo](demos/react-native)

Integrate the protected SDK from `sdk/` to connect an OpenWalnut Voice Ring, read health history, record audio and process touch and motion gestures. The compiled core protects protocol source during distribution. It does not encrypt BLE traffic.

## Build and test

Run from the repository root on macOS. Install Python 3, Node 24 and Google Chrome for the automated suite. Use Node 24 and npm with JDK 17 and Android SDK 36 or Xcode and CocoaPods. The debug APK is in `artifacts/OpenWalnutVoiceRing-RN.apk`. Open `demos/react-native/ios/HelloWorld.xcworkspace` for signing. The Android APK includes its JavaScript bundle and can run without Metro. The iOS device build is unsigned. Select a signing team and unique bundle ID in Xcode before installing on an iPhone.

```sh
./scripts/build.sh test
./scripts/build.sh rn-android
./scripts/build.sh rn-ios
```

Run `./scripts/build.sh all` for the tests and all device builds. Browser checks use simulated responses. See `reports/` for test output. Keep the checkout on an external drive for local build outputs and caches. Set GRADLE_USER_HOME and PUB_CACHE separately when applicable.

## Test with a ring

Disconnect other clients, grant Bluetooth access, scan and select your ring. Run the one-click suite and export its JSON report. Follow the device checklist for measurements, recording and physical gestures. Keep exported reports private. To compare runs, save the files under `reports/` and run `python3 scripts/compare.py reports/*.json`.

## Upgrading

Install `@walnut/openwalnut-voice-ring` and register the `OpenWalnutVoiceRingFull` native module. Replace the SDK and its host bindings together, then rebuild the app. Keep the same application ID and account ID to retain saved connections and recordings. Existing factory Bluetooth names remain discoverable. The SDK does not change the name stored on the device.
