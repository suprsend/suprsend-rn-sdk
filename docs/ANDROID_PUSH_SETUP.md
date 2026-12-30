# Android Push Setup (FCM Push)

### Prerequisites

- [Integration of SuprSend React Native SDK](../README.md#integration-steps)
- Configuring Android vendor form in SuprSend Dashboard

## Step 1: Create a Firebase project in the firebase console

Create a Firebase project (or reuse an existing one) in the [Firebase console](https://console.firebase.google.com/) and register your Android app using its `applicationId` (the same value as `applicationId` in `android/app/build.gradle`).

## Step 2: Adding google-services.json to your project

Download the **`google-services.json`** file for your registered Android app from the Firebase console and place it in your app module:

```
android/app/google-services.json
```

## Step 3: Adding Firebase dependencies and plugins

**1. Add the Google Services Gradle plugin** to the `dependencies` of the `buildscript` block in `android/build.gradle`:

```groovy
// android/build.gradle
buildscript {
    // ...
    dependencies {
        // ...
        classpath("com.google.gms:google-services:4.4.2") // or latest version
    }
}
```

**2. Apply the plugin** in your app module, below the other `apply plugin` lines:

```groovy
// android/app/build.gradle
apply plugin: "com.google.gms.google-services"
```

**3. Add the Firebase Messaging dependency** in your app module:

```groovy
// android/app/build.gradle
dependencies {
    // ...
    implementation("com.google.firebase:firebase-messaging:23.0.6") // or latest version
}
```

## Step 4: Implementing push

Nothing to add. The SDK registers its messaging service, `app.suprsend.fcm.SSFirebaseMessagingService`, in your app's manifest for you. The service shows SuprSend notifications and tracks their delivery, clicks and dismissals.

The SDK fetches this device's FCM token itself and keeps it up to date. It attaches the token to the user at `SuprSend.identify`, and removes it on `SuprSend.reset()` (unless you pass `{ unsubscribePush: false }`). With `SuprSend.changeTenant(tenantId, { pushTokenAction: 'copy' })` or `'move'` it also attaches the token to the new tenant. You don't need to call `SuprSend.user.addPush` on Android: it only sends a request to add the token you pass.

### If your app has another Firebase messaging service

Android delivers each FCM message to one service only. If your app already has a `FirebaseMessagingService`, your own or one from another library, decide which one receives the messages.

To keep your own service, remove SuprSend's from the merged manifest in `android/app/src/main/AndroidManifest.xml`:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
    <application ...>
        <service
            android:name="app.suprsend.fcm.SSFirebaseMessagingService"
            tools:node="remove" />
    </application>
</manifest>
```

Then pass each message to SuprSend from your service. It shows the notification only when the message is from SuprSend:

```kotlin
import app.suprsend.notification.SSNotificationHelper
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class MyMessagingService : FirebaseMessagingService() {
    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        SSNotificationHelper.showFCMNotification(applicationContext, remoteMessage)
        // ... your own handling
    }
}
```

## Targeting Android 13 (API-33)

### Step 1: Add POST_NOTIFICATIONS permission in AndroidManifest.xml if not present already.

```xml
<manifest ...>
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
    <application ...>
        ...
    </application>
</manifest>
```

### Step 2: Ask notification permission to show push notifications

```ts
import { PermissionsAndroid, Platform } from 'react-native';

async function requestNotificationPermission() {
  // Android 13+ shows the POST_NOTIFICATIONS dialog; older versions grant by default.
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  }
}
```
