const REQUEST_TIMEOUT_MS = 15000;

/**
 * Fetches a SuprSend user token (JWT) from your backend. This is a demo
 * endpoint: in a real app the request must be authenticated.
 */
export class AuthTokenService {
  /** Base URL of your token endpoint, from SUPRSEND_AUTH_TOKEN_URL in .env. */
  readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.trim().replace(/\/+$/, '');
  }

  get isConfigured(): boolean {
    return this.baseUrl !== '';
  }

  /**
   * Returns the user token for `distinctId`, or `null` if it can't be fetched.
   * A `tenantId` is passed to the backend as a query parameter.
   */
  async fetchUserToken(
    distinctId: string,
    tenantId?: string | null
  ): Promise<string | null> {
    if (!this.isConfigured) {
      return null;
    }
    let url = `${this.baseUrl}/authentication-token/${encodeURIComponent(distinctId)}`;
    if (tenantId != null && tenantId !== '') {
      url += `?tenant_id=${encodeURIComponent(tenantId)}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (response.status !== 200) {
        return null;
      }
      const body: unknown = await response.json();
      const token =
        typeof body === 'object' && body !== null
          ? (body as { token?: unknown }).token
          : undefined;
      return typeof token === 'string' && token !== '' ? token : null;
    } catch {
      // Network and parse errors: the caller decides how to go on.
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
