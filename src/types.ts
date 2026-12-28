/** A plain object with string keys. */
export type Dictionary = Record<string, unknown>;

// region responses

/** Whether an SDK call succeeded. */
export type ResponseStatus = 'success' | 'error';

/** Error categories reported in {@link ResponseError.type}. */
export type ErrorType =
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR'
  | 'TOKEN_INVALID'
  | 'TOKEN_EXPIRED'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'UNSUPPORTED_ACTION'
  | 'UNKNOWN_ERROR';

/** Why a call failed. Both fields can be missing when the server gives no reason. */
export interface ResponseError {
  /** Error category, e.g. `VALIDATION_ERROR` or `NETWORK_ERROR`. */
  type?: ErrorType | (string & {});
  /** Human-readable error message. */
  message?: string;
}

/**
 * The result of an SDK call. Check `status`, and read `error` when it is
 * `'error'`. SDK methods report failures here instead of throwing.
 */
export interface ApiResponse<Body = undefined> {
  status: ResponseStatus;
  /** HTTP status code, when a request was made. */
  statusCode?: number;
  /** Set when `status` is `'error'`. */
  error?: ResponseError;
  /** Data returned by the call; only preference methods have one. */
  body?: Body;
}

/** Response carrying all preference data. */
export type PreferenceApiResponse = ApiResponse<PreferenceData>;

/** Response carrying one category. */
export type CategoryApiResponse = ApiResponse<Category>;

/** Response carrying a page of categories. */
export type CategoriesApiResponse = ApiResponse<CategoriesData>;

// endregion

// region client options

/** Optional settings for `SuprSend.configure`. */
export interface SuprSendOptions {
  /** Custom SuprSend API host; only for self-hosted or region-specific setups. */
  host?: string;
  /** Your app's name, sent with requests to identify the app. */
  appName?: string;
  /** Your app's version, sent with requests together with `appName`. */
  appVersion?: string;
}

/**
 * Returns a new user token when the one passed to `SuprSend.identify` has
 * expired. Receives the expired token and its decoded JWT payload (empty when
 * the token isn't a JWT). Return `null` when no new token can be fetched.
 */
export type RefreshUserTokenCallback = (
  oldUserToken: string,
  tokenPayload: Dictionary
) => Promise<string | null | undefined> | string | null | undefined;

/** Optional arguments for `SuprSend.identify`. */
export interface IdentifyOptions {
  /** Signed JWT from your server; needed when enhanced security mode is on. */
  userToken?: string;
  /** Active tenant, for workspaces with several tenants. */
  tenantId?: string;
  /** Called when `userToken` expires, to get a new one. */
  refreshUserToken?: RefreshUserTokenCallback;
}

/** Optional arguments for `SuprSend.track`. */
export interface TrackOptions {
  /** Attributes this one event to a tenant; the active tenant doesn't change. */
  tenantId?: string;
}

/** Optional arguments for `SuprSend.reset`. */
export interface ResetOptions {
  /**
   * Defaults to `true`: this device's push token is removed from the user
   * before logout.
   */
  unsubscribePush?: boolean;
}

/**
 * What `SuprSend.changeTenant` does with this device's push token: `none`
 * leaves it on the current tenant, `copy` also attaches it to the new tenant,
 * `move` moves it there.
 */
export type PushTokenAction = 'none' | 'copy' | 'move';

/** Optional arguments for `SuprSend.changeTenant`. */
export interface ChangeTenantOptions {
  /** Defaults to `'none'`. */
  pushTokenAction?: PushTokenAction;
}

/** The app's location permission state, sent with a {@link LocationPayload}. */
export type LocationPermission =
  | 'always'
  | 'while_using'
  | 'granted'
  | 'denied'
  | 'restricted'
  | 'prompt'
  | 'unknown';

/**
 * A user's location, sent with `SuprSend.user.setLocation`. The SDK doesn't
 * read the device's location or permission itself: get them from your app's
 * location library and pass them here.
 */
