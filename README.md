# SuprSend React Native SDK

This SDK is used to integrate SuprSend features like Mobile Push and Preferences in to your React Native application.

> 📘 This is v3 of @suprsend/react-native-sdk
>
> - Upgrading from v2? Please refer the migration guide [here](docs/MIGRATION_FROM_V2.md).
> - Documentation for v2 of this sdk is available [here](https://github.com/suprsend/suprsend-rn-sdk-old/blob/main/README.md).

## Documentation

| Guide | What it covers |
| :--- | :--- |
| This page | Installation, configuring the SDK, authenticating users, tenants and responses. |
| [Events and User methods](docs/EVENTS_AND_USER_METHODS.md) | `track`, user channels (email, SMS, WhatsApp, Slack, MS Teams, push) and user properties. |
| [Preferences](docs/PREFERENCES.md) | Reading and updating notification preferences, digest schedules and category properties. |
| [Android Push Setup (FCM)](docs/ANDROID_PUSH_SETUP.md) | Firebase setup and the SuprSend messaging service. |
| [iOS Push Setup (APNs)](docs/IOS_PUSH_SETUP.md) | Capabilities, `AppDelegate` and the Notification Service Extension. |
| [Migrating from v2](docs/MIGRATION_FROM_V2.md) | Changes between v2 and v3 of this SDK. |
| [Changelog](CHANGELOG.md) | What changed in each release. |

The [example app](example/) shows these methods in a working app.

## Installation

```sh
npm install @suprsend/react-native-sdk
# or
yarn add @suprsend/react-native-sdk
```

**Requirements:** React Native 0.73+, iOS 15.0+, Android minSdk 21.

The SDK works on the New Architecture, as a Turbo Native Module, and on the legacy architecture. It has native code, so it needs a development build: it doesn't run in Expo Go.

### Android

Nothing to add. The native SuprSend SDK comes from Maven Central, which React Native projects already use.

### iOS

Set the iOS deployment target to 15.0 or later. Apps created with React Native 0.76+ already have it. For older apps, set `platform :ios, '15.0'` in `ios/Podfile` and the app target's **Minimum Deployments** in Xcode.

The SDK works with Swift Package Manager (SwiftPM) and with CocoaPods. Use the one your app builds its iOS dependencies with:

| Your app | Package manager |
| --- | --- |
| Created with React Native 0.89+, or moved to SwiftPM with `npx react-native spm add --deintegrate` | SwiftPM |
| Any other setup | CocoaPods |

#### SwiftPM

Nothing to add. React Native links the SDK's Swift package, which fetches `suprsend-swift-sdk` 2.2.1 or newer. After installing the npm package, run:

```sh
npx react-native spm
```

#### CocoaPods

The SDK needs the `SuprSendSwift` pod, 2.2.1 or newer. CocoaPods' own registry is read-only and doesn't have that version, so your Podfile gets it from GitHub. Add the two lines marked below to `ios/Podfile`, then run `pod install` in the `ios` folder:

```ruby
require_relative '../node_modules/@suprsend/react-native-sdk/scripts/suprsend_pods' # add this line

target 'MyApp' do
  config = use_native_modules!

  suprsend_native_sdk! # add this line

  # ...
end
```

`suprsend_native_sdk!` pins the version of the native SDK that matches the installed `@suprsend/react-native-sdk`, so upgrading the npm package never needs a Podfile change. It is the same as writing this line yourself:

```ruby
pod 'SuprSendSwift', :git => 'https://github.com/suprsend/suprsend-swift-sdk.git', :tag => '2.2.1'
```

Without it, `pod install` fails with the error below. CocoaPods then suggests `pod repo update`, which doesn't help; the fix is the line above.

```
[!] CocoaPods could not find compatible versions for pod "SuprSendSwift":
  In Podfile:
    SuprSendReactNative (from `../node_modules/@suprsend/react-native-sdk`) was resolved to 3.0.0, which depends on
      SuprSendSwift (>= 2.2.1, ~> 2.2)
```

Add it only when your app builds with CocoaPods. With SwiftPM it would link the native SDK twice.

## Integration Steps

### Step 1: Configure the SDK

Configure SuprSend once, when your app starts, for example at the top of `index.js` or `App.tsx`. All the other methods can be used only after this: before it they return a `VALIDATION_ERROR`.

```ts
import SuprSend from '@suprsend/react-native-sdk';

SuprSend.configure('YOUR_PUBLIC_KEY');
```

```ts
// with options
SuprSend.configure('YOUR_PUBLIC_KEY', { appName: 'My App', appVersion: '1.2.0' });
```

| Parameter            | Description                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `publicKey*`         | **Required.** Your workspace public key from the SuprSend dashboard (**ApiKeys → Public Keys**). An empty key throws an `Error`. |
| `options.host`       | Optional. Custom SuprSend API host; only needed for self-hosted or region-specific setups.                                        |
| `options.appName`    | Optional. Your app's name, sent with requests to identify the app.                                                                |
| `options.appVersion` | Optional. Your app's version, sent with requests together with `appName`.                                                         |

### Step 2: Authenticate User

Authenticate user so that all the actions performed after authenticating will be w.r.t that user. This is mandatory step and need to be called before using any other method. Call it after login and again on every app launch: the SDK doesn't restore the user between launches.

```ts
const response = await SuprSend.identify('user-distinct-id', {
  userToken: jwt, // only needed in production environments for security
  tenantId: 'tenant-id', // only needed in multi-tenant workspaces
  refreshUserToken: async (oldUserToken, tokenPayload) => {
    return await myBackend.fetchSuprSendToken();
  },
});
```

| Properties               | Description                                                                                                                                                                                                                               |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| distinctId\*             | Unique identifier to identify a user across platform.                                                                                                                                                                                     |
| options.userToken        | Mandatory when enhanced security mode is on. This is ES256 JWT token generated in your server-side. Refer [docs](https://docs.suprsend.com/docs/client-authentication#enhanced-security-mode-with-signed-user-token) to create userToken. |
| options.tenantId         | Needed only when your workspace has multiple tenants/brands. Scopes the identified users activity to that tenant. Its value must match `scope.tenant_id` in the `userToken` payload, else it raises a scoping error.                      |
| options.refreshUserToken | This function is called by SDK internally to get new userToken when existing user token is expired. The returned string is used as the new userToken. Return `null` if a new token can't be fetched. Errors it throws are logged with `console.error`. It gets 30 seconds to answer. |

Wait for `identify` to finish before calling other methods. Until it has succeeded they return a `VALIDATION_ERROR`, because no user is authenticated. `identify` returns an [`ApiResponse`](#api-response), so you can check whether it succeeded.

To check the current user at any time:

```ts
const identified = await SuprSend.isIdentified();
const hasToken = await SuprSend.isIdentified(true); // also needs a userToken
const distinctId = await SuprSend.getDistinctId(); // null when no user is identified
```

### Step 3: Reset User

This will remove user data from SuprSend instance similar to logout action. Wait for it to finish before identifying the next user.

```ts
await SuprSend.reset();

// Keep this device's push token on the user, so they still get push after logout.
await SuprSend.reset({ unsubscribePush: false });
```

| Parameter               | Description                                                                                                                                 |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| options.unsubscribePush | Defaults to `true`: this device's push token is removed from the user before logout, so the device stops getting that user's notifications. |

## Change active tenant

Use the below method to switch the active tenant of identified user.

```ts
const response = await SuprSend.changeTenant('tenant-id', {
  pushTokenAction: 'copy', // optional, defaults to 'none'
});
```

| Parameter               | Description                                                                                                                                                                                                                              |
| :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tenantId\*              | Tenant to switch to. Later events and preference calls use it. Pass `null` or `''` to clear the active tenant, so later calls use the default tenant.                                                                                   |
| options.pushTokenAction | What happens to this device's push token. `'none'` leaves it on the current tenant, `'copy'` also attaches it to the new tenant, `'move'` moves it there. If attaching fails, the previous tenant is restored and the error is returned. |

## Logging

Add below code after `SuprSend.configure` to see logs for debugging.

```ts
SuprSend.enableLogging();
```

## API Response

SuprSend SDK methods that send a request return a `Promise` of an `ApiResponse`. Use it to check whether a call succeeded and to read error details when it didn't. The shape is the same as in the SuprSend web SDK.

```ts
const response = await SuprSend.user.addEmail('user@example.com');
if (response.status === 'success') {
  // handle success
} else {
  console.log(response.error?.type, response.error?.message);
}
```

```ts
interface ApiResponse {
  status: 'success' | 'error';
  statusCode?: number;
  error?: { type?: string; message?: string };
  body?: any;
}
```

| Property      | Description                                                              |
| :------------ | :----------------------------------------------------------------------- |
| status        | `'success'` or `'error'`.                                                |
| statusCode    | HTTP status code, when a request was made.                               |
| error.type    | Error category when the call failed. See the table below.                |
| error.message | Human-readable error message.                                            |
| body          | Data returned by the call. Only [preference methods](docs/PREFERENCES.md) have one. |

| error.type           | Meaning                                                                                                  |
| :------------------- | :------------------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`   | A check failed in the SDK or on the server, and nothing changed. Includes calls made before `configure` or `identify`. |
| `NETWORK_ERROR`      | No reply arrived, for example when the device is offline or the request timed out.                       |
| `TOKEN_INVALID`      | The `userToken` is malformed, or the server rejected it.                                                 |
| `TOKEN_EXPIRED`      | The `userToken` has expired.                                                                             |
| `PERMISSION_DENIED`  | The server refused the request.                                                                          |
| `NOT_FOUND`          | The server didn't find the resource.                                                                     |
| `UNSUPPORTED_ACTION` | The action isn't supported.                                                                              |
| `UNKNOWN_ERROR`      | Anything else, including an unexpected error in the SDK.                                                 |

`error.type` and `error.message` can be missing when the server gives no reason.

SDK methods report failures in the returned `ApiResponse` instead of throwing, so their promises don't reject. One mistake in the calling code throws instead: `SuprSend.configure('')` throws an `Error` when the public key is empty.

## TypeScript

The SDK is written in TypeScript and ships its types. The types of every option, response and preference model are exported from `@suprsend/react-native-sdk`:

```ts
import SuprSend, {
  PreferenceOptions,
  type ApiResponse,
  type PreferenceData,
} from '@suprsend/react-native-sdk';
```

## License

MIT
