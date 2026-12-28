import { DeviceEventEmitter } from 'react-native';

import NativeSuprSend from '../NativeSuprSendReactNative';
import SuprSend, {
  ChannelLevelPreferenceOptions,
  PreferenceOptions,
  WeekDay,
} from '../index';
import { normalizeCategory, toBodyResponse } from '../response';

jest.mock('../NativeSuprSendReactNative', () => ({
  __esModule: true,
  default: {
    invoke: jest.fn(),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

const invoke = NativeSuprSend!.invoke as jest.Mock;
const preferences = SuprSend.user.preferences;

let reply: unknown;

beforeAll(() => {
  SuprSend.configure('pk');
});

beforeEach(() => {
  reply = { status: 'success' };
  invoke.mockReset();
  invoke.mockImplementation(async () => reply);
});

// What the Android plugin sends: every digest schedule, and properties as a list.
const androidCategory = {
  name: 'Payments',
  category: 'payments',
  description: 'Payment updates',
  preference: 'opt_in',
  is_editable: true,
  channels: [{ channel: 'email', preference: 'opt_out', is_editable: true }],
  digest_schedule_options: [
    {
      id: 'daily',
      label: 'Daily',
      frequency: 'daily',
      interval: 1,
      time: { edit_policy: 'editable', default_value: '09:00', value: '' },
      weekdays: { edit_policy: 'locked', default_value: ['mo'], value: ['tu'] },
      is_default: true,
      is_user_selected: false,
    },
    { label: 'no id, so skipped' },
  ],
  properties: [
    {
      key: 'region',
      value: 'us',
      label: 'Region',
      edit_policy: 'editable',
      is_optional: false,
      is_overridden: true,
      value_type: 'string_choice',
      default_value: 'eu',
      choices: [{ label: 'US', value: 'us' }],
    },
    { label: 'no key, so skipped' },
  ],
};

// What the iOS plugin sends: only the active schedule, and one properties object.
const iosCategory = {
  name: 'Payments',
  category: 'payments',
  preference: 'opt_in',
  is_editable: true,
  digest_schedule: {
    id: 'daily',
    label: 'Daily',
    frequency: 'daily',
    interval: 1,
    is_default: true,
    is_user_selected: true,
  },
  properties: {
    key: 'region',
    label: 'Region',
    is_optional: false,
    is_overridden: false,
    default_value: 'eu',
  },
};

describe('arguments sent to native', () => {
  test('read methods', async () => {
    await preferences.getPreferences();
    await preferences.getPreferences({
      tenantId: 'acme',
      showOptOutChannels: false,
      tags: { $or: [{ $eq: 'a' }] },
      locale: 'fr',
    });
    await preferences.getCategories({ limit: 10, offset: 20, tags: 'a' });
    await preferences.getCategory('payments', { tenantId: 'acme' });
    await preferences.getOverallChannelPreferences();

    expect(invoke.mock.calls).toEqual([
      ['getPreferences', { args: null }],
      [
        'getPreferences',
        {
          args: {
            tenantId: 'acme',
            showOptOutChannels: false,
            tags: { $or: [{ $eq: 'a' }] },
            locale: 'fr',
          },
        },
      ],
      ['getCategories', { args: { limit: 10, offset: 20, tags: 'a' } }],
      ['getCategory', { category: 'payments', args: { tenantId: 'acme' } }],
      ['getOverallChannelPreferences', { args: null }],
    ]);
  });

  test('update methods', async () => {
    await preferences.updateCategoryPreference(
      'payments',
      PreferenceOptions.OPT_OUT
    );
    await preferences.updateChannelPreferenceInCategory(
      'email',
      'opt_in',
      'payments',
      { tenantId: 'acme' }
    );
    await preferences.updateOverallChannelPreference(
      'email',
      ChannelLevelPreferenceOptions.REQUIRED
    );
    await preferences.updateDigestScheduleInCategory('payments', {
      id: 'weekly',
      time: '10:00',
      weekdays: [WeekDay.MONDAY, 'fr'],
      monthdays: [{ pos: -1, day: ['fr'] }],
    });
    await preferences.updatePropertiesInCategory('payments', [
      { key: 'region', value: 'us' },
      { key: 'limit', value: 5 },
      { key: 'tags', value: ['a', 'b'] },
    ]);

    expect(invoke.mock.calls).toEqual([
      [
        'updateCategoryPreference',
        { category: 'payments', preference: 'opt_out', args: null },
      ],
      [
        'updateChannelPreferenceInCategory',
        {
          channel: 'email',
          preference: 'opt_in',
          category: 'payments',
          args: { tenantId: 'acme' },
        },
      ],
      [
        'updateOverallChannelPreference',
        { channel: 'email', preference: 'required', args: null },
      ],
      [
        'updateDigestScheduleInCategory',
        {
          category: 'payments',
          digestSchedule: {
            id: 'weekly',
            time: '10:00',
            weekdays: ['mo', 'fr'],
            monthdays: [{ pos: -1, day: ['fr'] }],
          },
          args: null,
        },
      ],
      [
        'updatePropertiesInCategory',
        {
          category: 'payments',
          properties: [
            { key: 'region', value: 'us' },
            { key: 'limit', value: 5 },
            { key: 'tags', value: ['a', 'b'] },
          ],
          args: null,
        },
      ],
    ]);
  });
});

describe('parsing', () => {
  test('Android-shaped preference data', async () => {
    reply = {
      status: 'success',
      statusCode: 200,
      body: JSON.stringify({
        sections: [
          { name: 'Billing', subcategories: [androidCategory] },
          { name: 'Empty' },
        ],
        channel_preferences: [{ channel: 'email', is_restricted: false }],
      }),
    };

    const response = await preferences.getPreferences();

    expect(response.status).toBe('success');
    expect(response.statusCode).toBe(200);
    expect(response.error).toBeUndefined();
    expect(response.body?.channel_preferences).toEqual([
      { channel: 'email', is_restricted: false },
    ]);
    expect(response.body?.sections?.[1]).toEqual({ name: 'Empty' });

    const category = response.body?.sections?.[0]?.subcategories?.[0];
    expect(category?.category).toBe('payments');
    expect(category?.preference).toBe(PreferenceOptions.OPT_IN);
    expect(category?.channels?.[0]?.preference).toBe('opt_out');
    // The malformed schedule and property are skipped.
    expect(category?.digest_schedule_options).toHaveLength(1);
    expect(category?.properties).toHaveLength(1);
    // "" from the server means the user hasn't set a value.
    expect(category?.digest_schedule_options?.[0]?.time).toEqual({
      edit_policy: 'editable',
      default_value: '09:00',
      value: null,
    });
    expect(category?.digest_schedule_options?.[0]?.weekdays?.value).toEqual([
      'tu',
    ]);
    expect(category?.properties?.[0]?.choices).toEqual([
      { label: 'US', value: 'us' },
    ]);
  });

  test('iOS-shaped category: a single digest_schedule and properties object', () => {
    const category = normalizeCategory(iosCategory);

    expect(category.digest_schedule_options).toHaveLength(1);
    expect(category.digest_schedule_options?.[0]?.is_user_selected).toBe(true);
    expect(category.properties).toEqual([iosCategory.properties]);
    expect('digest_schedule' in category).toBe(false);
  });

  test('a category without a digest or properties has neither key', () => {
    const category = normalizeCategory({
      name: 'A',
      category: 'a',
      preference: 'opt_out',
      is_editable: false,
    });

    expect(category).toEqual({
      name: 'A',
      category: 'a',
      preference: 'opt_out',
      is_editable: false,
    });
  });

  test('a page of categories', async () => {
    reply = {
      status: 'success',
      body: JSON.stringify({
        meta: { count: 3, limit: 1, offset: 0 },
        results: [iosCategory],
      }),
    };

    const response = await preferences.getCategories({ limit: 1 });

    expect(response.body?.meta).toEqual({ count: 3, limit: 1, offset: 0 });
    expect(response.body?.results[0]?.digest_schedule_options).toHaveLength(1);
  });

  test('a page without results has an empty list', async () => {
    reply = { status: 'success', body: JSON.stringify({}) };

    expect((await preferences.getCategories()).body).toEqual({ results: [] });
  });

  test('a single category', async () => {
    reply = { status: 'success', body: JSON.stringify(androidCategory) };

    const response = await preferences.getCategory('payments');

    expect(response.body?.name).toBe('Payments');
    expect(response.body?.properties?.[0]?.key).toBe('region');
  });

  test('an error response has no body', async () => {
    reply = {
      status: 'error',
      statusCode: 404,
      errorType: 'NOT_FOUND',
      errorMessage: 'category not found',
    };

    expect(await preferences.getCategory('nope')).toEqual({
      status: 'error',
      statusCode: 404,
      error: { type: 'NOT_FOUND', message: 'category not found' },
    });
  });

  test('a body that cannot be parsed becomes an error', () => {
    const response = toBodyResponse(
      { status: 'success', statusCode: 200, body: '{not json' },
      normalizeCategory
    );

    expect(response.status).toBe('error');
    expect(response.statusCode).toBe(200);
    expect(response.error?.type).toBe('UNKNOWN_ERROR');
    expect(response.error?.message).toContain('Invalid preference data');
    expect(response.body).toBeUndefined();
  });
});

describe('emitter', () => {
  const nativeEvent = (event: string, response: object) =>
    DeviceEventEmitter.emit('SuprSendPreferencesEvent', { event, response });

  test('delivers native preference events to handlers', () => {
    const updated = jest.fn();
    const failed = jest.fn();
    const updatedSubscription = SuprSend.emitter.on(
      'preferences_updated',
      updated
    );
    SuprSend.emitter.on('preferences_error', failed);

    nativeEvent('preferences_updated', {
      status: 'success',
      body: JSON.stringify({ sections: [{ subcategories: [iosCategory] }] }),
    });
    nativeEvent('preferences_error', {
      status: 'error',
      errorType: 'NETWORK_ERROR',
      errorMessage: 'offline',
    });
    nativeEvent('something_else', { status: 'success' });

    expect(updated).toHaveBeenCalledTimes(1);
    expect(
      updated.mock.calls[0][0].body.sections[0].subcategories[0]
        .digest_schedule_options
    ).toHaveLength(1);
    expect(failed).toHaveBeenCalledWith({
      status: 'error',
      error: { type: 'NETWORK_ERROR', message: 'offline' },
    });

    // Removed handlers are no longer called.
    updatedSubscription.remove();
    SuprSend.emitter.off('preferences_error', failed);
    nativeEvent('preferences_updated', { status: 'success' });
    nativeEvent('preferences_error', { status: 'error' });

    expect(updated).toHaveBeenCalledTimes(1);
    expect(failed).toHaveBeenCalledTimes(1);
  });

  test('a handler that throws does not stop the others', () => {
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const second = jest.fn();
    SuprSend.emitter.on('preferences_updated', () => {
      throw new Error('handler bug');
    });
    SuprSend.emitter.on('preferences_updated', second);

    nativeEvent('preferences_updated', { status: 'success' });

    expect(second).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledTimes(1);
    SuprSend.emitter.off('preferences_updated');
    consoleError.mockRestore();
  });
});
