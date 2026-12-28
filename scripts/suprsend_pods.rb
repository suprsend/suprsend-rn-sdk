# Podfile helpers for apps that build their iOS dependencies with CocoaPods.
#
# The React Native module needs the native SuprSend iOS SDK (the `SuprSendSwift` pod). CocoaPods trunk is read-only
# and doesn't have the version this SDK needs, so the Podfile gets the pod from its GitHub tag. These helpers pin
# the tag that matches the installed `@suprsend/react-native-sdk`, so upgrading the package never needs a Podfile
# change.
#
#   require_relative '../node_modules/@suprsend/react-native-sdk/scripts/suprsend_pods'
#
#   target 'MyApp' do
#     suprsend_native_sdk!
#     # ...
#     post_install do |installer|
#       # ...
#       suprsend_post_install(installer)
#     end
#   end
#
#   # Only if you have a Notification Service Extension:
#   target 'NotificationService' do
#     suprsend_native_sdk!
#   end
#
# Don't use them when the app builds with Swift Package Manager: the native SDK would be linked twice.

SUPRSEND_SWIFT_SDK_GIT = 'https://github.com/suprsend/suprsend-swift-sdk.git'.freeze

# The SuprSendSwift release this version of the React Native SDK is built against. Keep it in step with
# `s.dependency "SuprSendSwift"` in the podspec and with Package.swift.
SUPRSEND_SWIFT_SDK_VERSION = '2.2.0'.freeze

# Adds the native SuprSend iOS SDK to the current target. It is the same as writing:
#
#   pod 'SuprSendSwift', :git => 'https://github.com/suprsend/suprsend-swift-sdk.git', :tag => '2.2.0'
#
# Pass `:tag` to use another release of the native SDK.
def suprsend_native_sdk!(options = {})
  pod 'SuprSendSwift', :git => SUPRSEND_SWIFT_SDK_GIT, :tag => options[:tag] || SUPRSEND_SWIFT_SDK_VERSION
end

# Call from `post_install` when a Notification Service Extension uses SuprSendSwift. CocoaPods then builds the pod
# with app-extension-only APIs, but the SDK uses `UIApplication.shared` (only when running in the app), so the build
# fails with "'shared' is unavailable in application extensions" unless this setting is turned off.
def suprsend_post_install(installer)
  installer.pods_project.targets.each do |target|
    next unless target.name.start_with?('SuprSendSwift')

    target.build_configurations.each do |config|
      config.build_settings['APPLICATION_EXTENSION_API_ONLY'] = 'NO'
    end
  end
end
