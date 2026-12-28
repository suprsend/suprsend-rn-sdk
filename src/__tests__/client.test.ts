import { DeviceEventEmitter, Platform } from 'react-native';

import NativeSuprSend from '../NativeSuprSendReactNative';
import SuprSend from '../index';
import { SDK_NAME, SDK_VERSION } from '../version';

jest.mock('../NativeSuprSendReactNative', () => ({
  __esModule: true,
  default: {
    invoke: jest.fn(),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

const invoke = NativeSuprSend!.invoke as jest.Mock;

// What the mocked native module replies with, per method.
let replies: Record<string, unknown> = {};
// Runs inside the mocked native `reset`, before it replies.
let duringReset: (() => Promise<void>) | undefined;

const calls = (method: string) =>
  invoke.mock.calls.filter(([name]) => name === method).map(([, args]) => args);

const flush = () =>
  new Promise<void>((resolve) => setImmediate(() => resolve()));

// A JWT whose payload is `payload`; the header and signature aren't checked.
const jwt = (payload: object) => {
  const part = (json: object) =>
    Buffer.from(JSON.stringify(json)).toString('base64url');
  return `${part({ alg: 'ES256' })}.${part(payload)}.signature`;
};

// Sends the native "give me a new token" request and returns JavaScript's answer.
const refreshFromNative = async (oldUserToken: string) => {
  DeviceEventEmitter.emit('SuprSendRefreshUserToken', {
    requestId: 'request-1',
    oldUserToken,
  });
  await flush();
  return calls('refreshUserTokenResult').pop();
};

let consoleError: jest.SpyInstance;

beforeEach(async () => {
  replies = {};
  duringReset = undefined;
  invoke.mockImplementation(async (method: string) => {
    if (method === 'reset') {
      await duringReset?.();
    }
    const reply = replies[method];
    if (reply instanceof Error) {
      throw reply;
    }
    return reply ?? {};
  });
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  // Start listening to native events, and drop the callback a previous test left behind.
  SuprSend.configure('pk');
  await SuprSend.reset();
  invoke.mockClear();
  consoleError.mockClear();
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('configure', () => {
  test('an empty public key throws without calling native', async () => {
    expect(() => SuprSend.configure('')).toThrow('publicKey');
    expect(() => SuprSend.configure('   ')).toThrow('publicKey');
    await flush();
    expect(invoke).not.toHaveBeenCalled();
  });

  test('sends configure with the SDK name and version', async () => {
    SuprSend.configure('pk', {
      host: 'https://h',
      appName: 'App',
      appVersion: '1.0',
    });
    await flush();

    expect(calls('configure')).toEqual([
      {
        publicKey: 'pk',
        host: 'https://h',
        appName: 'App',
        appVersion: '1.0',
        sdkName: SDK_NAME,
        sdkVersion: SDK_VERSION,
        langVersion: expect.stringMatching(/^\d+\.\d+\.\d+$/),
      },
    ]);
    expect(consoleError).not.toHaveBeenCalled();
  });

  test('a native configure failure is logged, not thrown', async () => {
    replies.configure = new Error('boom');
    SuprSend.configure('pk');
    await flush();

    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});

describe('identify', () => {
  test('sends its arguments', async () => {
    replies.identify = { status: 'success', statusCode: 202 };
    const response = await SuprSend.identify('u1', {
      userToken: 'token',
      tenantId: 'acme',
    });
    await SuprSend.identify('u2', { refreshUserToken: async () => 'new' });

    expect(response).toEqual({ status: 'success', statusCode: 202 });
    expect(calls('identify')).toEqual([
      {
        distinctId: 'u1',
        userToken: 'token',
        tenantId: 'acme',
        hasRefreshUserToken: false,
      },
      {
        distinctId: 'u2',
        userToken: null,
        tenantId: null,
        hasRefreshUserToken: true,
      },
    ]);
  });

  test('a native error becomes an error response', async () => {
    replies.identify = {
      status: 'error',
      statusCode: 401,
      errorType: 'TOKEN_INVALID',
      errorMessage: 'bad token',
    };

    expect(await SuprSend.identify('u1')).toEqual({
      status: 'error',
      statusCode: 401,
      error: { type: 'TOKEN_INVALID', message: 'bad token' },
    });
  });

  test('a native call that rejects becomes an error response', async () => {
    replies.identify = new Error('bridge is gone');

    expect(await SuprSend.identify('u1')).toEqual({
      status: 'error',
      error: { type: 'UNKNOWN_ERROR', message: 'bridge is gone' },
    });
  });
});

describe('refreshUserToken from native', () => {
  test('calls the callback with the token and its payload', async () => {
    const refreshUserToken = jest.fn(async () => 'new-token');
    await SuprSend.identify('u1', { refreshUserToken });
    const oldToken = jwt({ sub: 'u1', name: 'Zoë', exp: 1 });

    expect(await refreshFromNative(oldToken)).toEqual({
      requestId: 'request-1',
      token: 'new-token',
    });
    expect(refreshUserToken).toHaveBeenCalledWith(oldToken, {
      sub: 'u1',
      name: 'Zoë',
      exp: 1,
    });
  });

  test('a token that is not a JWT gives an empty payload', async () => {
    const refreshUserToken = jest.fn(async () => 'new-token');
    await SuprSend.identify('u1', { refreshUserToken });

    await refreshFromNative('not-a-jwt');

    expect(refreshUserToken).toHaveBeenCalledWith('not-a-jwt', {});
  });

  test('a callback that throws answers null and is logged', async () => {
    await SuprSend.identify('u1', {
      refreshUserToken: async () => {
        throw new Error('backend down');
      },
    });

    expect(await refreshFromNative('t')).toEqual({
      requestId: 'request-1',
      token: null,
    });
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  test('without a callback it answers null', async () => {
    await SuprSend.identify('u1');

    expect(await refreshFromNative('t')).toEqual({
      requestId: 'request-1',
      token: null,
    });
  });

  test('reset forgets the callback', async () => {
    const refreshUserToken = jest.fn(async () => 'new-token');
    await SuprSend.identify('u1', { refreshUserToken });
    await SuprSend.reset();

    expect((await refreshFromNative('t'))?.token).toBeNull();
    expect(refreshUserToken).not.toHaveBeenCalled();
  });

  test('reset still answers a refresh asked for during the logout', async () => {
    await SuprSend.identify('u1', {
      refreshUserToken: async () => 'new-token',
    });
    let answer: unknown;
    duringReset = async () => {
      answer = await refreshFromNative('t');
    };
    await SuprSend.reset();

    expect(answer).toEqual({ requestId: 'request-1', token: 'new-token' });
  });

  test('reset keeps the callback of an identify that started meanwhile', async () => {
    await SuprSend.identify('u1', { refreshUserToken: async () => 'first' });
    duringReset = async () => {
      await SuprSend.identify('u2', { refreshUserToken: async () => 'second' });
    };
    await SuprSend.reset();

    expect((await refreshFromNative('t'))?.token).toBe('second');
  });

  test('identifying the same user again without a callback keeps it', async () => {
    await SuprSend.identify('u1', { refreshUserToken: async () => 'first' });
    await SuprSend.identify('u1', { userToken: 'newer' });

    expect((await refreshFromNative('t'))?.token).toBe('first');
  });

  test('a new callback replaces the earlier one', async () => {
    await SuprSend.identify('u1', { refreshUserToken: async () => 'first' });
    await SuprSend.identify('u1', { refreshUserToken: async () => 'second' });

    expect((await refreshFromNative('t'))?.token).toBe('second');
  });

  test('an identify that native rejects keeps the callback in use', async () => {
    await SuprSend.identify('u1', { refreshUserToken: async () => 'first' });
    replies.identify = { status: 'error', errorType: 'VALIDATION_ERROR' };
    await SuprSend.identify('u2', { refreshUserToken: async () => 'second' });

    expect((await refreshFromNative('t'))?.token).toBe('first');
  });
});

describe('session methods', () => {
  test('reset, isIdentified and getDistinctId', async () => {
    replies.isIdentified = { value: true };
    replies.getDistinctId = { value: 'u1' };

    await SuprSend.reset();
    await SuprSend.reset({ unsubscribePush: false });

    expect(calls('reset')).toEqual([
      { unsubscribePush: true },
      { unsubscribePush: false },
    ]);
    expect(await SuprSend.isIdentified()).toBe(true);
    expect(await SuprSend.isIdentified(true)).toBe(true);
    expect(calls('isIdentified')).toEqual([
      { checkUserToken: false },
      { checkUserToken: true },
    ]);
    expect(await SuprSend.getDistinctId()).toBe('u1');
  });

  test('isIdentified is false and getDistinctId null when native has no value', async () => {
    expect(await SuprSend.isIdentified()).toBe(false);
    expect(await SuprSend.getDistinctId()).toBeNull();
  });

  test('track and changeTenant', async () => {
    await SuprSend.track('viewed');
    await SuprSend.track(
      'viewed',
      { id: 'p-42', when: new Date(0), skip: undefined },
      { tenantId: 'acme' }
    );
    await SuprSend.changeTenant('acme');
    await SuprSend.changeTenant(null, { pushTokenAction: 'move' });

    expect(calls('track')).toEqual([
      { event: 'viewed', properties: null, tenantId: null },
      {
        event: 'viewed',
        properties: { id: 'p-42', when: '1970-01-01T00:00:00.000Z' },
        tenantId: 'acme',
      },
    ]);
    expect(calls('changeTenant')).toEqual([
      { tenantId: 'acme', pushTokenAction: 'none' },
      { tenantId: null, pushTokenAction: 'move' },
    ]);
  });

  test('track properties that are not an object are a validation error', async () => {
    // @ts-expect-error: wrong on purpose
    const response = await SuprSend.track('viewed', 'oops');

    expect(response.error?.type).toBe('VALIDATION_ERROR');
    expect(invoke).not.toHaveBeenCalled();
  });

  test('enableLogging', async () => {
    SuprSend.enableLogging();
    await flush();

    expect(calls('enableLogging')).toHaveLength(1);
  });
});

describe('push tokens', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Platform.OS = originalOS;
  });

  test('iOS uses the APNs methods', async () => {
    Platform.OS = 'ios';
    await SuprSend.user.addPush('t1');
    await SuprSend.user.removePush('t1');

    expect(invoke.mock.calls).toEqual([
      ['addiOSPush', { token: 't1' }],
      ['removeiOSPush', { token: 't1' }],
    ]);
  });

  test('Android uses the FCM methods', async () => {
    Platform.OS = 'android';
    await SuprSend.user.addPush('t1');
    await SuprSend.user.removePush('t1');

    expect(invoke.mock.calls).toEqual([
      ['setAndroidFcmPush', { token: 't1' }],
      ['removeAndroidFcmPush', { token: 't1' }],
    ]);
  });
});
