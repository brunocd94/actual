import type { ComponentProps, SVGProps } from 'react';

export type FlaticonIconProps = Omit<
  SVGProps<SVGSVGElement>,
  'ref' | 'width' | 'height'
> & {
  width?: number | string;
  height?: number | string;
  title?: string;
  role?: string;
};

const specialNames: Record<string, string> = {
  add: 'add',
  plus: 'add',
  delete: 'trash',
  trash: 'trash',
  check: 'check',
  checkmark: 'check',
  close: 'cross',
  home: 'home',
  wallet: 'wallet',
  piggybank: 'piggy-bank',
  creditcard: 'credit-card',
  cog: 'settings',
  settings: 'settings',
  tuning: 'settings-sliders',
  reports: 'chart-pie',
  chart: 'chart-pie',
  search: 'search',
  calendar: 'calendar',
  folder: 'folder',
  bell: 'bell',
  dots: 'menu-dots',
  cheveronleft: 'angle-small-left',
  cheveronright: 'angle-small-right',
  cheverondown: 'angle-small-down',
  cheveronup: 'angle-small-up',
  expandarrow: 'angle-small-down',
  pencil1: 'pencil',
  pencilwrite: 'edit',
  pencilwritealternate: 'edit',
  informationoutline: 'info',
  alerttriangle: 'triangle-warning',
  arrowbuttondown1: 'angle-double-small-down',
  arrowbuttonleft1: 'angle-double-small-left',
  arrowbuttonright1: 'angle-double-small-right',
  arrowbuttonsingleleft1: 'angle-small-left',
  arrowbuttonup1: 'angle-double-small-up',
  arrowthickdown: 'arrow-down',
  arrowthickright: 'arrow-right',
  arrowthickup: 'arrow-up',
  arrowthindown: 'arrow-small-down',
  arrowthinright: 'arrow-small-right',
  arrowthinup: 'arrow-small-up',
  arrowssynchronize: 'refresh',
  calendar3: 'calendar',
  chartbar: 'stats',
  checkall: 'list-check',
  checkcircle1: 'check-circle',
  checkcirclehollow: 'check-circle',
  closeparenthesis: 'brackets-round',
  cloudunknown: 'cloud-question',
  code: 'code-simple',
  customnotespaper: 'note',
  dotshorizontaltriple: 'menu-dots',
  downandrightarrow: 'arrow-turn-down-right',
  editskull1: 'skull',
  exclamationoutline: 'exclamation',
  exclamationsolid: 'exclamation',
  favoritestar: 'star',
  filedouble: 'copy',
  hash: 'hastag',
  hyperlink2: 'link-alt',
  informationcircle: 'info',
  leftarrow2: 'arrow-small-left',
  library: 'book-alt',
  listbullet: 'list',
  location: 'marker',
  lockclosed: 'lock',
  lockopen: 'unlock',
  menu: 'menu-burger',
  moneybag: 'sack-dollar',
  navigationmenu: 'menu-burger',
  notifications: 'bell',
  openparenthesis: 'brackets-round',
  refresharrow: 'refresh',
  remove: 'cross',
  rightarrow2: 'arrow-small-right',
  searchalternate: 'search',
  subtract: 'minus',
  sum: 'sigma',
  tag: 'tags',
  time: 'clock',
  uncheckall: 'square',
  usergroup: 'users',
  validationcheck: 'check',
  viewhide: 'eye-crossed',
  viewshow: 'eye',
};

function toKebabCase(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export function createFlaticonIcon(name: string) {
  const normalized = name.replace(/^Svg/, '').replace(/[^a-zA-Z0-9]/g, '');
  const key = normalized.toLowerCase();
  const iconName = specialNames[key] ?? toKebabCase(normalized) ?? 'circle';

  return function FlaticonIcon({
    width,
    height,
    style,
    className,
    onClick,
    title,
    role,
  }: FlaticonIconProps) {
    const size = width ?? height ?? 16;
    return (
      <i
        aria-hidden="true"
        className={`fi fi-rr-${iconName}${className ? ` ${className}` : ''}`}
        onClick={onClick as ComponentProps<'i'>['onClick']}
        role={role}
        title={title}
        style={{
          display: 'inline-grid',
          placeItems: 'center',
          width,
          height,
          fontSize: typeof size === 'number' ? size : undefined,
          lineHeight: 1,
          color: 'inherit',
          ...style,
        }}
      />
    );
  };
}
