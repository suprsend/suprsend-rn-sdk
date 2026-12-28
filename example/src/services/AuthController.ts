import AsyncStorage from '@react-native-async-storage/async-storage';
import SuprSend, { type ApiResponse } from '@suprsend/react-native-sdk';

import type { AuthTokenService } from './AuthTokenService';

const DISTINCT_ID_KEY = 'suprsend_distinct_id';
const USE_USER_TOKEN_KEY = 'suprsend_use_user_token';
const TENANT_ID_KEY = 'suprsend_tenant_id';

/** The signed-in user. `loading` is true until `restore` has finished. */
export interface Session {
  loading: boolean;
  distinctId: string | null;
  tenantId: string | null;
}

export interface LoginOptions {
  /** Fetch a signed user token from your backend and keep it refreshed. */
  useUserToken?: boolean;
  tenantId?: string | null;
}

/**
 * Holds the SuprSend session and tells its listeners when it changes, so the
 * router reacts to sign-in and sign-out.
 */
export class AuthController {
  private readonly tokenService: AuthTokenService;
  private readonly listeners = new Set<() => void>();
  private session: Session = {
    loading: true,
    distinctId: null,
    tenantId: null,
  };

  // A deep link that arrived during startup; the router opens it after sign-in.
  private pendingLocation: string | null = null;

  constructor(tokenService: AuthTokenService) {
    this.tokenService = tokenService;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSession = (): Session => this.session;

  setPendingLocation(location: string): void {
    this.pendingLocation = location;
  }

  takePendingLocation(): string | null {
    const location = this.pendingLocation;
    this.pendingLocation = null;
    return location;
  }

  /**
   * Restores the session saved on this device. The native SDKs don't restore
   * the user, so `identify` runs on every launch. Returns its response, or
   * `null` when no session was saved.
   */
  async restore(): Promise<ApiResponse | null> {
    let distinctId: string | null = null;
    let tenantId: string | null = null;
    let response: ApiResponse | null = null;
    try {
      const saved = await AsyncStorage.getMany([
        DISTINCT_ID_KEY,
        USE_USER_TOKEN_KEY,
        TENANT_ID_KEY,
      ]);
      distinctId = saved[DISTINCT_ID_KEY] ?? null;
      tenantId = saved[TENANT_ID_KEY] ?? null;
      if (distinctId !== null) {
        response = await this.identify(
          distinctId,
          saved[USE_USER_TOKEN_KEY] === 'true',
          tenantId
        );
      }
    } catch (error) {
      console.warn('[SuprSend example] could not restore the session', error);
    }
    this.setSession({ loading: false, distinctId, tenantId });
    return response;
  }

  /**
   * Identifies the user and saves the session. The user is signed in to the
   * app whatever `identify` answers; the response is returned so the caller
   * can show a failure.
   */
  async login(
    distinctId: string,
    { useUserToken = false, tenantId = null }: LoginOptions = {}
  ): Promise<ApiResponse> {
    const response = await this.identify(distinctId, useUserToken, tenantId);
    await AsyncStorage.setMany({
      [DISTINCT_ID_KEY]: distinctId,
      [USE_USER_TOKEN_KEY]: String(useUserToken),
    });
    await this.saveTenant(tenantId);
    this.setSession({ loading: false, distinctId, tenantId });
    return response;
  }

  /**
   * Switches the active tenant of the current session and saves it for
   * `restore`. A `null` tenantId clears it. Pass `pushTokenAction` (`copy` or
   * `move`) to `SuprSend.changeTenant` to also attach this device's push
   * token to the new tenant.
   */
  async changeTenant(tenantId: string | null): Promise<ApiResponse> {
    const response = await SuprSend.changeTenant(tenantId);
    if (response.status !== 'success') {
      return response;
    }
    await this.saveTenant(tenantId);
    this.setSession({ ...this.session, tenantId });
    return response;
  }

  async logout(): Promise<void> {
    await SuprSend.reset();
    await AsyncStorage.removeMany([
      DISTINCT_ID_KEY,
      USE_USER_TOKEN_KEY,
      TENANT_ID_KEY,
    ]);
    // A logout shouldn't open a remembered deep link at the next sign-in.
    this.pendingLocation = null;
    this.setSession({ loading: false, distinctId: null, tenantId: null });
  }

  // A plain identify when `useUserToken` is false. Otherwise fetches a signed
  // token first and sets a callback that fetches a new one when it expires.
  private async identify(
    distinctId: string,
    useUserToken: boolean,
    tenantId: string | null
  ): Promise<ApiResponse> {
    if (!useUserToken) {
      return SuprSend.identify(distinctId, { tenantId: tenantId ?? undefined });
    }
    const userToken = await this.tokenService.fetchUserToken(
      distinctId,
      tenantId
    );
    return SuprSend.identify(distinctId, {
      userToken: userToken ?? undefined,
      tenantId: tenantId ?? undefined,
      // fetchUserToken returns null when it can't get a token, which tells the
      // SDK that no new token is available.
      refreshUserToken: this.tokenService.isConfigured
        ? () => this.tokenService.fetchUserToken(distinctId, tenantId)
        : undefined,
    });
  }

  private async saveTenant(tenantId: string | null): Promise<void> {
    if (tenantId !== null) {
      await AsyncStorage.setItem(TENANT_ID_KEY, tenantId);
    } else {
      await AsyncStorage.removeItem(TENANT_ID_KEY);
    }
  }

  private setSession(session: Session): void {
    this.session = session;
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
