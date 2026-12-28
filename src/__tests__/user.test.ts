import NativeSuprSend from '../NativeSuprSendReactNative';
import SuprSend from '../index';

jest.mock('../NativeSuprSendReactNative', () => ({
  __esModule: true,
  default: {
    invoke: jest.fn(async () => ({ status: 'success' })),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

const invoke = NativeSuprSend!.invoke as jest.Mock;
const user = SuprSend.user;

beforeAll(() => {
  SuprSend.configure('pk');
});

beforeEach(() => {
  invoke.mockClear();
});

describe('user property methods', () => {
  test('a single key and value is sent as a one-entry object', async () => {
    await user.set('name', 'Jane');
    await user.setOnce('signup_date', '2026-10-27');
    await user.increment('login_count', 1);
    await user.append('tags', 'vip');
    await user.remove('tags', 'vip');
    await user.unset('plan');

    expect(invoke.mock.calls).toEqual([
      ['set', { properties: { name: 'Jane' } }],
      ['setOnce', { properties: { signup_date: '2026-10-27' } }],
      ['increment', { properties: { login_count: 1 } }],
      ['append', { properties: { tags: 'vip' } }],
      ['remove', { properties: { tags: 'vip' } }],
      ['unset', { keys: ['plan'] }],
    ]);
  });

  test('object and array forms are sent unchanged', async () => {
    await user.set({ name: 'Jane', age: 30, nested: { a: [1, 'x', null] } });
    await user.increment({ login_count: 2, score: -1.5 });
    await user.unset(['plan', 'age']);

    expect(invoke.mock.calls).toEqual([
      [
        'set',
        {
          properties: { name: 'Jane', age: 30, nested: { a: [1, 'x', null] } },
        },
      ],
      ['increment', { properties: { login_count: 2, score: -1.5 } }],
      ['unset', { keys: ['plan', 'age'] }],
    ]);
  });

  test('invalid arguments are a validation error and never reach native', async () => {
    const responses = await Promise.all([
      // @ts-expect-error: a key needs a value
      user.set('name'),
      // @ts-expect-error: an object takes no separate value
      user.set({ name: 'Jane' }, 'extra'),
      // @ts-expect-error: neither a key nor an object
      user.set(42, 'x'),
      // @ts-expect-error: increment takes numbers
      user.increment('count', 'one'),
      // @ts-expect-error: increment takes numbers
      user.increment({ count: '1' }),
      user.increment('count', NaN),
      // @ts-expect-error: unset takes strings
      user.unset([1, 2]),
      // @ts-expect-error: unset takes strings
      user.unset(undefined),
      // @ts-expect-error: channel data is an object
      user.addSlack('email'),
    ]);

    for (const response of responses) {
      expect(response.status).toBe('error');
      expect(response.error?.type).toBe('VALIDATION_ERROR');
      expect(typeof response.error?.message).toBe('string');
    }
    expect(invoke).not.toHaveBeenCalled();
  });

  test('properties that cannot be converted to JSON are a validation error', async () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect((await user.set(circular)).error?.type).toBe('VALIDATION_ERROR');
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe('user channels', () => {
  test('each method sends its value', async () => {
    await user.addEmail('a@b.co');
    await user.removeEmail('a@b.co');
    await user.addSMS('+15555550100');
    await user.removeSMS('+15555550100');
    await user.addWhatsapp('+15555550100');
    await user.removeWhatsapp('+15555550100');
    await user.addSlack({ email: 'a@b.co', access_token: 'x' });
    await user.removeSlack({ incoming_webhook: { url: 'https://h' } });
    await user.addMSTeams({ tenant_id: 't', service_url: 's' });
    await user.removeMSTeams({ incoming_webhook: { url: 'https://h' } });
    await user.setPreferredLanguage('en');
    await user.setTimezone('America/New_York');

    expect(invoke.mock.calls).toEqual([
      ['addEmail', { value: 'a@b.co' }],
      ['removeEmail', { value: 'a@b.co' }],
      ['addSms', { value: '+15555550100' }],
      ['removeSms', { value: '+15555550100' }],
      ['addWhatsapp', { value: '+15555550100' }],
      ['removeWhatsapp', { value: '+15555550100' }],
      ['addSlack', { value: { email: 'a@b.co', access_token: 'x' } }],
      ['removeSlack', { value: { incoming_webhook: { url: 'https://h' } } }],
      ['addMSTeams', { value: { tenant_id: 't', service_url: 's' } }],
      ['removeMSTeams', { value: { incoming_webhook: { url: 'https://h' } } }],
      ['setPreferredLanguage', { value: 'en' }],
      ['setTimezone', { value: 'America/New_York' }],
    ]);
  });
});

describe('setLocation', () => {
  test('sends the location, with recorded_at as epoch milliseconds', async () => {
    await user.setLocation({
      lat: 12.5,
      lng: 77.25,
      accuracy_m: 20,
      recorded_at: '2026-12-01T10:00:00.000Z',
      permission: 'while_using',
      precision: 'fine',
    });
    await user.setLocation({ lat: 1, lng: 2, accuracy_m: 3 });

    expect(invoke.mock.calls).toEqual([
      [
        'setLocation',
        {
          lat: 12.5,
          lng: 77.25,
          accuracyMeters: 20,
          recordedAt: Date.parse('2026-12-01T10:00:00.000Z'),
          permission: 'while_using',
          precision: 'fine',
        },
      ],
      [
        'setLocation',
        {
          lat: 1,
          lng: 2,
          accuracyMeters: 3,
          recordedAt: null,
          permission: null,
          precision: null,
        },
      ],
    ]);
  });

  test('a number that is missing is sent as null, for native to reject', async () => {
    // @ts-expect-error: lat is missing
    await user.setLocation({ lng: 2, accuracy_m: NaN });

    expect(invoke.mock.calls[0][1]).toMatchObject({
      lat: null,
      lng: 2,
      accuracyMeters: null,
    });
  });

  test('an invalid location or recorded_at is a validation error', async () => {
    const responses = await Promise.all([
      // @ts-expect-error: not an object
      user.setLocation(null),
      user.setLocation({ lat: 1, lng: 2, accuracy_m: 3, recorded_at: 'soon' }),
    ]);

    for (const response of responses) {
      expect(response.error?.type).toBe('VALIDATION_ERROR');
    }
    expect(invoke).not.toHaveBeenCalled();
  });
});
