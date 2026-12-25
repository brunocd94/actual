import { useEffect, useEffectEvent } from 'react';

import { App as CapacitorApp } from '@capacitor/app';
import { listen } from '@myfinances/core/platform/client/connection';

import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import { hasBackgroundBackup } from '#util/cloudBackup';
import { getCloudBackupErrorNotification } from '#util/cloudBackupNotification';
import { stageBackgroundBackup, syncBackgroundBackup } from '#util/cloudSync';

// Several changes in a row make a single copy.
const STAGE_DELAY_MS = 5000;

// Keeps a current copy for Android to send with the app closed, and reports
// what happened to it.
export function useBackgroundBackup(isEnabled: boolean) {
  const dispatch = useDispatch();

  const reportLastBackup = useEffectEvent(async () => {
    const error = await syncBackgroundBackup();
    if (error) {
      dispatch(
        addNotification({
          notification: getCloudBackupErrorNotification(new Error(error)),
        }),
      );
    }
  });

  useEffect(() => {
    if (!isEnabled || !hasBackgroundBackup()) {
      return;
    }

    let timer: number | undefined;
    // One at a time, so that an older copy never replaces a newer one.
    let queue = Promise.resolve();
    const run = (task: () => Promise<void>) => {
      queue = queue.then(task).catch(error => {
        console.error('Failed to prepare the background backup:', error);
      });
    };
    const stage = () => {
      window.clearTimeout(timer);
      timer = undefined;
      run(stageBackgroundBackup);
    };
    const stageSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(stage, STAGE_DELAY_MS);
    };

    run(reportLastBackup);
    stageSoon();
    const unlisten = listen('sync-event', ({ type }) => {
      if (type === 'applied' || type === 'success') {
        stageSoon();
      }
    });
    const appStateListener = CapacitorApp.addListener(
      'appStateChange',
      ({ isActive }) => {
        if (isActive) {
          run(reportLastBackup);
        } else if (timer !== undefined) {
          // The app may be closed before the delay ends.
          stage();
        }
      },
    );

    return () => {
      window.clearTimeout(timer);
      unlisten();
      void appStateListener.then(handle => handle.remove());
    };
  }, [isEnabled]);
}
