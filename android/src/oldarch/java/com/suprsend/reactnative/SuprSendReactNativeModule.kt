package com.suprsend.reactnative

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap

/** The module on the old architecture: a legacy native module with the same methods as the spec. */
class SuprSendReactNativeModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val impl = SuprSendReactNativeModuleImpl(reactContext)

  override fun getName(): String = SuprSendReactNativeModuleImpl.NAME

  @ReactMethod
  fun invoke(method: String, args: ReadableMap, promise: Promise) {
    impl.invoke(method, args, promise)
  }

  // Events are sent through the device event emitter, so there is nothing to do when listeners change.
  @Suppress("UNUSED_PARAMETER")
  @ReactMethod
  fun addListener(eventName: String) = Unit

  @Suppress("UNUSED_PARAMETER")
  @ReactMethod
  fun removeListeners(count: Double) = Unit

  override fun invalidate() {
    impl.invalidate()
    super.invalidate()
  }
}
