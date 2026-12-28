import { Platform } from 'react-native';

import { createEmitter, type SuprSendEmitter } from './emitter';
import { decodeJwtPayload } from './jwt';
import {
  LINKING_ERROR,
  NativeEvents,
  addNativeListener,
  invokeNative,
  isDictionary,
  isNativeModuleAvailable,
  markConfigured,
  type NativeReply,
} from './native';
import {
  call,
  normalizePreferenceData,
  toBodyResponse,
  toPlainData,
  validationError,
} from './response';
import type {
  ApiResponse,
  ChangeTenantOptions,
  Dictionary,
  IdentifyOptions,
  RefreshUserTokenCallback,
  ResetOptions,
  SuprSendOptions,
  TrackOptions,
} from './types';
import { user, type SuprSendUser } from './user';
import { SDK_NAME, SDK_VERSION } from './version';

/**
 * Entry point of the SuprSend SDK.
 *
 * Configure it once at app start with `SuprSend.configure('YOUR_PUBLIC_KEY')`,
 * then call `identify` after login and on every app launch.
 */
export interface SuprSendClient {
  /** The identified user: properties, channels, push tokens and preferences. */
  readonly user: SuprSendUser;

  /** Preference events (`preferences_updated`, `preferences_error`). */
  readonly emitter: SuprSendEmitter;

  /**
   * Configures the SDK with your workspace public key. Call it once at app
   * start, before any other method.
   *
   * Throws when `publicKey` is empty.
   */
  configure(publicKey: string, options?: SuprSendOptions): void;

  /**
   * Identifies the user with `distinctId`. Later calls act on this user.
   *
   * Call it after login and on every app launch: the SDK doesn't restore the
   * user between launches.
   *
   * Identifying the signed-in user again without `refreshUserToken` (to
   * update `userToken`, for example) keeps the callback already set.
   */
  identify(distinctId: string, options?: IdentifyOptions): Promise<ApiResponse>;

  /**
   * Whether a user is identified. With `checkUserToken`, also requires that
   * the user was identified with a user token.
   */
  isIdentified(checkUserToken?: boolean): Promise<boolean>;

  /** The identified user's distinct id, or `null` when no user is identified. */
  getDistinctId(): Promise<string | null>;

  /**
   * Tracks `event` with optional `properties`. `options.tenantId` attributes
   * this one event to a tenant without changing the active tenant.
   */
  track(
    event: string,
    properties?: Dictionary,
    options?: TrackOptions
  ): Promise<ApiResponse>;

  /**
   * Logs the user out: clears the user, user token, tenant and loaded
   * preferences. Unless `unsubscribePush` is `false`, this device's push token
   * is removed from the user first. Wait for it to finish before identifying
   * the next user.
   */
  reset(options?: ResetOptions): Promise<ApiResponse>;

  /**
   * Switches the active tenant of the identified user. A `null` or empty
   * `tenantId` clears the active tenant, so later calls use the default
   * tenant. If attaching the push token to the new tenant fails, the previous
   * tenant is restored and the error is returned.
   */
  changeTenant(
    tenantId: string | null,
    options?: ChangeTenantOptions
  ): Promise<ApiResponse>;

  /** Turns on verbose logs from the native SDK. Use it only while debugging. */
  enableLogging(): void;
}

let refreshUserToken: RefreshUserTokenCallback | undefined;
let listening = false;

const { emitter, emit } = createEmitter(ensureListening);

// Subscribes to native events once: preference events, and requests for a new
// user token.
function ensureListening(): void {
  if (listening || !isNativeModuleAvailable()) {
    return;
  }
  listening = true;

  addNativeListener(NativeEvents.preferences, (payload) => {
    const event = payload.event;
    if (event !== 'preferences_updated' && event !== 'preferences_error') {
      return;
    }
    const reply = isDictionary(payload.response)
      ? (payload.response as NativeReply)
      : null;
    emit(event, toBodyResponse(reply, normalizePreferenceData));
  });

  addNativeListener(NativeEvents.refreshUserToken, (payload) => {
    answerRefreshUserToken(payload).catch(() => {});
  });
}

