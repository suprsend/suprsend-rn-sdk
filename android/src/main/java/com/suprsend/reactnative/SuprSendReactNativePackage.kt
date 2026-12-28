package com.suprsend.reactnative

import com.facebook.react.TurboReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

// TurboReactPackage (not its replacement, BaseReactPackage) and the seven-argument ReactModuleInfo constructor are
// used because both exist in every React Native version this SDK supports.
@Suppress("DEPRECATION")
class SuprSendReactNativePackage : TurboReactPackage() {

  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == SuprSendReactNativeModuleImpl.NAME) SuprSendReactNativeModule(reactContext) else null

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider {
    mapOf(
      SuprSendReactNativeModuleImpl.NAME to ReactModuleInfo(
        SuprSendReactNativeModuleImpl.NAME, // name
        SuprSendReactNativeModuleImpl.NAME, // className
        false, // canOverrideExistingModule
        false, // needsEagerInit
        false, // hasConstants
        false, // isCxxModule
        BuildConfig.IS_NEW_ARCHITECTURE_ENABLED, // isTurboModule
      )
    )
  }
}
