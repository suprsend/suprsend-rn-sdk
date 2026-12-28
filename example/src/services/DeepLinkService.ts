import { Linking, type EmitterSubscription } from 'react-native';

import { locationForDeepLink, type AppRouter } from '../router/AppRouter';

/**
 * Receives the app's deep links (the `com.suprsend://` scheme) from the OS and
 * passes them to the router, which decides what to show.
 */
export class DeepLinkService {
  private readonly router: AppRouter;
  private subscription: EmitterSubscription | null = null;

  constructor(router: AppRouter) {
    this.router = router;
  }

  async init(): Promise<void> {
    // Links that arrive while the app is running.
    const subscription = Linking.addEventListener('url', ({ url }) =>
      this.handle(url)
    );
    this.subscription = subscription;

    // The link that started the app, if any.
    const initialUrl = await Linking.getInitialURL();
    if (initialUrl != null && this.subscription === subscription) {
      this.handle(initialUrl);
    }
  }

  dispose(): void {
    this.subscription?.remove();
    this.subscription = null;
  }

  private handle(url: string): void {
    const location = locationForDeepLink(url);
    console.log(
      `[SuprSend example] deep link ${url} -> ${location ?? 'ignored'}`
    );
    if (location !== null) {
      // go() replaces what is shown, so opening the same link twice doesn't
      // stack the screen twice.
      this.router.go(location);
    }
  }
}
