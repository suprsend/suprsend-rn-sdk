import { readFileSync } from 'fs';
import { join } from 'path';

import { SDK_VERSION } from '../version';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const match = (path: string, pattern: RegExp) => {
  const found = pattern.exec(read(path));
  if (found === null || found[1] === undefined) {
    throw new Error(`no version found in ${path}`);
  }
  return found[1];
};

// The SDK version is written by hand in two places; the native SDKs report
// SDK_VERSION to SuprSend, so they must match.
test('package.json version matches SDK_VERSION', () => {
  expect(JSON.parse(read('package.json')).version).toBe(SDK_VERSION);
});

// The native iOS SDK version is written in three places, one per way of
// installing it.
test('the native iOS SDK version is the same everywhere', () => {
  const helper = match(
    'scripts/suprsend_pods.rb',
    /SUPRSEND_SWIFT_SDK_VERSION = '([^']+)'/
  );
  const swiftPackage = match(
    'Package.swift',
    /suprsend-swift-sdk\.git", from: "([^"]+)"/
  );
  const podspec = match(
    'SuprSendReactNative.podspec',
    /s\.dependency "SuprSendSwift", "~> ([^"]+)"/
  );

  expect(swiftPackage).toBe(helper);
  // The podspec allows any release of the same major version from this one.
  expect(helper.startsWith(`${podspec}.`)).toBe(true);
});
