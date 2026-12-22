# Device acceptance

Repeat for Android native, iOS native, Flutter Android, Flutter iOS, React Native Android and React Native iOS. Use the same ring and only one app at a time.

- Deny Bluetooth, retry after granting permission and check that the device list is usable.
- Check the selected device, battery and firmware. Disconnect and run the suite to exercise saved pairing.
- Compare history coverage and sleep availability with the same time window. An empty history is not proof of missing firmware support.
- Wear the ring, enable the optional checks and observe all three measurements. Stop during a check, then run again. A write acknowledgement alone cannot pass.
- Trigger touch and pinch. Check motion with the hand tilted. Stop each stream and check that events stop.
- After consent, speak a short phrase, stop recording and play the clip. Confirm sound quality manually. Local clips remain on the test phone.
- Check the LED and vibration where supported. Restore the previous LED state.
- Turn Bluetooth off during sync. Check failures or skips, then reconnect.
- Export JSON, cancel one export, retry and open the saved file. Check host, check results, manual items and absence of personal data. Save the file before switching apps.

## Discovery and measurement recovery

- Check the connection card while granting Bluetooth access. If the list stays empty after 15 seconds, wake the ring, disconnect other clients and retry. Use Reconnect for a previously selected device.
- During the optional worn checks, keep the finger still. The demo checks oxygen (30 s), heart rate (30 s) and temperature (10 s) before history and sleep downloads. It waits two seconds before oxygen and temperature. Only an explicit busy response triggers retries, up to six at 5.5-second intervals. Stop cancels a pending retry.
- A missing terminal reading fails that check. Verify that temperature still runs after a missing oxygen result if the stop command succeeds and the session remains connected. A failed stop, command timeout or disconnection blocks subsequent checks. These are safety checks for the test sequence.

## On-screen results

Check that passed rows show battery or charging state, firmware, steps, device details, record counts and the latest sample time when available. Oxygen is a percentage, heart rate is in bpm and temperature is in degrees Celsius. Sleep counts represent samples, not nights or scores. A new run clears previous values. JSON reports deliberately omit these readings.

## Recording and playback

- After granting consent, speak for five seconds and stop. Check the saved duration and listen for exactly one automatic replay of the new phrase. Verify the manual replay and stop controls.
- Let a second recording reach its time limit. Confirm that the new clip plays once. Check that an empty recording never replays a previous clip.
- Background the app during recording. Check for a saved partial clip without automatic playback. Do not attach recordings to the exported test report.

If the recording light stays off and no audio arrives, use the recording recovery panel below the connection status. Recovery requires separate consent. It reads capabilities with `readHid` and uses `resetHold` to restart and reconnect the ring without erasing data, replacing the current touch mode with hold-to-record. Keep fingers off the touch surface until reconnection. Start a new recording manually to verify audio. If interrupted, check the connection and touch mode before retrying.
