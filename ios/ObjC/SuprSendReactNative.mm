#import <Foundation/Foundation.h>

#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

#ifdef RCT_NEW_ARCH_ENABLED
#import <SuprSendReactNativeSpec/SuprSendReactNativeSpec.h>
#endif

// The Swift part of this module (ios/Swift/SuprSendReactNativeCore.swift), declared by hand: with Swift Package
// Manager it is a separate target, whose generated header can't be imported from Objective-C++. Keep the two in step.
NS_ASSUME_NONNULL_BEGIN
@interface SuprSendReactNativeCore : NSObject
@property (class, nonatomic, readonly, strong) SuprSendReactNativeCore *shared;
@property (nonatomic, copy, nullable) BOOL (^eventSink)(NSString *name, NSDictionary<NSString *, id> *body);
- (void)invokeMethod:(NSString *)method
           arguments:(NSDictionary<NSString *, id> *)arguments
          completion:(void (^)(NSDictionary<NSString *, id> *reply))completion;
@end
NS_ASSUME_NONNULL_END

static NSString *const kPreferencesEvent = @"SuprSendPreferencesEvent";
static NSString *const kRefreshUserTokenEvent = @"SuprSendRefreshUserToken";

// The React Native module: a Turbo Native Module on the New Architecture, a legacy native module on the old one.
// It only forwards: the logic is in SuprSendReactNativeCore (Swift).
#ifdef RCT_NEW_ARCH_ENABLED
@interface SuprSendReactNative : RCTEventEmitter <NativeSuprSendReactNativeSpec>
#else
@interface SuprSendReactNative : RCTEventEmitter <RCTBridgeModule>
#endif
@end

@implementation SuprSendReactNative {
  BOOL _hasListeners;
}

RCT_EXPORT_MODULE(SuprSendReactNative)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

// The native SDK is used from the main queue.
- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[ kPreferencesEvent, kRefreshUserTokenEvent ];
}

- (void)startObserving
{
  _hasListeners = YES;
  __weak SuprSendReactNative *weakSelf = self;
  SuprSendReactNativeCore.shared.eventSink = ^BOOL(NSString *name, NSDictionary<NSString *, id> *body) {
    SuprSendReactNative *strongSelf = weakSelf;
    if (strongSelf == nil || !strongSelf->_hasListeners) {
      return NO;
    }
    [strongSelf sendEventWithName:name body:body];
    return YES;
  };
}

- (void)stopObserving
{
  _hasListeners = NO;
}

- (void)invalidate
{
  _hasListeners = NO;
  [super invalidate];
}

RCT_EXPORT_METHOD(invoke:(NSString *)method
                  args:(NSDictionary *)args
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  [SuprSendReactNativeCore.shared invokeMethod:method
                                     arguments:args ?: @{}
                                    completion:^(NSDictionary<NSString *, id> *reply) {
    resolve(reply);
  }];
}

#ifdef RCT_NEW_ARCH_ENABLED
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeSuprSendReactNativeSpecJSI>(params);
}
#endif

@end
