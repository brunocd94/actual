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
