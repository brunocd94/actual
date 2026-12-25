import { useEffect } from 'react';

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

// While mounted, the Android back button calls this instead of leaving the
// page. Capacitor goes back to its own behaviour once nothing is listening.
export function useAndroidBack(onBack: () => void) {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = App.addListener('backButton', onBack);
    return () => {
      void listener.then(handle => handle.remove());
    };
  }, [onBack]);
}