export interface LocationPayload {
  /** Latitude, from -90 to 90. */
  lat: number;
  /** Longitude, from -180 to 180. */
  lng: number;
  /** Accuracy radius in meters, 0 or more. */
  accuracy_m: number;
  /**
   * When the location was captured, as an ISO 8601 string. Without it the time
   * of the `setLocation` call is sent.
   */
  recorded_at?: string;
  /** The app's location permission state, if known. */
  permission?: LocationPermission;
  /**
   * The precision the user granted, as the OS reports it: `fine` or `coarse`
   * on Android, `fullAccuracy` or `reducedAccuracy` on iOS. Sent as passed.
   */
  precision?: string;
}

// endregion

// region preferences

/** Opt-in state of a category, or of a channel inside a category. */
export const PreferenceOptions = {
  OPT_IN: 'opt_in',
  OPT_OUT: 'opt_out',
} as const;
export type PreferenceOptions =
  (typeof PreferenceOptions)[keyof typeof PreferenceOptions];

/** Overall (channel-level) preference. */
export const ChannelLevelPreferenceOptions = {
  /** All notifications on this channel. */
  ALL: 'all',
  /** Only notifications marked as required. */
  REQUIRED: 'required',
} as const;
export type ChannelLevelPreferenceOptions =
  (typeof ChannelLevelPreferenceOptions)[keyof typeof ChannelLevelPreferenceOptions];

/** How often a digest is sent. */
export const DigestFrequency = {
  INSTANTLY: 'instantly',
  MINUTELY: 'minutely',
  HOURLY: 'hourly',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  WEEKLY_MO2FR: 'weekly_mo2fr',
  MONTHLY: 'monthly',
} as const;
export type DigestFrequency =
  (typeof DigestFrequency)[keyof typeof DigestFrequency];

/** A day of the week. */
export const WeekDay = {
  SUNDAY: 'su',
  MONDAY: 'mo',
  TUESDAY: 'tu',
  WEDNESDAY: 'we',
  THURSDAY: 'th',
  FRIDAY: 'fr',
  SATURDAY: 'sa',
} as const;
export type WeekDay = (typeof WeekDay)[keyof typeof WeekDay];

/** Whether the user may change a digest schedule field or a category property. */
export const EditPolicy = {
  LOCKED: 'locked',
  EDITABLE: 'editable',
} as const;
export type EditPolicy = (typeof EditPolicy)[keyof typeof EditPolicy];

/** The kind of value a {@link CategoryProperty} holds. */
export const PropertyValueType = {
  INTEGER: 'integer',
  STRING: 'string',
  STRING_CHOICE: 'string_choice',
  LIST_CHOICE: 'list_choice',
  STRING_DYNAMIC: 'string_dynamic',
  LIST_DYNAMIC: 'list_dynamic',
} as const;
export type PropertyValueType =
  (typeof PropertyValueType)[keyof typeof PropertyValueType];

/** The user's preference for one channel inside a category. */
export interface CategoryChannel {
  /** Channel name, e.g. `email`. */
  channel: string;
  preference: PreferenceOptions;
  /** Whether the user can change it. */
  is_editable: boolean;
}

/**
 * One field of a digest schedule: its default, the user's value (`null` when
 * not set) and whether it can be changed.
 */
export interface DigestScheduleField<Value> {
  edit_policy?: EditPolicy | null;
  default_value?: Value | null;
  value?: Value | null;
}

/** A day of the month for a monthly digest. */
export interface MonthDay {
  /** 1-based position in the month; negative counts from the end. */
  pos: number;
  /** Weekdays the position applies to. */
  day?: WeekDay[] | null;
}

/**
 * One digest schedule of a category. Pass its `id` to
 * `updateDigestScheduleInCategory` to choose it.
 */
export interface CategoryDigestSchedule {
  id: string;
  label: string;
  frequency?: DigestFrequency | (string & {}) | null;
  /** Repeat interval in `frequency` units. */
  interval?: number | null;
  weekdays?: DigestScheduleField<WeekDay[]> | null;
  monthdays?: DigestScheduleField<MonthDay[]> | null;
  /** Time of day the digest is sent, e.g. `09:00`. */
  time?: DigestScheduleField<string> | null;
  /** Start of the schedule, as the server sends it. */
  dtstart?: DigestScheduleField<string> | null;
  /** Whether this is the category's default schedule. */
  is_default: boolean;
  /** Whether the user chose this schedule. */
  is_user_selected: boolean;
}

