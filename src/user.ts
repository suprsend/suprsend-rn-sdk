import { Platform } from 'react-native';

import { isDictionary } from './native';
import { preferences, type SuprSendPreferences } from './preferences';
import { call, toPlainData, validationError } from './response';
import type { ApiResponse, Dictionary, LocationPayload } from './types';

/**
 * The identified user: properties, channels, push tokens and preferences. Get
 * it as `SuprSend.user`.
 *
 * Call `SuprSend.identify` first: these methods act on the identified user.
 */
export interface SuprSendUser {
  /** The user's notification preferences. */
  readonly preferences: SuprSendPreferences;

  /**
   * Sets user properties, replacing existing values:
   * `set('name', 'Jane')` or `set({ name: 'Jane', age: 30 })`.
   */
  set(key: string, value: unknown): Promise<ApiResponse>;
  set(properties: Dictionary): Promise<ApiResponse>;

  /**
   * Sets user properties that aren't set yet; existing values are kept:
   * `setOnce('signup_date', '2026-10-27')` or `setOnce({ ... })`.
   */
  setOnce(key: string, value: unknown): Promise<ApiResponse>;
  setOnce(properties: Dictionary): Promise<ApiResponse>;

  /**
   * Adds to numeric user properties: `increment('login_count', 1)` or
   * `increment({ login_count: 1 })`. Negative values decrement.
   */
  increment(key: string, value: number): Promise<ApiResponse>;
  increment(properties: Record<string, number>): Promise<ApiResponse>;

  /**
   * Appends values to list user properties: `append('tags', 'vip')` or
   * `append({ tags: 'vip' })`.
   */
  append(key: string, value: unknown): Promise<ApiResponse>;
  append(properties: Dictionary): Promise<ApiResponse>;

  /**
   * Removes values from list user properties: `remove('tags', 'vip')` or
   * `remove({ tags: 'vip' })`.
   */
  remove(key: string, value: unknown): Promise<ApiResponse>;
  remove(properties: Dictionary): Promise<ApiResponse>;

  /** Deletes user properties: `unset('plan')` or `unset(['plan', 'age'])`. */
  unset(keyOrKeys: string | string[]): Promise<ApiResponse>;

  /** Adds an email channel. */
  addEmail(email: string): Promise<ApiResponse>;
  /** Removes an email channel. */
  removeEmail(email: string): Promise<ApiResponse>;

  /** Adds an SMS channel. `mobile` is in E.164 format, e.g. `+15555550100`. */
  addSMS(mobile: string): Promise<ApiResponse>;
  /** Removes an SMS channel. */
  removeSMS(mobile: string): Promise<ApiResponse>;

  /** Adds a WhatsApp channel. `mobile` is in E.164 format, e.g. `+15555550100`. */
  addWhatsapp(mobile: string): Promise<ApiResponse>;
  /** Removes a WhatsApp channel. */
  removeWhatsapp(mobile: string): Promise<ApiResponse>;

  /**
   * Adds a Slack channel, e.g. `{ email, access_token }` or
   * `{ incoming_webhook: { url } }`.
   */
  addSlack(data: Dictionary): Promise<ApiResponse>;
  /** Removes a Slack channel; `data` has the same shape as for `addSlack`. */
  removeSlack(data: Dictionary): Promise<ApiResponse>;

  /**
   * Adds a Microsoft Teams channel, e.g.
   * `{ tenant_id, service_url, conversation_id }` or
   * `{ incoming_webhook: { url } }`.
   */
  addMSTeams(data: Dictionary): Promise<ApiResponse>;
  /** Removes a Microsoft Teams channel; `data` has the same shape as for `addMSTeams`. */
  removeMSTeams(data: Dictionary): Promise<ApiResponse>;

  /** Sets the user's preferred language as an ISO 639-1 code, e.g. `en`. */
  setPreferredLanguage(language: string): Promise<ApiResponse>;

  /** Sets the user's timezone as an IANA name, e.g. `America/New_York`. */
  setTimezone(timezone: string): Promise<ApiResponse>;

  /**
   * Sends the user's location for the active tenant (set in
   * `SuprSend.identify` or `SuprSend.changeTenant`), or for the default tenant
   * when none is set. A latitude, longitude or accuracy that is out of range
   * returns a `VALIDATION_ERROR` and nothing is sent.
   */
  setLocation(location: LocationPayload): Promise<ApiResponse>;

  /**
   * Adds a push token: the APNs token on iOS, the FCM token on Android.
   *
   * On Android the SDK already attaches this device's FCM token at
   * `SuprSend.identify`; call this only to add a token you manage yourself.
   */
  addPush(token: string): Promise<ApiResponse>;

  /** Removes a push token: the APNs token on iOS, the FCM token on Android. */
  removePush(token: string): Promise<ApiResponse>;
}

