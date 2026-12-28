import { isDictionary } from './native';
import type { Dictionary } from './types';

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// Written by hand because `atob` and `TextDecoder` aren't available on every
// JavaScript engine React Native runs on.
/* eslint-disable no-bitwise */
function base64UrlToUtf8(input: string): string {
  const base64 = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/[=]+$/, '');
  let encoded = '';
  let buffer = 0;
  let bits = 0;
  for (const char of base64) {
    const index = BASE64_CHARS.indexOf(char);
    if (index < 0) {
      throw new Error('Invalid base64');
    }
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      const byte = (buffer >> bits) & 0xff;
      buffer &= (1 << bits) - 1;
      encoded += '%' + byte.toString(16).padStart(2, '0');
    }
  }
  // Decodes the bytes as UTF-8; throws when they aren't.
  return decodeURIComponent(encoded);
}
/* eslint-enable no-bitwise */

/** The payload of a JWT, or an empty object when `token` isn't a JWT. */
export function decodeJwtPayload(token: string): Dictionary {
  try {
    const parts = token.split('.');
    const encodedPayload = parts[1];
    if (parts.length !== 3 || encodedPayload === undefined) {
      return {};
    }
    const payload: unknown = JSON.parse(base64UrlToUtf8(encodedPayload));
    return isDictionary(payload) ? payload : {};
  } catch {
    return {};
  }
}
