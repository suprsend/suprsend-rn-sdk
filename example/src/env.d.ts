// The values in .env, made importable by react-native-dotenv (see
// babel.config.js). A value that isn't in .env is undefined.
declare module '@env' {
  /** Your SuprSend workspace public key. */
  export const SUPRSEND_PUBLIC_KEY: string | undefined;
  /** Optional custom SuprSend API host. */
  export const SUPRSEND_HOST: string | undefined;
  /** Optional base URL of the backend endpoint that mints user tokens. */
  export const SUPRSEND_AUTH_TOKEN_URL: string | undefined;
}