// Accepts either an object of properties, or a string key with its value
// passed separately. Returns the properties, or the reason they're invalid.
function toProperties(
  method: string,
  keyOrProperties: unknown,
  value: unknown,
  numbersOnly: boolean
): { properties: Dictionary } | { error: string } {
  let properties: Dictionary;
  if (isDictionary(keyOrProperties)) {
    if (value !== undefined) {
      return {
        error: `value must not be passed when ${method} is called with an object`,
      };
    }
    properties = keyOrProperties;
  } else if (typeof keyOrProperties === 'string') {
    if (value === undefined || value === null) {
      return { error: `${method} needs a value for '${keyOrProperties}'` };
    }
    properties = { [keyOrProperties]: value };
  } else {
    return {
      error: `${method} takes a string key with a value, or an object of properties`,
    };
  }

  if (
    numbersOnly &&
    !Object.values(properties).every(
      (item) => typeof item === 'number' && Number.isFinite(item)
    )
  ) {
    return { error: `${method} takes only numbers` };
  }

  const plain = toPlainData(properties);
  if (plain === undefined) {
    return { error: `${method} properties can't be converted to JSON` };
  }
  return { properties: plain };
}

function updateProperties(
  method: string,
  keyOrProperties: unknown,
  value: unknown,
  numbersOnly = false
): Promise<ApiResponse> {
  const result = toProperties(method, keyOrProperties, value, numbersOnly);
  if ('error' in result) {
    return Promise.resolve(validationError(result.error));
  }
  return call(method, { properties: result.properties });
}

function sendValue(method: string, value: unknown): Promise<ApiResponse> {
  return call(method, { value });
}

function sendChannelData(method: string, data: unknown): Promise<ApiResponse> {
  const plain = isDictionary(data) ? toPlainData(data) : undefined;
  if (plain === undefined) {
    return Promise.resolve(validationError(`${method} takes an object`));
  }
  return call(method, { value: plain });
}

function finiteNumberOrNull(value: unknown): number | null {
  // A missing number is rejected by the native SDK with a validation error.
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export const user: SuprSendUser = {
  preferences,

  set: (keyOrProperties: unknown, value?: unknown) =>
    updateProperties('set', keyOrProperties, value),
  setOnce: (keyOrProperties: unknown, value?: unknown) =>
    updateProperties('setOnce', keyOrProperties, value),
  increment: (keyOrProperties: unknown, value?: unknown) =>
    updateProperties('increment', keyOrProperties, value, true),
  append: (keyOrProperties: unknown, value?: unknown) =>
    updateProperties('append', keyOrProperties, value),
  remove: (keyOrProperties: unknown, value?: unknown) =>
    updateProperties('remove', keyOrProperties, value),

  unset(keyOrKeys) {
    const keys = typeof keyOrKeys === 'string' ? [keyOrKeys] : keyOrKeys;
    if (!Array.isArray(keys) || !keys.every((key) => typeof key === 'string')) {
      return Promise.resolve(
        validationError('unset takes a string key or an array of string keys')
      );
    }
    return call('unset', { keys });
  },

  addEmail: (email) => sendValue('addEmail', email),
  removeEmail: (email) => sendValue('removeEmail', email),
  addSMS: (mobile) => sendValue('addSms', mobile),
  removeSMS: (mobile) => sendValue('removeSms', mobile),
  addWhatsapp: (mobile) => sendValue('addWhatsapp', mobile),
  removeWhatsapp: (mobile) => sendValue('removeWhatsapp', mobile),
  addSlack: (data) => sendChannelData('addSlack', data),
  removeSlack: (data) => sendChannelData('removeSlack', data),
  addMSTeams: (data) => sendChannelData('addMSTeams', data),
  removeMSTeams: (data) => sendChannelData('removeMSTeams', data),
  setPreferredLanguage: (language) =>
    sendValue('setPreferredLanguage', language),
  setTimezone: (timezone) => sendValue('setTimezone', timezone),

  setLocation(location) {
    if (!isDictionary(location)) {
      return Promise.resolve(
        validationError('provided location is invalid, must be an object')
      );
    }
    const { lat, lng, accuracy_m, recorded_at, permission, precision } =
      location as Partial<LocationPayload>;

    let recordedAt: number | null = null;
    if (recorded_at !== undefined && recorded_at !== null) {
      recordedAt =
        typeof recorded_at === 'string' ? Date.parse(recorded_at) : NaN;
      if (Number.isNaN(recordedAt)) {
        return Promise.resolve(
          validationError('recorded_at must be a valid ISO 8601 date string')
        );
      }
    }

    return call('setLocation', {
      lat: finiteNumberOrNull(lat),
      lng: finiteNumberOrNull(lng),
      accuracyMeters: finiteNumberOrNull(accuracy_m),
      // Epoch milliseconds; without it the native SDK sends the current time.
      recordedAt,
      permission: permission ?? null,
      precision: precision ?? null,
    });
  },

  addPush: (token) =>
    call(Platform.OS === 'ios' ? 'addiOSPush' : 'setAndroidFcmPush', { token }),
  removePush: (token) =>
    call(Platform.OS === 'ios' ? 'removeiOSPush' : 'removeAndroidFcmPush', {
      token,
    }),
};
