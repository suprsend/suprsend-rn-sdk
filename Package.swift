// swift-tools-version: 6.0

import PackageDescription

// Used when the app builds its iOS dependencies with Swift Package Manager (the default for new apps from React
// Native 0.89). Apps that use CocoaPods get SuprSendReactNative.podspec instead.
//
// Swift Package Manager can't mix Swift and Objective-C++ in one target, so the module is two targets:
// - SuprSendReactNative: the Swift code, which depends on the native SuprSend SDK and not on React Native.
// - SuprSendReactNativeObjC: the React Native module, which forwards to the Swift code.

// React Native evaluates this package through a symlink in the app's generated SwiftPM folder; these paths are
// relative to that location.
let reactNative: [Target.Dependency] = [
  .product(name: "ReactHeaders", package: "ReactNative"),
  .product(name: "ReactNativeHeaders", package: "ReactNative"),
  .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
  .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
]

let package = Package(
  name: "SuprSendReactNative",
  // iOS 15.0, the minimum of the native SuprSend SDK. Keep it the same as `s.platforms` in the podspec.
  platforms: [.iOS(.v15)],
  products: [
    .library(name: "SuprSendReactNative", targets: ["SuprSendReactNative", "SuprSendReactNativeObjC"]),
  ],
  dependencies: [
    .package(name: "ReactNative", path: "../../../../xcframeworks"),
    .package(name: "React-GeneratedCode", path: "../../../ios"),
    // Keep the version in step with the podspec and scripts/suprsend_pods.rb.
    .package(url: "https://github.com/suprsend/suprsend-swift-sdk.git", from: "2.2.0"),
  ],
  targets: [
    .target(
      name: "SuprSendReactNative",
      dependencies: [
        // `SuprSendSwift` re-exports the `SuprSend` module under the name CocoaPods uses, so
        // `import SuprSendSwift` works with both.
        .product(name: "SuprSendSwift", package: "suprsend-swift-sdk"),
      ],
      path: "ios/Swift",
      resources: [
        // This module's own privacy manifest; SuprSendSwift ships its own.
        .process("PrivacyInfo.xcprivacy"),
      ]
    ),
    .target(
      name: "SuprSendReactNativeObjC",
      dependencies: [.target(name: "SuprSendReactNative")] + reactNative,
      path: "ios/ObjC",
      publicHeadersPath: "include",
      cxxSettings: [
        .define("RCT_NEW_ARCH_ENABLED", to: "1"),
        .define("DEBUG", .when(configuration: .debug)),
        .define("NDEBUG", .when(configuration: .release)),
      ]
    ),
  ],
  swiftLanguageModes: [.v5],
  cxxLanguageStandard: .cxx20
)
