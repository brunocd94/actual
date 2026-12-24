// Preload for the Android (Capacitor) app. The mobile build
// (`vite build --mode=mobile`) resolves `#browser-preload` to this file, so
// native-only code stays out of the bundle that web users download.
//
// The apps run the same web app, so this starts from the browser preload and
// replaces only what has to go through the native shell.
import './browser-preload.js';
import { Capacitor } from '@capacitor/core';

import { saveFileInNativeApp } from '#util/saveFileInNativeApp';

const saveFileInBrowser = window.MyFinances.saveFile;

// The same build also runs in a desktop browser during development, where there
// is no native shell to save through.
window.MyFinances.saveFile = (...args) =>
  Capacitor.isNativePlatform()
    ? saveFileInNativeApp(...args)
    : saveFileInBrowser(...args);
