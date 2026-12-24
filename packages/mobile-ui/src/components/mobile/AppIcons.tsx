import type { SVGProps } from 'react';

type AppIconProps = Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & {
  size?: number;
};

type IconPath = {
  d: string;
  filled?: boolean;
  stroked?: boolean;
  strokeWidth?: number;
  cap?: 'butt' | 'round' | 'square';
  join?: 'miter' | 'round' | 'bevel';
};

function createIcon(viewBox: string, paths: IconPath[]) {
  return function AppIcon({ size = 24, ...props }: AppIconProps) {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox={viewBox}
        fill="none"
        {...props}
      >
        {paths.map(path => (
          <path
            key={path.d}
            d={path.d}
            fill={path.filled ? 'currentColor' : 'none'}
            stroke={path.stroked ? 'currentColor' : 'none'}
            strokeWidth={path.strokeWidth}
            strokeLinecap={path.cap}
            strokeLinejoin={path.join}
          />
        ))}
      </svg>
    );
  };
}

export const AppHomeIcon = createIcon('0 0 24 24', [
  {
    d: 'M3.47,9.16 L12,2.53l8.53,6.63V19.58a1.89,1.89 0,0 1,-1.9 1.89H5.37a1.89,1.89 0,0 1,-1.9 -1.89Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M9.16,21.47V12h5.68v9.47',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const AppBulletListIcon = createIcon('0 0 24 24', [
  { d: 'M8.42,7H20.08', stroked: true, strokeWidth: 1, cap: 'round' },
  { d: 'M8.42,17H20.08', stroked: true, strokeWidth: 1, cap: 'round' },
  { d: 'M8.42,12H12', stroked: true, strokeWidth: 1, cap: 'round' },
  {
    d: 'M4.33,7.03m-1.33,0a1.33,1.33 0,1 1,2.66 0a1.33,1.33 0,1 1,-2.66 0',
    filled: true,
  },
  {
    d: 'M4.33,17.03m-1.33,0a1.33,1.33 0,1 1,2.66 0a1.33,1.33 0,1 1,-2.66 0',
    filled: true,
  },
  {
    d: 'M4.33,12.03m-1.33,0a1.33,1.33 0,1 1,2.66 0a1.33,1.33 0,1 1,-2.66 0',
    filled: true,
  },
]);

export const AppFlagIcon = createIcon('0 0 24 24', [
  {
    d: 'M4,4h14.5A1.52,1.52 0,0 1,20 5.54v4.92A1.52,1.52 0,0 1,18.5 12H4Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M4,2V22', stroked: true, strokeWidth: 1, cap: 'round' },
]);

export const AppSyncVariantIcon = createIcon('0 0 24 24', [
  {
    d: 'M7.5,9.3 L3.91,5.71 7.5,2.11',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
  },
  {
    d: 'M3.91,5.71H16.5A3.59,3.59 0,0 1,20.09 9.3v1.8',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
  },
  {
    d: 'M16.5,14.7l3.59,3.59 -3.59,3.6',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
  },
  {
    d: 'M20.09,18.29H7.5A3.59,3.59 0,0 1,3.91 14.7V12.9',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
  },
]);

export const AppTrendingUpIcon = createIcon('0 0 24 24', [
  {
    d: 'M19.12,8.12 L13,14.27 9.73,11 4.88,15.88',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
  },
  { d: 'M15.24,8.12h3.88V12', stroked: true, strokeWidth: 1, cap: 'round' },
]);

export const AppTrendingDownIcon = createIcon('0 0 24 24', [
  {
    d: 'M19.12,15.88 L13,9.73 9.73,13 4.88,8.12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
  },
  { d: 'M15.24,15.88h3.88V12', stroked: true, strokeWidth: 1, cap: 'round' },
]);

export const AppCreditCardIcon = createIcon('0 0 24 24', [
  { d: 'M21.27,8.5H2.73', stroked: true, strokeWidth: 1, cap: 'round' },
  { d: 'M14.5,15.5H13', stroked: true, strokeWidth: 1, cap: 'round' },
  { d: 'M17.5,15.5m-1,0a1,1 0,1 1,2 0a1,1 0,1 1,-2 0', filled: true },
  {
    d: 'M5.06,4.5L18.94,4.5A2.56,2.56 0,0 1,21.5 7.06L21.5,17.19A2.56,2.56 0,0 1,18.94 19.75L5.06,19.75A2.56,2.56 0,0 1,2.5 17.19L2.5,7.06A2.56,2.56 0,0 1,5.06 4.5z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const AppAddIcon = createIcon('0 0 24 24', [
  { d: 'M19,13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z', filled: true },
]);

export const AppWalletIcon = createIcon('0 0 24 24', [
  {
    d: 'M4.5,7.5H18.5A2.5,2.5 0,0 1,21 10V18A2.5,2.5 0,0 1,18.5 20.5H4.5A2.5,2.5 0,0 1,2 18V7.5A2.5,2.5 0,0 1,4.5 5H17.5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M2,7.5L16.5,3.5A2.5,2.5 0,0 1,19.5 5.91V7.5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M16.5,12.5h4.5v4H16.5A2,2 0,0 1,16.5 12.5z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M18.5,14.5m-0.5,0a0.5,0.5 0,1 1,1 0a0.5,0.5 0,1 1,-1 0', filled: true },
]);
