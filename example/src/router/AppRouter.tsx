import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import type { AuthController } from '../services/AuthController';

/** The app's screens. In-app navigation and deep links both use these. */
export const Routes = {
  splash: '/splash',
  login: '/login',
  home: '/home',
  profile: '/profile',
  preferences: '/preferences',
} as const;

export type Route = (typeof Routes)[keyof typeof Routes];

/**
 * The app's URL scheme, registered with the OS in AndroidManifest.xml and
 * Info.plist. `com.suprsend://profile` opens the profile screen.
 */
export const DEEP_LINK_SCHEME = 'com.suprsend';

const KNOWN_ROUTES: readonly string[] = Object.values(Routes);

// A location is a route with an optional query: "/profile?tab=1".
function routeOf(location: string): string {
  return location.split(/[?#]/)[0] ?? location;
}

/**
 * Maps a deep link to a location: the host becomes the path, so
 * `com.suprsend://profile` is `/profile`. Returns `null` for a URL that isn't
 * one of the app's.
 */
export function locationForDeepLink(url: string): string | null {
  const match = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)(\?[^#]*)?/i.exec(
    url
  );
  const scheme = match?.[1];
  const host = match?.[2];
  if (scheme?.toLowerCase() !== DEEP_LINK_SCHEME || !host) {
    return null;
  }
  const path = match?.[3] === '/' ? '' : (match?.[3] ?? '');
  return `/${host}${path}${match?.[4] ?? ''}`;
}

/**
 * The stack of open screens. Every change goes through `redirect`, which
 * keeps signed-out users on the login screen.
 */
export class AppRouter {
  private readonly auth: AuthController;
  private readonly listeners = new Set<() => void>();
  private stack: readonly string[] = [Routes.splash];

  constructor(auth: AuthController) {
    this.auth = auth;
    // Checks again when the user signs in or out.
    auth.subscribe(() => this.setStack(this.stack));
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStack = (): readonly string[] => this.stack;

  canPop(): boolean {
    return this.stack.length > 1;
  }

  /** Opens `location` on top of the current screen. */
  push(location: string): void {
    if (this.isKnown(location)) {
      this.setStack([...this.stack, location]);
    }
  }

  /** Closes the current screen. */
  pop(): void {
    if (this.canPop()) {
      this.setStack(this.stack.slice(0, -1));
    }
  }

  /** Shows `location` in place of every open screen. */
  go(location: string): void {
    if (this.isKnown(location)) {
      this.setStack([location]);
    }
  }

  private isKnown(location: string): boolean {
    return KNOWN_ROUTES.includes(routeOf(location));
  }

  // Where to go in place of `location`, or `null` to stay there.
  private redirect(location: string): string | null {
    const route = routeOf(location);
    const { loading, distinctId } = this.auth.getSession();

    // The session is still being restored: wait on the splash screen, and
    // remember a deep link to open after sign-in.
    if (loading) {
      if (route !== Routes.splash) {
        this.auth.setPendingLocation(location);
      }
      return route === Routes.splash ? null : Routes.splash;
    }

    // Not signed in: only the login screen. The location isn't remembered,
    // or a logout would come back to the screen it was made from.
    if (distinctId === null) {
      return route === Routes.login ? null : Routes.login;
    }

    // Signed in: the splash and login screens lead on to the remembered
    // deep link, or Home.
    if (route === Routes.splash || route === Routes.login) {
      const pending = this.auth.takePendingLocation();
      return pending !== null && this.isKnown(pending) ? pending : Routes.home;
    }
    return null;
  }

  private setStack(next: readonly string[]): void {
    const top = next[next.length - 1] ?? Routes.splash;
    const target = this.redirect(top);
    const stack = target === null ? next : [target];
    const changed =
      stack.length !== this.stack.length ||
      stack.some((location, index) => location !== this.stack[index]);
    if (!changed) {
      return;
    }
    this.stack = stack;
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}

const RouterContext = createContext<AppRouter | null>(null);

/** The router, for screens that open or close other screens. */
export function useRouter(): AppRouter {
  const router = useContext(RouterContext);
  if (router === null) {
    throw new Error('useRouter must be used inside a RouterView');
  }
  return router;
}

/**
 * Shows the router's screens. `renderScreen` builds the screen for a route.
 * Screens under the top one stay mounted, so they keep their state.
 */
export function RouterView({
  router,
  renderScreen,
}: {
  router: AppRouter;
  renderScreen: (route: Route) => ReactNode;
}) {
  const stack = useSyncExternalStore(router.subscribe, router.getStack);

  // The Android back button closes the top screen, or leaves the app.
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!router.canPop()) {
          return false;
        }
        router.pop();
        return true;
      }
    );
    return () => subscription.remove();
  }, [router]);

  return (
    <RouterContext.Provider value={router}>
      {stack.map((location, index) => (
        <View
          key={`${index}:${location}`}
          style={[
            StyleSheet.absoluteFill,
            index !== stack.length - 1 && styles.hidden,
          ]}
        >
          {renderScreen(routeOf(location) as Route)}
        </View>
      ))}
    </RouterContext.Provider>
  );
}

const styles = StyleSheet.create({
  hidden: {
    display: 'none',
  },
});
