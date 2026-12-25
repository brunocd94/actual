import { Capacitor, registerPlugin } from '@capacitor/core';

const SoftKeyboard = registerPlugin<{ show(): Promise<void> }>('SoftKeyboard');

// Android does not open the keyboard for a field focused by the app itself.
export function showSoftKeyboard() {
  if (!Capacitor.isNativePlatform()) return;
  SoftKeyboard.show().catch((error: unknown) => {
    console.error('Unable to show the keyboard:', error);
  });
}
