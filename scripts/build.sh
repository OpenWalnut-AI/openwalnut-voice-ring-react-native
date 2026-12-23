#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
source ./env.sh
python3 scripts/render.py
mkdir -p "$LAB/artifacts"
target=${1:-all}
case "$target" in
  test)
    node --test tests/suite.test.js | tee reports/node-tests.txt
    python3 tests/browser.py | tee reports/browser-tests.txt
    cd demos/react-native
    if [[ ! -x node_modules/.bin/jest ]]; then npm ci --no-audit --no-fund; fi
    node_modules/.bin/jest --runInBand --watchman=false __tests__/bridge.test.js ;;
  rn-android|rn-ios)
    cd demos/react-native
    if [[ ! -d node_modules/@walnut/openwalnut-voice-ring ]]; then npm ci --no-audit --no-fund; fi
    node_modules/.bin/tsc --noEmit
    if [[ $target == rn-android ]]; then
      cd android
      ./gradlew :app:assembleDebug --max-workers=4
      cp app/build/outputs/apk/debug/app-debug.apk "$LAB/artifacts/OpenWalnutVoiceRing-RN.apk"
    else
      cd ios
      pod install
      xcodebuild -workspace HelloWorld.xcworkspace -scheme HelloWorld -configuration Release -destination 'generic/platform=iOS' -sdk iphoneos -derivedDataPath "$CACHE/rn-ios" CODE_SIGNING_ALLOWED=NO -jobs 6
    fi ;;
  all)
    for platform in test rn-android rn-ios; do
      "$LAB/scripts/build.sh" "$platform"
    done ;;
  *) echo 'Choose test, rn-android rn-ios or all'; exit 2 ;;
esac
