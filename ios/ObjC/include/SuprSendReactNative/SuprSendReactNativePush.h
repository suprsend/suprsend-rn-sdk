#import <Foundation/Foundation.h>
#import <UserNotifications/UserNotifications.h>

NS_ASSUME_NONNULL_BEGIN

/// Forwards push notification callbacks from an Objective-C `AppDelegate` to the SuprSend SDK, so the device's APNs
/// token is attached to the user and deliveries and clicks are tracked.
///
/// A Swift `AppDelegate` calls `SuprSendClient.shared` from `SuprSendSwift` instead.
///
/// None of these methods calls a completion handler: your `AppDelegate` still calls its own.
@interface SuprSendReactNativePush : NSObject

/// Call from `application:didRegisterForRemoteNotificationsWithDeviceToken:` to send the APNs token to SuprSend.
+ (void)didRegisterForRemoteNotificationsWithDeviceToken:(NSData *)deviceToken;

/// Call from `application:didReceiveRemoteNotification:fetchCompletionHandler:` (background delivery).
+ (void)didReceiveRemoteNotification:(NSDictionary *)userInfo;

/// Call from `userNotificationCenter:willPresentNotification:withCompletionHandler:` (notification shown while the
/// app is in the foreground).
+ (void)willPresentNotification:(UNNotification *)notification;

/// Call from `userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:` (the user tapped or
/// dismissed a notification).
+ (void)didReceiveNotificationResponse:(UNNotificationResponse *)response;

@end

NS_ASSUME_NONNULL_END
