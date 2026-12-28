import {
  invokeNative,
  isConfigured,
  isDictionary,
  isNativeModuleAvailable,
  type NativeReply,
} from './native';
import type {
  ApiResponse,
  CategoriesData,
  Category,
  CategoryDigestSchedule,
  CategoryProperty,
  Dictionary,
  PreferenceData,
} from './types';

export function validationError<Body = undefined>(
  message: string
): ApiResponse<Body> {
  return { status: 'error', error: { type: 'VALIDATION_ERROR', message } };
}

function unknownError<Body = undefined>(
  message: string,
  statusCode?: number
): ApiResponse<Body> {
  const response: ApiResponse<Body> = {
    status: 'error',
    error: { type: 'UNKNOWN_ERROR', message },
  };
  if (statusCode !== undefined) {
    response.statusCode = statusCode;
  }
  return response;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Turns the native module's reply into a response. No reply is a success. */
export function toApiResponse<Body = undefined>(
  reply: NativeReply | null | undefined
): ApiResponse<Body> {
  if (reply == null) {
    return { status: 'success' };
  }
  const isSuccess =
    typeof reply.status !== 'string' ||
    reply.status.toLowerCase() === 'success';
  const response: ApiResponse<Body> = {
    status: isSuccess ? 'success' : 'error',
  };
  if (typeof reply.statusCode === 'number') {
    response.statusCode = reply.statusCode;
  }
  if (!isSuccess || reply.errorType != null || reply.errorMessage != null) {
    response.error = {};
    if (typeof reply.errorType === 'string') {
      response.error.type = reply.errorType;
    }
    if (typeof reply.errorMessage === 'string') {
      response.error.message = reply.errorMessage;
    }
  }
  return response;
}

/**
 * Turns a native preference reply into a response. The body arrives as a JSON
 * string; one that can't be parsed makes the response an error.
 */
export function toBodyResponse<Body>(
  reply: NativeReply | null | undefined,
  normalize: (json: Dictionary) => Body
): ApiResponse<Body> {
  const response = toApiResponse<Body>(reply);
  const body = reply?.body;
  if (typeof body !== 'string' || body === '') {
    return response;
  }
  try {
    const json: unknown = JSON.parse(body);
    if (isDictionary(json)) {
      response.body = normalize(json);
    }
    return response;
  } catch (error) {
    return unknownError(
      `Invalid preference data: ${errorMessage(error)}`,
      response.statusCode
    );
  }
}

// Without this check the native SDKs answer a call made before `configure`
// with errors that don't say what is wrong. When the native module is missing,
// the call goes on and fails with the linking error instead.
function notConfigured<Body = undefined>(): ApiResponse<Body> | undefined {
  return isNativeModuleAvailable() && !isConfigured()
    ? validationError<Body>(
        "SuprSend isn't configured. Call SuprSend.configure before any other method"
      )
    : undefined;
}

/** Calls the native module; a call that can't be made becomes an error response. */
export async function call(
  method: string,
  args?: Dictionary
): Promise<ApiResponse> {
  const early = notConfigured();
  if (early !== undefined) {
    return early;
  }
  try {
    return toApiResponse(await invokeNative(method, args));
  } catch (error) {
    return unknownError(errorMessage(error));
  }
}

/** Like {@link call}, for the preference methods that return a body. */
export async function callForBody<Body>(
  method: string,
  args: Dictionary,
  normalize: (json: Dictionary) => Body
): Promise<ApiResponse<Body>> {
  const early = notConfigured<Body>();
  if (early !== undefined) {
    return early;
  }
  try {
    return toBodyResponse(await invokeNative(method, args), normalize);
  } catch (error) {
    return unknownError(errorMessage(error));
  }
}

/**
 * Copies `value` the way JSON would, so only plain data crosses to native:
 * `undefined` and functions are dropped and dates become ISO strings.
 * Returns `undefined` when it can't be done (a circular structure, say).
 */
export function toPlainData<T>(value: T): T | undefined {
  try {
    const json = JSON.stringify(value);
    return json === undefined ? undefined : (JSON.parse(json) as T);
  } catch {
    return undefined;
  }
}

// region preference bodies
//
// Both native SDKs send SuprSend's snake_case preference JSON, with two
// differences that are evened out here: Android sends every digest schedule a
// category offers as `digest_schedule_options` and its properties as a list,
// iOS sends only the active `digest_schedule` and a single `properties`
// object. Parsing is lenient like the native SDKs: a malformed schedule or
// property is skipped instead of failing the whole response.

function toList(value: unknown): Dictionary[] | undefined {
  const items = isDictionary(value) ? [value] : value;
  return Array.isArray(items) ? items.filter(isDictionary) : undefined;
}

const SCHEDULE_FIELDS = ['weekdays', 'monthdays', 'time', 'dtstart'] as const;

function normalizeSchedule(raw: Dictionary): CategoryDigestSchedule | null {
  if (typeof raw.id !== 'string') {
    return null;
  }
  const schedule: Dictionary = { ...raw };
  for (const key of SCHEDULE_FIELDS) {
    const field = schedule[key];
    // The server sends "" for a value the user hasn't set.
    if (isDictionary(field) && field.value === '') {
      schedule[key] = { ...field, value: null };
    }
  }
  return schedule as unknown as CategoryDigestSchedule;
}

export function normalizeCategory(raw: Dictionary): Category {
  const { digest_schedule, digest_schedule_options, properties, ...rest } = raw;
  const category: Dictionary = rest;

  const schedules = toList(digest_schedule_options ?? digest_schedule);
  if (schedules !== undefined) {
    category.digest_schedule_options = schedules
      .map(normalizeSchedule)
      .filter((schedule) => schedule !== null);
  }

  const propertyList = toList(properties);
  if (propertyList !== undefined) {
    category.properties = propertyList.filter(
      (property) => typeof property.key === 'string'
    ) as unknown as CategoryProperty[];
  }

  return category as unknown as Category;
}

export function normalizePreferenceData(raw: Dictionary): PreferenceData {
  const data: Dictionary = { ...raw };
  if (Array.isArray(raw.sections)) {
    data.sections = raw.sections.filter(isDictionary).map((section) =>
      Array.isArray(section.subcategories)
        ? {
            ...section,
            subcategories: section.subcategories
              .filter(isDictionary)
              .map(normalizeCategory),
          }
        : section
    );
  }
  return data as PreferenceData;
}

export function normalizeCategories(raw: Dictionary): CategoriesData {
  return {
    ...raw,
    results: Array.isArray(raw.results)
      ? raw.results.filter(isDictionary).map(normalizeCategory)
      : [],
  } as CategoriesData;
}

// endregion
