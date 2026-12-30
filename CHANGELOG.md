# Changelog

## 3.0.0

A rewrite on the current native SuprSend SDKs: Android `com.suprsend:native` 3.1.0 and iOS `SuprSendSwift` 2.2.0. It has the same methods as the SuprSend web and Flutter SDKs.

This version has breaking changes. Refer the [migration guide](docs/MIGRATION_FROM_V2.md) to upgrade from v2.

### Breaking changes

- **Requirements:** React Native 0.73+, iOS 15.0+, Android `minSdk` 21.
- **Configured from JavaScript** with `SuprSend.configure(publicKey)`. Remove the native initialization (`SSApi.init`, `SuprSendSDKConfiguration`).
- **Authentication** uses the workspace public key and, in enhanced security mode, a signed `userToken`. The workspace secret is no longer used in the app.
- **Every method returns a `Promise` of an `ApiResponse`** (`{ status, statusCode, error: { type, message }, body }`) instead of nothing. Failures are reported in the response; the promises don't reject.
- **Call `SuprSend.identify` on every app launch.** The SDK doesn't restore the user between launches.
- **Renamed methods:** `setEmail`/`unSetEmail`, `setSms`/`unSetSms`, `setWhatsApp`/`unSetWhatsApp` are now `addEmail`/`removeEmail`, `addSMS`/`removeSMS`, `addWhatsapp`/`removeWhatsapp`; `unSet` is `unset`; the FCM token methods are `user.addPush`/`user.removePush`; `reset({ unsubscribe_push })` is `reset({ unsubscribePush })`.
- **Removed methods:** `purchaseMade`, `setSuperProperties`, `unSetSuperProperty`, `flush`, `setLogLevel`, `showNotification`, `askNotificationPermission`, `initXiaomi`, `setAndroidXiaomiPush`, `unSetAndroidXiaomiPush`.
- **iOS apps that build with CocoaPods must add two lines to `ios/Podfile`.** The SDK needs `SuprSendSwift` 2.2.0+, which CocoaPods' own registry (now read-only) doesn't have, so the Podfile gets it from GitHub. See [iOS installation](README.md#ios).
- **iOS push setup changed.** See [iOS Push Setup](docs/IOS_PUSH_SETUP.md).

### Added

- Works on the New Architecture, as a Turbo Native Module, and on the legacy architecture.
- iOS builds with Swift Package Manager (React Native 0.89+) as well as CocoaPods.
- Notification preferences: `SuprSend.user.preferences`, with `SuprSend.emitter` for `preferences_updated` and `preferences_error`.
- Tenants: `tenantId` in `identify` and `track`, and `changeTenant`.
- `refreshUserToken` in `identify`, to get a new user token when the current one expires.
- `isIdentified`, `getDistinctId`.
- `user.addSlack`, `user.removeSlack`, `user.addMSTeams`, `user.removeMSTeams`, `user.setPreferredLanguage`, `user.setTimezone`, `user.setLocation`.
- `user.increment` works on iOS.
- TypeScript types for every option, response and preference model.
