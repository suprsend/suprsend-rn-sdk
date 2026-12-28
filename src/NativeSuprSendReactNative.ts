import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

/**
 * The native module. It works as a Turbo Native Module on the New
 * Architecture and as a legacy native module on the old one.
 *
 * Every SDK call goes through `invoke`, so the native side has one entry point
 * on both architectures. `addListener` and `removeListeners` are what
 * `NativeEventEmitter` needs to deliver native events.
 */
export interface Spec extends TurboModule {
  // The reply is always a map (it may be empty).
  invoke(method: string, args: Object): Promise<Object>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

// `get`, not `getEnforcing`: importing the SDK must not throw where the native
// module is missing (tests, or before the app is rebuilt). Calls report it.
export default TurboModuleRegistry.get<Spec>('SuprSendReactNative');
