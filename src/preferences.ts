import {
  callForBody,
  normalizeCategories,
  normalizeCategory,
  normalizePreferenceData,
  toPlainData,
} from './response';
import type {
  CategoriesApiResponse,
  CategoryApiResponse,
  CategoryArgs,
  ChannelLevelPreferenceOptions,
  Dictionary,
  PreferenceApiResponse,
  PreferenceArgs,
  PreferenceOptions,
  UpdateCategoryDigestSchedulePayload,
  UpdateCategoryPropertyPayload,
} from './types';

/**
 * Reads and updates the user's notification preferences. Get it as
 * `SuprSend.user.preferences`.
 *
 * - Call `getPreferences` first: the update methods change the data it loaded.
 * - `updateCategoryPreference`, `updateChannelPreferenceInCategory` and
 *   `updateOverallChannelPreference` return the updated data at once and send
 *   the request about 1 s later; the server's result arrives through
 *   `SuprSend.emitter`.
 * - `updateDigestScheduleInCategory` and `updatePropertiesInCategory` are sent
 *   immediately and return the server's reply.
 */
export interface SuprSendPreferences {
  /** Gets all of the user's preferences. Later updates reuse `args`. */
  getPreferences(args?: PreferenceArgs): Promise<PreferenceApiResponse>;

  /** Gets a page of categories. */
  getCategories(args?: CategoryArgs): Promise<CategoriesApiResponse>;

  /** Gets one category by its slug. */
  getCategory(
    category: string,
    args?: PreferenceArgs
  ): Promise<CategoryApiResponse>;

  /** Gets the overall channel preferences. Only `args.tenantId` is used. */
  getOverallChannelPreferences(
    args?: PreferenceArgs
  ): Promise<PreferenceApiResponse>;

  /**
   * Opts the user in or out of a category. Returns the updated data; the
   * request is sent about 1 s later.
   */
  updateCategoryPreference(
    category: string,
    preference: PreferenceOptions,
    args?: PreferenceArgs
  ): Promise<PreferenceApiResponse>;

  /**
   * Opts the user in or out of a channel in a category; opting in also opts
   * the category in. Returns the updated data; the request is sent about 1 s
   * later.
   */
  updateChannelPreferenceInCategory(
    channel: string,
    preference: PreferenceOptions,
    category: string,
    args?: PreferenceArgs
  ): Promise<PreferenceApiResponse>;

  /**
   * Updates an overall channel preference. Returns the updated data; the
   * request is sent about 1 s later.
   */
  updateOverallChannelPreference(
    channel: string,
    preference: ChannelLevelPreferenceOptions,
    args?: PreferenceArgs
  ): Promise<PreferenceApiResponse>;

  /**
   * Updates a category's digest schedule. Sent immediately; on success the
   * server's category is returned and merged into the preference data.
   */
  updateDigestScheduleInCategory(
    category: string,
    digestSchedule: UpdateCategoryDigestSchedulePayload,
    args?: PreferenceArgs
  ): Promise<CategoryApiResponse>;

  /**
   * Updates a category's custom properties. Sent immediately; on success the
   * server's category is returned and merged into the preference data.
   */
  updatePropertiesInCategory(
    category: string,
    properties: UpdateCategoryPropertyPayload[],
    args?: PreferenceArgs
  ): Promise<CategoryApiResponse>;
}

// `null` when there are no arguments, so the native SDK uses its defaults.
function nativeArgs(args: PreferenceArgs | undefined): Dictionary | null {
  return (args == null ? null : toPlainData(args as Dictionary)) ?? null;
}

export const preferences: SuprSendPreferences = {
  getPreferences: (args) =>
    callForBody(
      'getPreferences',
      { args: nativeArgs(args) },
      normalizePreferenceData
    ),

  getCategories: (args) =>
    callForBody(
      'getCategories',
      { args: nativeArgs(args) },
      normalizeCategories
    ),

  getCategory: (category, args) =>
    callForBody(
      'getCategory',
      { category, args: nativeArgs(args) },
      normalizeCategory
    ),

  getOverallChannelPreferences: (args) =>
    callForBody(
      'getOverallChannelPreferences',
      { args: nativeArgs(args) },
      normalizePreferenceData
    ),

  updateCategoryPreference: (category, preference, args) =>
    callForBody(
      'updateCategoryPreference',
      { category, preference, args: nativeArgs(args) },
      normalizePreferenceData
    ),

  updateChannelPreferenceInCategory: (channel, preference, category, args) =>
    callForBody(
      'updateChannelPreferenceInCategory',
      { channel, preference, category, args: nativeArgs(args) },
      normalizePreferenceData
    ),

  updateOverallChannelPreference: (channel, preference, args) =>
    callForBody(
      'updateOverallChannelPreference',
      { channel, preference, args: nativeArgs(args) },
      normalizePreferenceData
    ),

  updateDigestScheduleInCategory: (category, digestSchedule, args) =>
    callForBody(
      'updateDigestScheduleInCategory',
      {
        category,
        digestSchedule: toPlainData(digestSchedule) ?? null,
        args: nativeArgs(args),
      },
      normalizeCategory
    ),

  updatePropertiesInCategory: (category, properties, args) =>
    callForBody(
      'updatePropertiesInCategory',
      {
        category,
        properties: toPlainData(properties) ?? null,
        args: nativeArgs(args),
      },
      normalizeCategory
    ),
};
