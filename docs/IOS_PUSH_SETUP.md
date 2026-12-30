# iOS Push Setup (APNS Push)

### Prerequisites

- [Integration of SuprSend React Native SDK](../README.md#integration-steps)
- Configuring iOS vendor form in SuprSend Dashboard

> **Tip:**
> The [example app](../example/ios/SuprsendReactNativeSdkExample/AppDelegate.swift) has a working `AppDelegate.swift`.

## Step 1: Add capabilities in iOS application

Open your app's `.xcworkspace` (or `.xcodeproj` when the app builds with Swift Package Manager) in the `ios` folder, select the app target → **Signing & Capabilities**, click **+ Capability**, and add **Push Notifications**.

![Add the Push Notifications capability in Xcode](https://mintcdn.com/suprsend/3ix_OjxB_ZGM-pa-/images/docs/29bafbe-Screenshot_2022-05-19_at_5.48.52_PM.png?fit=max&auto=format&n=3ix_OjxB_ZGM-pa-&q=85&s=6dc8960bc305b9ff439cfd265cd4f1dc)

Add **Background Modes** the same way, then tick **Remote notifications**. This lets APNs wake the app so delivery of background notifications can be tracked.

![Enable Background Modes → Remote notifications](https://mintcdn.com/suprsend/09Y8zJBSaqwwb23r/images/docs/75c5310-Screenshot_2022-09-27_at_1.48.11_PM.png?fit=max&auto=format&n=09Y8zJBSaqwwb23r&q=85&s=3455b9ac0218ac1621399be197c1b46a)

## Step 2: Ask permission and register for push notification

Push is set up in your app's `AppDelegate`. Follow the section for the language of yours:

- [`AppDelegate.swift`](#appdelegateswift): apps created with React Native 0.77 or later.
- [`AppDelegate.mm`](#appdelegatemm-objective-c): apps created with an earlier version.

### AppDelegate.swift

Set the notification center delegate, request permission, and register with APNs inside `didFinishLaunchingWithOptions`. Keep the code your `AppDelegate` already has in that method.

```swift
import SuprSendSwift
import UIKit
import UserNotifications

@main
class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // ... the code already here

    // Request notification permission and register for the APNs token.
    UNUserNotificationCenter.current().delegate = self
    UNUserNotificationCenter.current().requestAuthorization(
      options: [.alert, .sound, .badge]
    ) { granted, _ in
      if granted {
        DispatchQueue.main.async {
          application.registerForRemoteNotifications()
        }
      }
    }

    return true
  }
}
```

If your `AppDelegate` extends `RCTAppDelegate` (React Native 0.77 and 0.78), keep that superclass, add `UNUserNotificationCenterDelegate` after it, and keep the method's `override` and its call to `super`.

### AppDelegate.mm (Objective-C)

The native SuprSend SDK is written in Swift, so an Objective-C `AppDelegate` calls it through `SuprSendReactNativePush`, a helper this SDK provides.

In `AppDelegate.h`, adopt `UNUserNotificationCenterDelegate`:

```objc
#import <RCTAppDelegate.h>
#import <UIKit/UIKit.h>
#import <UserNotifications/UserNotifications.h>

@interface AppDelegate : RCTAppDelegate <UNUserNotificationCenterDelegate>

@end
```

In `AppDelegate.mm`, import the helper, then request permission and register with APNs inside `didFinishLaunchingWithOptions`:

```objc
#import "AppDelegate.h"

#import <UserNotifications/UserNotifications.h>
#import <SuprSendReactNative/SuprSendReactNativePush.h>

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  // ... the code already here

  // Request notification permission and register for the APNs token.
  UNUserNotificationCenter *center = [UNUserNotificationCenter currentNotificationCenter];
  center.delegate = self;
  [center requestAuthorizationWithOptions:(UNAuthorizationOptionAlert | UNAuthorizationOptionSound | UNAuthorizationOptionBadge)
                        completionHandler:^(BOOL granted, NSError *_Nullable error) {
    if (granted) {
      dispatch_async(dispatch_get_main_queue(), ^{
        [application registerForRemoteNotifications];
      });
    }
  }];

  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

@end
```

### Step 2.1: Asking User to send push notifications

The `options` you pass to `requestAuthorization` decide how the user is prompted for permission.

#### Explicit Authorization

This shows the system permission dialog and, once the user allows it, enables alert, sound and badge.

```swift
UNUserNotificationCenter.current().requestAuthorization(
  options: [.alert, .sound, .badge]
) { granted, _ in
  // ...
}
```

> **Note**
> Explicit authorization is the default method, as it automatically sets alert, sound and badge as soon as the user allows the request.

![Explicit authorization permission prompt](https://mintcdn.com/suprsend/JOwfEC79k-vs3tUR/images/docs/8538f91-app_permission.png?fit=max&auto=format&n=JOwfEC79k-vs3tUR&q=85&s=3e3be8e0b3762dd835a490e6c4c1af7f)

#### Provisional Authorization

Add `.provisional` (`UNAuthorizationOptionProvisional` in Objective-C) to deliver notifications quietly (to Notification Center only, without an upfront prompt) until the user chooses to **Keep** or **Turn off** notifications.

```swift
UNUserNotificationCenter.current().requestAuthorization(
  options: [.alert, .sound, .badge, .provisional]
) { granted, _ in
  // ...
}
```

![Provisional authorization notification example](https://mintcdn.com/suprsend/ftswjUsq0JlUh-RL/images/docs/0367021-provisional.png?fit=max&auto=format&n=ftswjUsq0JlUh-RL&q=85&s=c44246faebb35ddb646e77c3ea29a522)

## Step 3: Enable sending and tracking of push notifications

Add the following methods to `AppDelegate` to hand the APNs token to SuprSend and forward notification lifecycle events, so delivery and clicks are tracked.

### AppDelegate.swift

```swift
// APNs returned the device token — forward it to SuprSend.
func application(
  _ application: UIApplication,
  didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
) {
  let token = deviceToken.map { String(format: "%02.2hhx", $0) }.joined()
  Task { _ = await SuprSendClient.shared.user.addiOSPush(token) }  // Send APNs token to SuprSend
}

// Background / silent notification delivery.
func application(
  _ application: UIApplication,
  didReceiveRemoteNotification userInfo: [AnyHashable: Any],
  fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void
) {
  SuprSendClient.shared.push.application(
    application, didReceiveRemoteNotification: userInfo, fetchCompletionHandler: completionHandler)
  completionHandler(.newData)
}

// Notification shown while the app is in the foreground.
func userNotificationCenter(
  _ center: UNUserNotificationCenter,
  willPresent notification: UNNotification,
  withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
) {
  SuprSendClient.shared.push.userNotificationCenter(
    center, willPresent: notification, withCompletionHandler: completionHandler)
  completionHandler([.banner, .badge, .sound])
}

// User tapped or dismissed a notification.
func userNotificationCenter(
  _ center: UNUserNotificationCenter,
  didReceive response: UNNotificationResponse,
  withCompletionHandler completionHandler: @escaping () -> Void
) {
  SuprSendClient.shared.push.userNotificationCenter(
    center, didReceive: response, withCompletionHandler: completionHandler)
  completionHandler()
}
```

### AppDelegate.mm (Objective-C)

```objc
// APNs returned the device token — forward it to SuprSend.
- (void)application:(UIApplication *)application didRegisterForRemoteNotificationsWithDeviceToken:(NSData *)deviceToken
{
  [SuprSendReactNativePush didRegisterForRemoteNotificationsWithDeviceToken:deviceToken];
}

// Background / silent notification delivery.
- (void)application:(UIApplication *)application
    didReceiveRemoteNotification:(NSDictionary *)userInfo
          fetchCompletionHandler:(void (^)(UIBackgroundFetchResult))completionHandler
{
  [SuprSendReactNativePush didReceiveRemoteNotification:userInfo];
  completionHandler(UIBackgroundFetchResultNewData);
}

// Notification shown while the app is in the foreground.
- (void)userNotificationCenter:(UNUserNotificationCenter *)center
       willPresentNotification:(UNNotification *)notification
         withCompletionHandler:(void (^)(UNNotificationPresentationOptions))completionHandler
{
  [SuprSendReactNativePush willPresentNotification:notification];
  completionHandler(UNNotificationPresentationOptionBanner | UNNotificationPresentationOptionBadge | UNNotificationPresentationOptionSound);
}

// User tapped or dismissed a notification.
- (void)userNotificationCenter:(UNUserNotificationCenter *)center
    didReceiveNotificationResponse:(UNNotificationResponse *)response
             withCompletionHandler:(void (^)(void))completionHandler
{
  [SuprSendReactNativePush didReceiveNotificationResponse:response];
  completionHandler();
}
```

> **Note**
> The APNs token usually arrives before your JavaScript calls `SuprSend.identify`. The native SDK keeps it and attaches it to the user at `identify`. It is removed from the user on [`SuprSend.reset()`](../README.md#step-3-reset-user), so notifications stop after logout.

## Step 4: Adding support for Notification service

A Notification Service Extension lets APNs payloads be modified before display — for example to download and attach an image — and improves delivery tracking. Add it if you send rich (image/media) notifications.

#### Step 1: In Xcode go to File > New > Target

#### Step 2: Select Notification Service Extension from the template list

#### Step 3: Name your Notification Service

Give the target a name, e.g. `NotificationService`, and choose **Swift** as its language.

![Naming the Notification Service target](https://mintcdn.com/suprsend/3ix_OjxB_ZGM-pa-/images/docs/2545534-Screenshot_2022-09-27_at_8.23.30_PM.png?fit=max&auto=format&n=3ix_OjxB_ZGM-pa-&q=85&s=7d5b605ac23ad4753e43f6bbfc846424)

#### Step 4: A folder will be created with your given product name

Xcode creates a folder containing `NotificationService.swift` and `Info.plist`.

![NotificationService.swift inside the new folder](https://mintcdn.com/suprsend/09Y8zJBSaqwwb23r/images/docs/507d91a-Screenshot_2022-09-27_at_8.30.25_PM.png?fit=max&auto=format&n=09Y8zJBSaqwwb23r&q=85&s=844b510f372bafdcb4ff19dc6120c314)

#### Step 5: Add the SuprSend SDK to the extension

The extension doesn't depend on the React Native module, so it needs the native SDK directly. Use the same package manager your app uses for iOS dependencies (see [iOS installation](../README.md#ios)).

**CocoaPods:** in `ios/Podfile`, add a target block for the extension and call `suprsend_post_install` in `post_install`, then run `pod install` from the `ios/` directory:

```ruby
require_relative '../node_modules/@suprsend/react-native-sdk/scripts/suprsend_pods'

target 'MyApp' do
  # ...
  suprsend_native_sdk!

  post_install do |installer|
    # ... the code already here
    suprsend_post_install(installer)
  end
end

# Notification Service Extension: links SuprSendSwift for rich (image/media) notifications.
target 'NotificationService' do
  suprsend_native_sdk!
end
```

If your Podfile has `use_frameworks!`, the extension's target needs it too.

`suprsend_post_install` is needed because CocoaPods builds the pod for the extension with app-extension-only APIs, and the SDK uses `UIApplication.shared` (only when running in the app). Without it the build fails with `'shared' is unavailable in application extensions`. It is the same as adding this to `post_install`:

```ruby
installer.pods_project.targets.each do |target|
  if target.name.start_with?('SuprSendSwift')
    target.build_configurations.each do |config|
      config.build_settings['APPLICATION_EXTENSION_API_ONLY'] = 'NO'
    end
  end
end
```

**Swift Package Manager:**

1. In Xcode, open **File > Add Package Dependencies…** and enter `https://github.com/suprsend/suprsend-swift-sdk`. Keep **Up to Next Major Version**, starting from `2.2.1`.
2. In the products dialog, add **SuprSendSwift** to your `NotificationService` target and nothing to the app target, which gets the SDK through the React Native module.

If your app uses Swift Package Manager, the extension must use it too. Don't add the native SDK to the extension in `ios/Podfile`: the extension would compile against the Swift package but link the pod, and the build fails with `Undefined symbol: SuprSend.SuprSendNotificationService`.

#### Step 6: Replace values with your public key

Replace the generated `NotificationService.swift` code with below ones and add valid public api key in place of "YOUR_PUBLIC_KEY".

```swift
import UserNotifications
import SuprSendSwift

final class NotificationService: SuprSendNotificationService {
  // Must match the public key passed to SuprSend.configure(...) in JavaScript.
  override func publicKey() -> String {
    "YOUR_PUBLIC_KEY"
  }
}
```

Thats it, you are all set to test your apns push
