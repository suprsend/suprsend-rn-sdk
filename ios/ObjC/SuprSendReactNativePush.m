#import <SuprSendReactNative/SuprSendReactNativePush.h>

NS_ASSUME_NONNULL_BEGIN

// The Swift class that does the work (ios/Swift/SuprSendPushForwarder.swift), declared by hand: with Swift Package
// Manager it is in a separate target, whose generated header isn't on this target's include path. Keep the two in
// step.
@interface SuprSendPushForwarder : NSObject
+ (void)didRegisterForRemoteNotificationsWithDeviceToken:(NSData *)deviceToken;
+ (void)didReceiveRemoteNotification:(NSDictionary *)userInfo;
+ (void)willPresentNotification:(UNNotification *)notification;
+ (void)didReceiveNotificationResponse:(UNNotificationResponse *)response;
@end

NS_ASSUME_NONNULL_END

@implementation SuprSendReactNativePush

+ (void)didRegisterForRemoteNotificationsWithDeviceToken:(NSData *)deviceToken
{
  [SuprSendPushForwarder didRegisterForRemoteNotificationsWithDeviceToken:deviceToken];
}

+ (void)didReceiveRemoteNotification:(NSDictionary *)userInfo
{
  [SuprSendPushForwarder didReceiveRemoteNotification:userInfo];
}

+ (void)willPresentNotification:(UNNotification *)notification
{
  [SuprSendPushForwarder willPresentNotification:notification];
}

+ (void)didReceiveNotificationResponse:(UNNotificationResponse *)response
{
  [SuprSendPushForwarder didReceiveNotificationResponse:response];
}

@end
