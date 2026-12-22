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
- During the optional worn checks, keep the finger still. The demo waits two seconds between sensors and retries once after three seconds if the ring explicitly reports that it is busy.
- A missing terminal reading fails that check. Verify that temperature still runs after a missing oxygen result if the stop command succeeds and the session remains connected. A failed stop, command timeout or disconnection blocks subsequent checks. These are safety checks for the test sequence.
