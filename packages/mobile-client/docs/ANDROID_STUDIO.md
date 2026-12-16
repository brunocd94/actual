# Build an Android APK with Android Studio

The Android project lives in `packages/mobile-client/android`. It uses
Capacitor to package the mobile web build, so prepare the web assets before
opening or building the native project.

## Requirements

- Node.js and Yarn versions required by the repository root `package.json`
- Android Studio with Android SDK Platform 36 installed
- A JDK supported by the Android Gradle Plugin (Android Studio's bundled JDK
  is suitable)

## Prepare the project

From the repository root, install the workspace dependencies if needed, then
run:

```powershell
yarn install
yarn prepare:android
```

This builds the mobile web app and runs Capacitor sync. It generates the
ignored `www` folder and copies the app assets and Capacitor configuration into
the Android project. Run it again after changing the web app.

## Open and build

1. In Android Studio, choose **Open** and select
   `packages/mobile-client/android` (the folder containing `settings.gradle`).
2. Let Gradle sync and install any prompted Android SDK components.
3. Choose **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. Android Studio reports the generated debug APK location. It is normally
   `packages/mobile-client/android/app/build/outputs/apk/debug/app-debug.apk`.

The debug APK can be installed on an emulator or Android device. A release APK
for distribution needs a signing key and release signing configuration.
