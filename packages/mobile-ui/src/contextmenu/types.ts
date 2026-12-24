import type { MenuItem } from '@myfinances/components/menu';

export type ContextMenuItem =
  | (Extract<MenuItem, object> & {
      hidden?: boolean;
      order?: number;
      onClick?: () => void;
    })
  | Extract<MenuItem, symbol>;
