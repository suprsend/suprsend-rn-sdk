import Foundation
import SuprSendSwift
import UIKit
import UserNotifications

/// Passes push notification callbacks to the native SuprSend SDK, whose push API can't be called from Objective-C.
///
/// Apps don't use this class: an Objective-C `AppDelegate` calls `SuprSendReactNativePush`
/// (`ios/ObjC/SuprSendReactNativePush.m`), which forwards here and declares these methods by hand, so change them in
/// both places. A Swift `AppDelegate` calls `SuprSendClient.shared` itself.
@objc(SuprSendPushForwarder)
public final class SuprSendPushForwarder: NSObject {

  @objc(didRegisterForRemoteNotificationsWithDeviceToken:)
  public static func didRegisterForRemoteNotifications(withDeviceToken deviceToken: Data) {
    let token = deviceToken.map { String(format: "%02.2hhx", $0) }.joined()
    Task { _ = await SuprSendClient.shared.user.addiOSPush(token) }
  }

  @objc(didReceiveRemoteNotification:)
  public static func didReceiveRemoteNotification(_ userInfo: [AnyHashable: Any]) {
    SuprSendClient.shared.push.application(
      UIApplication.shared, didReceiveRemoteNotification: userInfo, fetchCompletionHandler: { _ in })
  }

  @objc(willPresentNotification:)
  public static func willPresent(_ notification: UNNotification) {
    SuprSendClient.shared.push.userNotificationCenter(
      UNUserNotificationCenter.current(), willPresent: notification, withCompletionHandler: { _ in })
  }

  @objc(didReceiveNotificationResponse:)
  public static func didReceive(_ response: UNNotificationResponse) {
    SuprSendClient.shared.push.userNotificationCenter(
      UNUserNotificationCenter.current(), didReceive: response, withCompletionHandler: {})
  }
}
