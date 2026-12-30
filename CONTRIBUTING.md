# Contributing

Contributions are always welcome, no matter how large or small!

## Development workflow

This project is a monorepo managed using [Yarn workspaces](https://yarnpkg.com/features/workspaces). It contains the following packages:

- The library package in the root directory.
- An example app in the `example/` directory.

To get started with the project, make sure you have the correct version of [Node.js](https://nodejs.org/) installed. See the [`.nvmrc`](./.nvmrc) file for the version used in this project.

Run `yarn` in the root directory to install the required dependencies for each package:

```sh
yarn
```

> Since the project relies on Yarn workspaces, you cannot use [`npm`](https://github.com/npm/cli) for development without manually migrating.

For iOS development, run the following after cloning the project or changing native dependencies:

```sh
cd example/ios && pod install
```

Copy `example/.env.example` to `example/.env` and set your SuprSend public key in it, as described in the [example's README](/example/README.md).

The [example app](/example/) demonstrates usage of the library. You need to run it to test any changes you make.

It is configured to use the local version of the library, so any changes you make to the library's source code will be reflected in the example app. Changes to the library's JavaScript code will be reflected in the example app without a rebuild, but native code changes will require a rebuild of the example app.

If you want to use Android Studio or Xcode to edit the native code, you can open the `example/android` or `example/ios` directories respectively in those editors. To edit the Objective-C or Swift files, open `example/ios/SuprsendReactNativeSdkExample.xcworkspace` in Xcode and find the source files at `Pods > Development Pods > SuprSendReactNative`.

To edit the Java or Kotlin files, open `example/android` in Android studio and find the source files at `suprsend_react-native-sdk` under `Android`.

You can use various commands from the root directory to work with the project.

To start the packager:

```sh
yarn example start
```

To run the example app on Android:

```sh
yarn example android
```

To run the example app on iOS:

```sh
yarn example ios
```

Make sure your code passes TypeScript:

```sh
yarn typecheck
```

To check for linting errors, run the following:

```sh
yarn lint
```

To fix formatting errors, run the following:

```sh
yarn lint --fix
```

To run the unit tests:

```sh
yarn test
```

When you change the SDK version, change it in `package.json` and in `src/version.ts`. The native iOS SDK version is written in `SuprSendReactNative.podspec`, `Package.swift` and `scripts/suprsend_pods.rb`. The tests fail when these don't match.

The example app builds its iOS dependencies with CocoaPods. It can't be switched to Swift Package Manager: `@react-native-community/geolocation`, which it uses for **Set location**, doesn't build as a Swift package. To check a change to `Package.swift` or to the iOS sources with Swift Package Manager, use an app that doesn't have that library, such as a new React Native app: install a tarball made with `yarn pack` in it and run `npx react-native spm add`.


### Scripts

The `package.json` file contains various scripts for common tasks:

- `yarn`: setup project by installing dependencies.
- `yarn typecheck`: type-check files with TypeScript.
- `yarn lint`: lint files with [ESLint](https://eslint.org/).
- `yarn test`: run unit tests with [Jest](https://jestjs.io/).
- `yarn example start`: start the Metro server for the example app.
- `yarn example android`: run the example app on Android.
- `yarn example ios`: run the example app on iOS.

### Sending a pull request

> **Working on your first pull request?** You can learn how from this _free_ series: [How to Contribute to an Open Source Project on GitHub](https://app.egghead.io/playlists/how-to-contribute-to-an-open-source-project-on-github).

When you're sending a pull request:

- Prefer small pull requests focused on one change.
- Verify that linters and tests are passing.
- Review the documentation to make sure it looks good.
- For pull requests that change the API or implementation, discuss with maintainers first by opening an issue.
