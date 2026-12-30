require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

# Used when the app builds its iOS dependencies with CocoaPods. With Swift Package Manager (the default for new apps
# from React Native 0.89), Package.swift is used instead.
Pod::Spec.new do |s|
  s.name         = "SuprSendReactNative"
  s.version      = package["version"]
  s.summary      = "SuprSend SDK for React Native."
  s.description  = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  # The native SuprSend SDK needs iOS 15.
  s.platforms    = { :ios => "15.0" }
  s.source       = { :git => "https://github.com/suprsend/suprsend-rn-sdk.git", :tag => "v#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm,swift}"
  # For Objective-C AppDelegates: #import <SuprSendReactNative/SuprSendReactNativePush.h>
  s.public_header_files = "ios/ObjC/include/**/*.h"
  s.resource_bundles = {
    "SuprSendReactNativePrivacy" => ["ios/Swift/PrivacyInfo.xcprivacy"]
  }
  s.swift_version = "5.0"
  s.pod_target_xcconfig = { "DEFINES_MODULE" => "YES" }

  # The module needs SuprSendSwift 2.2.1+. CocoaPods trunk is read-only and stops at 2.0.0, so the app's Podfile
  # must supply the pod from the GitHub tag. scripts/suprsend_pods.rb does it:
  #   require_relative '../node_modules/@suprsend/react-native-sdk/scripts/suprsend_pods'
  #   target 'MyApp' do
  #     suprsend_native_sdk!
  #   end
  # Without it `pod install` fails here instead of building an old SDK.
  s.dependency "SuprSendSwift", "~> 2.2", ">= 2.2.1"

  if respond_to?(:install_modules_dependencies, true)
    install_modules_dependencies(s)
  else
    s.dependency "React-Core"
  end
end
