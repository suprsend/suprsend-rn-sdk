/**
 * SuprSend React Native SDK: user identification, event tracking, user
 * channels, notification preferences and push notifications, on top of the
 * native SuprSend Android and iOS SDKs.
 *
 * ```ts
 * import SuprSend from '@suprsend/react-native-sdk';
 *
 * // Once, at app start:
 * SuprSend.configure('YOUR_PUBLIC_KEY');
 *
 * // After login, and on every app launch:
 * await SuprSend.identify('user-distinct-id');
 * await SuprSend.track('product_viewed', { product_id: 'p-42' });
 * ```
 */
import { SuprSend } from './client';

export { SuprSend };
export default SuprSend;

export type { SuprSendClient } from './client';
export type { SuprSendEmitter } from './emitter';
export type { SuprSendPreferences } from './preferences';
export type { SuprSendUser } from './user';

export {
  ChannelLevelPreferenceOptions,
  DigestFrequency,
  EditPolicy,
  PreferenceOptions,
  PropertyValueType,
  WeekDay,
} from './types';
export type {
  ApiResponse,
  CategoriesApiResponse,
  CategoriesData,
  CategoriesMeta,
  Category,
  CategoryApiResponse,
  CategoryArgs,
  CategoryChannel,
  CategoryDigestSchedule,
  CategoryProperty,
  ChangeTenantOptions,
  ChannelPreference,
  ChoiceItem,
  Dictionary,
  DigestScheduleField,
  EmitterEvents,
  EmitterSubscription,
  ErrorType,
  IdentifyOptions,
  LocationPayload,
  LocationPermission,
  MonthDay,
  PreferenceApiResponse,
  PreferenceArgs,
  PreferenceData,
  PropertyValue,
  PushTokenAction,
  RefreshUserTokenCallback,
  ResetOptions,
  ResponseError,
  ResponseStatus,
  Section,
  SuprSendOptions,
  TrackOptions,
  UpdateCategoryDigestSchedulePayload,
  UpdateCategoryPropertyPayload,
} from './types';
