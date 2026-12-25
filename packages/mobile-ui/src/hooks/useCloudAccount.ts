import { useEffect, useState } from 'react';

import {
  cloudBackupUpdatedEvent,
  getCloudAccount,
  getLastCloudBackupAt,
} from '#util/cloudSync';

// The connected cloud account and its last backup, kept up to date.
export function useCloudAccount() {
  const [state, setState] = useState(read);

  useEffect(() => {
    const refresh = () => setState(read());
    window.addEventListener(cloudBackupUpdatedEvent, refresh);
    return () => window.removeEventListener(cloudBackupUpdatedEvent, refresh);
  }, []);

  return state;
}

function read() {
  return {
    account: getCloudAccount(),
    lastBackupAt: getLastCloudBackupAt(),
  };
}