// The native SDK waits for `refreshUserTokenResult`; a `null` token makes it
// go on with the current one.
async function answerRefreshUserToken(payload: Dictionary): Promise<void> {
  const oldUserToken =
    typeof payload.oldUserToken === 'string' ? payload.oldUserToken : '';
  let token: string | null = null;
  const callback = refreshUserToken;
  if (callback !== undefined) {
    try {
      const result = await callback(
        oldUserToken,
        decodeJwtPayload(oldUserToken)
      );
      token = typeof result === 'string' ? result : null;
    } catch (error) {
      console.error('[SuprSend] error in the refreshUserToken callback', error);
    }
  }
  await invokeNative('refreshUserTokenResult', {
    requestId: payload.requestId ?? null,
    token,
  });
}

function reactNativeVersion(): string | null {
  const version = Platform.constants?.reactNativeVersion;
  return version == null
    ? null
    : `${version.major}.${version.minor}.${version.patch}`;
}

export const SuprSend: SuprSendClient = {
  user,
  emitter,

  configure(publicKey, options = {}) {
    if (typeof publicKey !== 'string' || publicKey.trim() === '') {
      throw new Error('SuprSend.configure: publicKey must not be empty');
    }
    if (!isNativeModuleAvailable()) {
      console.error(`[SuprSend] ${LINKING_ERROR}`);
      return;
    }
    markConfigured();
    ensureListening();
    invokeNative('configure', {
      publicKey,
      host: options.host ?? null,
      appName: options.appName ?? null,
      appVersion: options.appVersion ?? null,
      sdkName: SDK_NAME,
      sdkVersion: SDK_VERSION,
      langVersion: reactNativeVersion(),
    }).catch((error: unknown) => {
      console.error('[SuprSend] error while configuring SuprSend', error);
    });
  },

  async identify(distinctId, options = {}) {
    const callback = options.refreshUserToken;
    // Like the native SDKs, no callback keeps the one already set. When this
    // call starts a new session they drop theirs and never ask for it, so a
    // callback left here is not called.
    const previous = refreshUserToken;
    if (callback !== undefined) {
      refreshUserToken = callback;
      ensureListening();
    }
    let accepted = false;
    try {
      const response = await call('identify', {
        distinctId,
        userToken: options.userToken ?? null,
        tenantId: options.tenantId ?? null,
        hasRefreshUserToken: callback !== undefined,
      });
      accepted = response.status === 'success';
      return response;
    } finally {
      // Native didn't take this callback (another user is signed in, or the
      // new session failed), so the one in use before stays.
      if (
        !accepted &&
        callback !== undefined &&
        refreshUserToken === callback
      ) {
        refreshUserToken = previous;
      }
    }
  },

  async isIdentified(checkUserToken = false) {
    try {
      const reply = await invokeNative('isIdentified', { checkUserToken });
      return reply?.value === true;
    } catch {
      return false;
    }
  },

  async getDistinctId() {
    try {
      const reply = await invokeNative('getDistinctId');
      return typeof reply?.value === 'string' ? reply.value : null;
    } catch {
      return null;
    }
  },

  track(event, properties, options) {
    let plainProperties: Dictionary | null = null;
    if (properties != null) {
      const plain = isDictionary(properties)
        ? toPlainData(properties)
        : undefined;
      if (plain === undefined) {
        return Promise.resolve(
          validationError('track properties must be an object')
        );
      }
      plainProperties = plain;
    }
    return call('track', {
      event,
      properties: plainProperties,
      tenantId: options?.tenantId ?? null,
    });
  },

  async reset(options = {}) {
    // Forgotten only after the native logout: removing the push token may
    // first need a new user token from the callback.
    const callback = refreshUserToken;
    const response = await call('reset', {
      unsubscribePush: options.unsubscribePush ?? true,
    });
    // Unless an identify that started meanwhile has set its own.
    if (refreshUserToken === callback) {
      refreshUserToken = undefined;
    }
    return response;
  },

  changeTenant(tenantId, options = {}) {
    return call('changeTenant', {
      tenantId: tenantId ?? null,
      pushTokenAction: options.pushTokenAction ?? 'none',
    });
  },

  enableLogging() {
    invokeNative('enableLogging').catch((error: unknown) => {
      console.error('[SuprSend] error while enabling logging', error);
    });
  },
};