/** A category property value. */
export type PropertyValue = string | number | string[];

/** A choice of a choice-type {@link CategoryProperty}. */
export interface ChoiceItem {
  label: string;
  value: PropertyValue;
}

/** One custom property of a category. */
export interface CategoryProperty {
  /** Property key; pass it to `updatePropertiesInCategory`. */
  key: string;
  /** The user's value. */
  value?: PropertyValue | null;
  label: string;
  edit_policy?: EditPolicy | null;
  is_optional: boolean;
  /** Whether the user has overridden `default_value`. */
  is_overridden: boolean;
  value_type?: PropertyValueType | (string & {}) | null;
  /** Key of the dynamic list of choices, for the dynamic value types. */
  dynamic_choices_key?: string | null;
  default_value?: PropertyValue | null;
  /** The allowed values, for the choice value types. */
  choices?: ChoiceItem[] | null;
}

/** A notification category and the user's preference for it. */
export interface Category {
  name: string;
  /** Category slug; pass it to the update methods. */
  category: string;
  description?: string | null;
  preference: PreferenceOptions;
  /** Whether the user can change it. */
  is_editable: boolean;
  /** Per-channel preferences in this category. */
  channels?: CategoryChannel[] | null;
  /**
   * The digest schedules the user can choose for this category; missing when
   * the category has no digest. The active one has `is_user_selected`, else
   * `is_default`.
   *
   * On iOS the native SDK reports only the active schedule, so this holds at
   * most one entry there.
   */
  digest_schedule_options?: CategoryDigestSchedule[] | null;
  /** Custom properties of this category, one entry per property. */
  properties?: CategoryProperty[] | null;
}

/** A group of categories. */
export interface Section {
  name?: string | null;
  description?: string | null;
  subcategories?: Category[] | null;
}

/** Overall preference for a channel across all categories. */
export interface ChannelPreference {
  /** Channel name, e.g. `email`. */
  channel: string;
  /** `true` when only required notifications are allowed on this channel. */
  is_restricted: boolean;
}

/** All of the user's preferences, as returned by `getPreferences`. */
export interface PreferenceData {
  sections?: Section[] | null;
  channel_preferences?: ChannelPreference[] | null;
}

/** Pagination details of a page of categories. */
export interface CategoriesMeta {
  count?: number | null;
  limit?: number | null;
  offset?: number | null;
}

/** A page of categories, as returned by `getCategories`. */
export interface CategoriesData {
  meta?: CategoriesMeta | null;
  results: Category[];
}

/** Optional arguments for getting and updating preferences. */
export interface PreferenceArgs {
  /** Tenant to read or update; defaults to the active tenant. */
  tenantId?: string;
  /**
   * Whether opted-out channels are included. Left out, the value from the last
   * `getPreferences` call is reused, or `true`.
   */
  showOptOutChannels?: boolean;
  /** Tags filter: a string, or an object sent as JSON. */
  tags?: string | Dictionary;
  /** Locale for category and section text. */
  locale?: string;
}

/** Optional arguments for `getCategories`. */
export interface CategoryArgs extends PreferenceArgs {
  /** Page size. */
  limit?: number;
  /** Index of the first category to return. */
  offset?: number;
}

/** Digest schedule fields to update; fields left out are not changed. */
export interface UpdateCategoryDigestSchedulePayload {
  /** `id` of the schedule to choose. */
  id: string;
  time?: string;
  dtstart?: string;
  weekdays?: WeekDay[];
  monthdays?: MonthDay[];
}

/** A category property value to update, keyed by {@link CategoryProperty.key}. */
export interface UpdateCategoryPropertyPayload {
  key: string;
  value: PropertyValue;
}

// endregion

// region emitter

/** Events delivered through `SuprSend.emitter`, with the response each carries. */
export type EmitterEvents = {
  /**
   * A preference update reached the server; the response's `body` is the
   * full, current preference data.
   */
  preferences_updated: PreferenceApiResponse;
  /** A preference update failed; the response's `error` says why. */
  preferences_error: PreferenceApiResponse;
};

/** Returned by `SuprSend.emitter.on`; call `remove()` to stop listening. */
export interface EmitterSubscription {
  remove(): void;
}

// endregion
