import SuprSendSwift
import UserNotifications

// Lets SuprSend show images in notifications and track their delivery.
final class NotificationService: SuprSendNotificationService {
  // Must match SUPRSEND_PUBLIC_KEY in example/.env. The extension can't read that file.
  override func publicKey() -> String {
    "YOUR_PUBLIC_KEY"
  }
}
