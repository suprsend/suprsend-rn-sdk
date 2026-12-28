package com.suprsend.reactnative

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap

/** The module on the New Architecture: a Turbo Native Module built on the generated spec. */
class SuprSendReactNativeModule(reactContext: ReactApplicationContext) :
  NativeSuprSendReactNativeSpec(reactContext) {

  private val impl = SuprSendReactNativeModuleImpl(reactContext)

  override fun getName(): String = SuprSendReactNativeModuleImpl.NAME

  override fun invoke(method: String, args: ReadableMap, promise: Promise) {
    impl.invoke(method, args, promise)
  }

  // Events are sent through the device event emitter, so there is nothing to do when listeners change.
  override fun addListener(eventName: String) = Unit

  override fun removeListeners(count: Double) = Unit

  override fun invalidate() {
    impl.invalidate()
    super.invalidate()
  }
}
