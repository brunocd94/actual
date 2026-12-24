import * as Platform from '@myfinances/core/shared/platform';

export function useIsTestEnv(): boolean {
  return Platform.isPlaywright;
}
