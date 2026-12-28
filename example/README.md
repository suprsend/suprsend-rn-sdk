# SuprSend React Native SDK example

An app that signs a user in, calls the SDK's methods and shows the user's notification preferences. It uses the SDK from the folder above, so changes to the SDK's JavaScript show up on reload and native changes after a rebuild.

| Screen | What it shows |
| :-- | :-- |
| Sign in | `SuprSend.identify`, with an optional tenant and signed user token. |
| Home | Channels, user properties, language, timezone, location and `SuprSend.track`. |
| Notification preferences | `SuprSend.user.preferences` and `SuprSend.emitter`. |
| Profile | `SuprSend.changeTenant` and `SuprSend.reset`. |

## Configuration

Copy `.env.example` to `.env` and set your SuprSend workspace public key (**ApiKeys → Public Keys** in the dashboard):

```
SUPRSEND_PUBLIC_KEY=your-public-key
```

The values are read when Metro builds the JavaScript. After changing `.env`, restart Metro with `yarn example start --reset-cache`.

## Run it

From the repository root:

```sh
yarn
```

```sh
yarn example start
```

In another terminal, for Android:

```sh
yarn example android
```

For iOS, install the pods once, then run:

```sh
cd example/ios && pod install
```

```sh
yarn example ios
```

## Sign in

**Sign in** identifies the user with the distinct id you type, and optionally a tenant. The session is saved on the device ([`src/services/AuthController.ts`](src/services/AuthController.ts)), and `SuprSend.identify` runs again on every launch because the SDK doesn't restore the user.

With **Use user token** ticked, the app first fetches a signed user token from your backend and passes a `refreshUserToken` callback that fetches a new one when it expires. Set the backend's base URL in `.env`:

```
SUPRSEND_AUTH_TOKEN_URL=http://localhost:8787
```

The app calls `GET {url}/authentication-token/{distinctId}` and expects `{ "token": "<jwt>" }` ([`src/services/AuthTokenService.ts`](src/services/AuthTokenService.ts)). On the Android emulator, `localhost` is the emulator itself: use `http://10.0.2.2:8787` to reach your computer.

## Preferences

**Home → Notification preferences** loads the user's preferences with `SuprSend.user.preferences`, lets you change categories, channels, digest schedules and overall channel preferences, and shows the server's result when `SuprSend.emitter` reports it.

## Location

**Home → Set location** asks for the location permission, reads the device's location with `@react-native-community/geolocation` ([`src/services/deviceLocation.ts`](src/services/deviceLocation.ts)) and sends it with `SuprSend.user.setLocation`, together with the permission state and the precision the user granted. The SDK doesn't read the location or ask for the permission itself.

## Deep links

The app registers the `com.suprsend://` URL scheme. A link opens the screen named by its host, so `com.suprsend://profile` opens the profile screen and `com.suprsend://preferences` the preferences ([`src/services/DeepLinkService.ts`](src/services/DeepLinkService.ts)). A link that arrives before sign-in has finished is opened afterwards.

Try one on the Android emulator:

```sh
adb shell am start -a android.intent.action.VIEW -d "com.suprsend://profile"
```

Or in the iOS simulator:

```sh
xcrun simctl openurl booted "com.suprsend://profile"
```

## Android push notifications (FCM)

The example builds without Firebase. To receive push, add your Firebase project's `google-services.json` to `android/app`. The Firebase app in it must have the package name `suprsend.reactnativesdk.example`. The Gradle files already have the plugin and the Firebase Messaging dependency from [Android Push Setup](../docs/ANDROID_PUSH_SETUP.md), and apply the plugin when the file is there.

The app asks for the notification permission on the Home screen (Android 13 and later).

## iOS push notifications (APNs)

Push is handled natively on iOS. The example already has the setup from [iOS Push Setup](../docs/IOS_PUSH_SETUP.md):

- [`ios/SuprsendReactNativeSdkExample/AppDelegate.swift`](ios/SuprsendReactNativeSdkExample/AppDelegate.swift) asks for the notification permission, registers for remote notifications, sends the APNs token to SuprSend and passes delivery, tap and foreground callbacks to `SuprSendClient.shared.push`.
- `ios/SuprsendReactNativeSdkExample/SuprsendReactNativeSdkExample.entitlements` declares `aps-environment`.
- `ios/SuprsendReactNativeSdkExample/Info.plist` enables the `remote-notification` background mode.

To run on a device you still need to:

1. Set your team in **Signing & Capabilities** for both targets, and enable the **Push Notifications** capability for the app's bundle id (`suprsend.reactnativesdk.example`) in your Apple Developer account.
2. Upload your APNs auth key or certificate to the SuprSend dashboard.

### Images in notifications

A Notification Service Extension is included (`ios/NotificationService/`), so SuprSend can show images in notifications and track their delivery. It is part of the Xcode project and the Podfile.

The extension can't read `.env`, so set the same public key in [`ios/NotificationService/NotificationService.swift`](ios/NotificationService/NotificationService.swift):

```swift
final class NotificationService: SuprSendNotificationService {
  override func publicKey() -> String { "your-public-key" }
}
```

### CocoaPods

This example builds its iOS dependencies with CocoaPods. Its [`ios/Podfile`](ios/Podfile) gets `SuprSendSwift` from GitHub with `suprsend_native_sdk!`, for the app and for the Notification Service Extension, and calls `suprsend_post_install`, as described in [iOS installation](../README.md#ios).

The SDK also works with Swift Package Manager, but this example can't be switched to it: `@react-native-community/geolocation`, which it uses for **Set location**, doesn't build as a Swift package.
