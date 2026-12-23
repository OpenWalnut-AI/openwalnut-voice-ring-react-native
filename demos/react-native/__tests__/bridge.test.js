import React from 'react';
import {act, create} from 'react-test-renderer';
import {openRing} from '@walnut/openwalnut-voice-ring';
import App from '../App';

jest.mock('@walnut/openwalnut-voice-ring', () => ({openRing: jest.fn()}));
jest.mock('react-native-webview', () => ({WebView: 'WebView'}));

test('the mounted WebView receives SDK replies and discovery events', async () => {
  const injectJavaScript = jest.fn();
  const call = jest.fn().mockResolvedValue({connected: false});
  const close = jest.fn().mockResolvedValue(undefined);
  openRing.mockResolvedValue({call, close});
  let app;
  await act(async () => {
    app = create(<App />, {
      createNodeMock: node => node.type === 'WebView' ? {injectJavaScript} : null,
    });
  });
  const {onMessage} = app.root.findByType('WebView').props;
  for (const [id, op] of ['stopScan', 'prepare', 'scan'].entries()) {
    const data = JSON.stringify({id: id + 1, op, args: {}});
    await onMessage({nativeEvent: {data}});
    expect(injectJavaScript).toHaveBeenLastCalledWith(
      expect.stringContaining(JSON.stringify({id: id + 1, value: {connected: false}})),
    );
  }
  const found = {type: 'found', value: {name: 'OpenWalnut Voice Ring', id: 'sample'}};
  openRing.mock.calls[0][1](found);
  expect(injectJavaScript).toHaveBeenLastCalledWith(
    expect.stringContaining(JSON.stringify(found)),
  );
  act(() => app.unmount());
});
