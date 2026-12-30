# Migrating to v3 from v2

Migrating from v2 to v3 has breaking changes, as we have made some architectural level changes. v3 is built on the current native SuprSend SDKs (Android 3.x and iOS `SuprSendSwift` 2.x) and has the same methods as the SuprSend web and Flutter SDKs. Following are changes in detail:

### Installation

v3 requires React Native 0.73+, iOS 15.0+ and Android `minSdk` 21. It works on the New Architecture and on the legacy architecture.

```sh
npm install @suprsend/react-native-sdk@^3.0.0
```

**iOS.** Set the deployment target to 15.0 or later. If your app builds with CocoaPods, v3 also needs two lines in `ios/Podfile`, because CocoaPods' own registry is read-only and doesn't have the native SDK version v3 uses. See [iOS installation](../README.md#ios). Then run `pod install` inside the `ios` folder.

**Android.** Nothing to add.

<br />

### Initializing SDK

v2 needed platform-specific initialization: `SSApi.init` in your Android `MainApplication` and `SuprSendSDKConfiguration` in `AppDelegate`.

In v3 the SDK is configured once from JavaScript when the app starts, and all SDK methods can be used only after that. Remove the v2 native initialization code from both platforms.

```ts
// index.js or App.tsx (v3)
import SuprSend from '@suprsend/react-native-sdk';

SuprSend.configure('YOUR_PUBLIC_KEY');
```

```text
// MainApplication.java (v2) — remove
SSApi.Companion.init(this, workspace_key, workspace_secret);

// AppDelegate.mm (v2) — remove
SuprSendSDKConfiguration* configuration = [[SuprSendSDKConfiguration alloc] initWithKey:@workspace_key secret:@workspace_secret baseUrl:nil];
[SuprSend.shared configureWithConfiguration:configuration launchOptions:launchOptions];
```

<br />

### Authentication changes

In v2, workspace key and workspace secret are used to authenticate requests made to SuprSend which is not so secure. They were also passed in native code, which means the secret was shipped inside your app binary.

In v3 we have changed authentication to use public API Key (**ApiKeys → Public Keys** in dashboard) and Signed User Token. `userToken` is mandatory when enhanced security mode is on — refer [docs](https://docs.suprsend.com/docs/client-authentication#enhanced-security-mode-with-signed-user-token) to create it.

```ts
// v3
SuprSend.configure('YOUR_PUBLIC_KEY');

await SuprSend.identify('user-distinct-id', { userToken: jwt });
```

```ts
// v2 — user identified without any token
Suprsend.identify('user-distinct-id');
```

Call `identify` after login and again on every app launch: v3 doesn't restore the user between launches.

<br />

### Asynchronous methods

In v2 all methods used to be fire-and-forget and have returned nothing. In background SDK used to batch requests and make API calls.

In v3 every method returns a `Promise` of an [`ApiResponse`](../README.md#api-response), so you can read the result of the API call. Calls you don't `await` run in parallel, so `await` the ones whose order matters: `identify` before calls that need the user, and `reset` before the next `identify`.

```ts
// v3
const response = await SuprSend.track('test');

console.log(response.status); // 'success' or 'error'
```

```ts
// v2 — fire-and-forget, no response to inspect
Suprsend.track('test');
```

<br />

### Renamed methods

The default export is now written `SuprSend`, channel methods changed from `set`/`unSet` to `add`/`remove`, and push methods are no longer platform-specific.

| v2                                           | v3                                                  |
| :------------------------------------------- | :-------------------------------------------------- |
| `Suprsend.identify(uniqueId)`                | `SuprSend.identify(distinctId, { userToken: jwt })` |
| `Suprsend.reset({ unsubscribe_push: true })` | `SuprSend.reset({ unsubscribePush: true })`         |
| `Suprsend.setLogLevel(LogLevel.VERBOSE)`     | `SuprSend.enableLogging()`                          |
| `Suprsend.user.setEmail(email)`              | `SuprSend.user.addEmail(email)`                     |
| `Suprsend.user.unSetEmail(email)`            | `SuprSend.user.removeEmail(email)`                  |
| `Suprsend.user.setSms(mobile)`               | `SuprSend.user.addSMS(mobile)`                      |
| `Suprsend.user.unSetSms(mobile)`             | `SuprSend.user.removeSMS(mobile)`                   |
| `Suprsend.user.setWhatsApp(mobile)`          | `SuprSend.user.addWhatsapp(mobile)`                 |
| `Suprsend.user.unSetWhatsApp(mobile)`        | `SuprSend.user.removeWhatsapp(mobile)`              |
| `Suprsend.user.unSet(keys)`                  | `SuprSend.user.unset(keys)`                         |
| `Suprsend.user.setAndroidFcmPush(token)`     | `SuprSend.user.addPush(token)`                      |
| `Suprsend.user.unSetAndroidFcmPush(token)`   | `SuprSend.user.removePush(token)`                   |

`track` and the user property methods (`set`, `setOnce`, `increment`, `append`, `remove`) keep their names, but now they return a response. `increment` now works on iOS too.

<br />

### Removed methods

| Removed in v3                                     | What to use instead                                                                           |
| :------------------------------------------------ | :-------------------------------------------------------------------------------------------- |
| `purchaseMade(properties)`                        | `track('$purchase_made', properties)`                                                         |
| `setSuperProperties` / `unSetSuperProperty`       | Pass these properties as individual event properties in `track`.                              |
| `flush()`                                         | Nothing to flush — each call reaches SuprSend when you await it.                              |
| `setLogLevel(level)` and `LogLevel`               | `enableLogging()`, which turns on verbose logs.                                               |
| `showNotification(payload)`                       | Nothing — the SuprSend messaging service displays notifications and tracks them for you.      |
| `askNotificationPermission()`                     | React Native's `PermissionsAndroid.request`; see [Android Push Setup](ANDROID_PUSH_SETUP.md). |
| `initXiaomi` and `setAndroidXiaomiPush` / `unSet` | Nothing — the native Android SDK no longer has Xiaomi push.                                   |

<br />

### Push notification setup changes

Push is still configured natively on each platform, but the integration steps changed. Refer [Android Push Setup](ANDROID_PUSH_SETUP.md) and [iOS Push Setup](IOS_PUSH_SETUP.md) for the complete v3 steps.

**Android** — Firebase setup stays the same. The SDK now registers `app.suprsend.fcm.SSFirebaseMessagingService` in your manifest for you, so you can remove your own `<service>` entry for it. Remove the `SSApi.init` call and any manual token or notification handling.

**iOS** — remove the v2 import (`#import <SuprSendSdk/SuprSendSdk-Swift.h>`) and the `SuprSendSDKConfiguration` code from `AppDelegate`. Permission is requested with the standard `UNUserNotificationCenter` APIs, and the APNs token and notification callbacks are forwarded from `AppDelegate` through `SuprSendReactNativePush` (Objective-C) or `SuprSendClient.shared` (Swift). The v2 pods (`SuprsendCore`, `SuprSendSdk`) are replaced by `SuprSendSwift`. A Notification Service Extension now extends `SuprSendNotificationService` and only overrides `publicKey()`.

<br />

### Newly added in v3

| Method                                                | Description                                                        |
| :---------------------------------------------------- | :----------------------------------------------------------------- |
| `SuprSend.identify(id, { tenantId })`                 | Scopes the user's activity to a tenant in multi-tenant workspaces. |
| `SuprSend.changeTenant(tenantId)`                     | Switches the active tenant of an identified user.                  |
| `SuprSend.identify(id, { refreshUserToken })`         | Returns a new `userToken` when the existing one expires.           |
| `SuprSend.isIdentified()`                             | Whether a user is currently identified.                            |
| `SuprSend.getDistinctId()`                            | Returns the `distinctId` of the identified user.                   |
| `SuprSend.track(event, properties, { tenantId })`     | Attributes one event to a tenant.                                  |
| `SuprSend.user.addSlack` / `addMSTeams` and `remove…` | Slack and Microsoft Teams channels.                                |
| `SuprSend.user.setPreferredLanguage(lang)`            | Sets the user's preferred language for notifications.              |
| `SuprSend.user.setTimezone(tz)`                       | Sets the user's timezone.                                          |
| `SuprSend.user.setLocation(location)`                 | Sends the user's location.                                         |
| `SuprSend.user.preferences`                           | Notification [preferences](PREFERENCES.md), with `SuprSend.emitter` for updates. |

<br />

After migrating please test all library methods to see if everything is working properly. If you face any issue in migration process please reach out to us on our [slack community](https://join.slack.com/t/suprsendcommunity/shared_invite/zt-3932rw936-XNWY1RC8bsffh4if4ZyoXQ) or drop an email to us on [support@suprsend.com](mailto:support@suprsend.com)
