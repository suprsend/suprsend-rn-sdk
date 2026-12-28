import { NativeEventEmitter, Platform } from 'react-native';

import NativeSuprSend from './NativeSuprSendReactNative';
import type { Dictionary } from './types';

/** Shown when the native module can't be found. */
export const LINKING_ERROR =
  "The native module of '@suprsend/react-native-sdk' isn't available. Make sure that:\n" +
  Platform.select({
    ios: "- you ran 'pod install' (CocoaPods) or 'react-native spm update' (Swift Package Manager)\n",
    default: '',
  }) +
  '- you rebuilt the app after installing the package\n' +
  "- you aren't running in Expo Go, which can't load native modules";

/** Native events this SDK listens to. */
export const NativeEvents = {
  /** `{ event: 'preferences_updated' | 'preferences_error', response: NativeReply }` */
  preferences: 'SuprSendPreferencesEvent',
  /** `{ requestId: string, oldUserToken: string }` */
  refreshUserToken: 'SuprSendRefreshUserToken',
} as const;

/**
 * What the native module replies with. Calls that return an API response fill
 * `status` and the error fields; preference calls add `body` as a JSON string;
 * `isIdentified` and `getDistinctId` use `value`.
 */
export interface NativeReply {
  status?: string | null;
  statusCode?: number | null;
  errorType?: string | null;
  errorMessage?: string | null;
  body?: string | null;
  value?: unknown;
}

export function isNativeModuleAvailable(): boolean {
  return NativeSuprSend != null;
}

let configured = false;

/** Records that `SuprSend.configure` has been called. */
export function markConfigured(): void {
  configured = true;
}

/** Whether `SuprSend.configure` has been called since JavaScript started. */
export function isConfigured(): boolean {
  return configured;
}

/** Calls the native module. Rejects when it isn't linked or the call fails. */
export async function invokeNative(
  method: string,
  args: Dictionary = {}
): Promise<NativeReply | null> {
  if (NativeSuprSend == null) {
    throw new Error(LINKING_ERROR);
  }
  const reply = await NativeSuprSend.invoke(method, args);
  return (reply ?? null) as NativeReply | null;
}

let eventEmitter: NativeEventEmitter | undefined;

/** Listens to a native event. Does nothing when the module isn't linked. */
export function addNativeListener(
  event: string,
  listener: (payload: Dictionary) => void
): void {
  if (NativeSuprSend == null) {
    return;
  }
  if (eventEmitter === undefined) {
    eventEmitter = new NativeEventEmitter(NativeSuprSend);
  }
  eventEmitter.addListener(event, (payload: unknown) => {
    listener(isDictionary(payload) ? payload : {});
  });
}

export function isDictionary(value: unknown): value is Dictionary {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
