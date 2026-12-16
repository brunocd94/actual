// Ícones extraídos dos vetores `ic_*_outlined` do Mobills (traço de 1px, 24x24).
import type { SVGProps } from 'react';

type MobillsIconProps = Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & {
  size?: number;
};

type IconPath = {
  d: string;
  filled?: boolean;
  stroked?: boolean;
  strokeWidth?: number;
  cap?: 'butt' | 'round' | 'square';
  join?: 'miter' | 'round' | 'bevel';
  evenOdd?: boolean;
};

function createIcon(viewBox: string, paths: IconPath[]) {
  return function MobillsIcon({ size = 24, ...props }: MobillsIconProps) {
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
            fillRule={path.evenOdd ? 'evenodd' : undefined}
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

export const MobillsHomeIcon = createIcon('0 0 24 24', [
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

export const MobillsBulletListIcon = createIcon('0 0 24 24', [
  {
    d: 'M8.42,7H20.08',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M8.42,17H20.08',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M8.42,12H12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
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

export const MobillsFlagIcon = createIcon('0 0 24 24', [
  {
    d: 'M8,12V5.54A1.52,1.52 0,0 1,9.5 4h9A1.52,1.52 0,0 1,20 5.54v4.92A1.52,1.52 0,0 1,18.5 12H8Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M4,2V22', stroked: true, strokeWidth: 1, cap: 'round', join: 'round' },
]);

export const MobillsDotsHorizontalIcon = createIcon('0 0 24 24', [
  {
    d: 'M17,12m-1.33,0a1.33,1.33 0,1 1,2.66 0a1.33,1.33 0,1 1,-2.66 0',
    filled: true,
  },
  {
    d: 'M7,12m-1.33,0a1.33,1.33 0,1 1,2.66 0a1.33,1.33 0,1 1,-2.66 0',
    filled: true,
  },
  {
    d: 'M12,12m-1.33,0a1.33,1.33 0,1 1,2.66 0a1.33,1.33 0,1 1,-2.66 0',
    filled: true,
  },
]);

export const MobillsSyncVariantIcon = createIcon('0 0 24 24', [
  {
    d: 'M7.5,9.3 L3.91,5.71 7.5,2.11',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M3.91,5.71H16.5A3.59,3.59 0,0 1,20.09 9.3v1.8',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M16.5,14.7l3.59,3.59 -3.59,3.6',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M20.09,18.29H7.5A3.59,3.59 0,0 1,3.91 14.7V12.9',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsTrendingUpIcon = createIcon('0 0 24 24', [
  {
    d: 'M19.12,8.12 L13,14.27 9.73,11 4.88,15.88',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M15.24,8.12h3.88V12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsTrendingDownIcon = createIcon('0 0 24 24', [
  {
    d: 'M19.12,15.88 L13,9.73 9.73,13 4.88,8.12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M15.24,15.88h3.88V12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsCreditCardIcon = createIcon('0 0 24 24', [
  {
    d: 'M21.27,8.5H2.73',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M14.5,15.5H13',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M17.5,15.5m-1,0a1,1 0,1 1,2 0a1,1 0,1 1,-2 0', filled: true },
  {
    d: 'M5.06,4.5L18.94,4.5A2.56,2.56 0,0 1,21.5 7.06L21.5,17.19A2.56,2.56 0,0 1,18.94 19.75L5.06,19.75A2.56,2.56 0,0 1,2.5 17.19L2.5,7.06A2.56,2.56 0,0 1,5.06 4.5z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsAddIcon = createIcon('0 0 24 24', [
  { d: 'M19,13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z', filled: true },
]);

export const MobillsEyeIcon = createIcon('0 0 24 24', [
  {
    d: 'M4.87,12S7.47,6.82 12,6.82 19.13,12 19.13,12s-2.6,5.18 -7.13,5.18S4.87,12 4.87,12Z',
    stroked: true,
    strokeWidth: 0.84,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M12,12m-1.94,0a1.94,1.94 0,1 1,3.88 0a1.94,1.94 0,1 1,-3.88 0',
    stroked: true,
    strokeWidth: 0.84,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsEyeOffIcon = createIcon('0 0 24 24', [
  {
    d: 'M15.84,15.84A6.5,6.5 0,0 1,12 17.18C7.47,17.18 4.88,12 4.88,12A11.89,11.89 0,0 1,8.16 8.16M10.64,7A5.68,5.68 0,0 1,12 6.82c4.53,0 7.12,5.18 7.12,5.18a11.5,11.5 0,0 1,-1.4 2.06m-4.35,-0.69a1.94,1.94 0,1 1,-2.84 -2.65l0.1,-0.09',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M4.88,4.88L19.12,19.12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsArrowUpIcon = createIcon('0 0 24 24', [
  {
    d: 'M12,19.5L12,4.5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M4.5,12 L12,4.5 19.5,12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsArrowDownIcon = createIcon('0 0 24 24', [
  {
    d: 'M12,4.5L12,19.5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M19.5,12 L12,19.5 4.5,12',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsChevronDownIcon = createIcon('0 0 24 24', [
  {
    d: 'M4.88,8.44 L12,15.56l7.12,-7.12',
    stroked: true,
    strokeWidth: 1.5,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsChevronRightIcon = createIcon('0 0 960 960', [
  {
    d: 'm531.69,480 l-184,-184L376,267.69 588.31,480 376,692.31 347.69,664l184,-184Z',
    filled: true,
  },
]);

export const MobillsChevronLeftIcon = createIcon('0 0 960 960', [
  {
    d: 'M560,692.31 L347.69,480 560,267.69 588.31,296l-184,184 184,184L560,692.31Z',
    filled: true,
  },
]);

export const MobillsPersonCircleIcon = createIcon('0 0 24 24', [
  {
    d: 'M12,9.46m-2.83,0a2.83,2.83 0,1 1,5.66 0a2.83,2.83 0,1 1,-5.66 0',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M7.48,17.37h0A3.39,3.39 0,0 1,10.87 14h2.26a3.39,3.39 0,0 1,3.39 3.39h0',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M12,12m-9.89,0a9.89,9.89 0,1 1,19.78 0a9.89,9.89 0,1 1,-19.78 0',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsCalendarCheckedIcon = createIcon('0 0 24 24', [
  {
    d: 'M5,4.25L19,4.25A3,3 0,0 1,22 7.25L22,18.25A3,3 0,0 1,19 21.25L5,21.25A3,3 0,0 1,2 18.25L2,7.25A3,3 0,0 1,5 4.25z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M8,5.75L8,2.75',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M16,5.75L16,2.75',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M16,9.36L10.95,14.64',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M8,12.08L10.95,14.64',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsPencilIcon = createIcon('0 0 24 24', [
  {
    d: 'M18.75,8.33 L9.24,17.85 4.61,19.39l1.54,-4.63 9.52,-9.51a2.18,2.18 0,0 1,3.08 0h0A2.18,2.18 0,0 1,18.75 8.33Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M14.9,7.56L16.44,9.1',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsTagIcon = createIcon('0 0 24 24', [
  {
    d: 'M20,13.62 L13.63,20a1.78,1.78 0,0 1,-2.51 0h0L3.5,12.37V3.5h8.87L20,11.12A1.77,1.77 0,0 1,20 13.62Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M7.93,7.94L7.93,7.94',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsBellsIcon = createIcon('0 0 24 24', [
  {
    d: 'M22,17L2,17a3,3 0,0 0,3 -3L5,9A7,7 0,0 1,19 9v5A3,3 0,0 0,22 17ZM13.73,21a2,2 0,0 1,-2.73 0.73,2 2,0 0,1 -0.73,-0.73',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsPinIcon = createIcon('0 0 24 24', [
  {
    d: 'M6.93,9.69a1.07,1.07 0,0 0,-0.38 1.47,0.89 0.89,0 0,0 0.16,0.22l5.91,5.91a1.07,1.07 0,0 0,1.52 0,0.87 0.87,0 0,0 0.17,-0.22 5.38,5.38 0,0 0,0.58 -4l4.7,-3a1.08,1.08 0,0 0,0.33 -1.49,0.65 0.65,0 0,0 -0.15,-0.18l-4.2,-4.2a1.07,1.07 0,0 0,-1.52 0,0.84 0.84,0 0,0 -0.15,0.18l-3,4.7A5.38,5.38 0,0 0,6.93 9.69Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M9.66,14.33L3.91,20.09',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsRefreshIcon = createIcon('0 0 24 24', [
  {
    d: 'M20.09,5.52v4.86H15.24',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M18.06,14.43a7.29,7.29 0,1 1,-4.44 -9.3,7.2 7.2,0 0,1 2.72,1.72l3.75,3.53',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsMicrophoneIcon = createIcon('0 0 24 24', [
  {
    d: 'M14.5,22h-5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M19.5,10.5a7.5,7.5 0,0 1,-15 0',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M12,18v4', stroked: true, strokeWidth: 1, cap: 'round', join: 'round' },
  {
    d: 'M8.5,8.5v-3A3.5,3.5 0,0 1,12 2h0a3.5,3.5 0,0 1,3.5 3.5h0v5A3.5,3.5 0,0 1,12 14h0a3.5,3.5 0,0 1,-3.5 -3.5v-5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsCircleCheckedIcon = createIcon('0 0 24 24', [
  {
    d: 'M20.14,11.26V12a8.13,8.13 0,1 1,-4.83 -7.44',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M20.14,5.49 L12,13.64 9.56,11.2',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsCloseIcon = createIcon('0 0 24 25', [
  {
    d: 'M18.295 7.55946C18.6844 7.1701 18.6844 6.53882 18.295 6.14946C17.9056 5.7601 17.2744 5.7601 16.885 6.14946L12 11.0345L7.115 6.14946C6.72564 5.7601 6.09436 5.7601 5.705 6.14946C5.31564 6.53882 5.31564 7.1701 5.705 7.55946L10.59 12.4445L5.705 17.3295C5.31564 17.7188 5.31564 18.3501 5.705 18.7395C6.09436 19.1288 6.72564 19.1288 7.115 18.7395L12 13.8545L16.885 18.7395C17.2744 19.1288 17.9056 19.1288 18.295 18.7395C18.6844 18.3501 18.6844 17.7188 18.295 17.3295L13.41 12.4445L18.295 7.55946Z',
    filled: true,
  },
]);

export const MobillsInformationIcon = createIcon('0 0 24 24', [
  {
    d: 'M12,12m-8.54,0a8.54,8.54 0,1 1,17.08 0a8.54,8.54 0,1 1,-17.08 0',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M9.51,9.43a2.57,2.57 0,0 1,5 0.86c0,1.71 -2.57,2.56 -2.57,2.56',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M12.01,16.3m-0.81,0a0.81,0.81 0,1 1,1.62 0a0.81,0.81 0,1 1,-1.62 0',
    stroked: true,
    strokeWidth: 0.75,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsWalletIcon = createIcon('0 0 24 24', [
  {
    d: 'M3,21V9.5A2.5,2.5 0,0 1,5.5 7h13A2.5,2.5 0,0 1,21 9.5v9A2.5,2.5 0,0 1,18.5 21H3Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M3,13V5.5A2.5,2.5 0,0 1,5.5 3h8A2.5,2.5 0,0 1,16 5.5V7',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M15,14m-1,0a1,1 0,1 1,2 0a1,1 0,1 1,-2 0', filled: true },
]);

export const MobillsBankIcon = createIcon('0 0 24 24', [
  {
    d: 'M12,2.56l9.08,4.78H2.92L12,2.56m0,-1a1,1 0,0 0,-0.47 0.12L2.45,6.46a1,1 0,0 0,0.47 1.88H21.08a1,1 0,0 0,0.47 -1.88L12.47,1.68A1,1 0,0 0,12 1.56Z',
    filled: true,
  },
  {
    d: 'M21.08,21.44L2.92,21.44',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M21.08,19.05L2.92,19.05',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M21.08,10.45L2.92,10.45',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M9.37,18.81L9.37,10.69',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M4.59,18.81L4.59,10.69',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M18.93,18.81L18.93,10.69',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M14.15,18.81L14.15,10.69',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsChartPieIcon = createIcon('0 0 24 24', [
  {
    d: 'M15.1,2.81a5.94,5.94 0,0 1,4.1 1.5c1.49,1.49 1.49,4.47 1.49,4.47h-6v-6h0.37m0,-1h-0.46a1,1 0,0 0,-0.91 1v6a1,1 0,0 0,1 1h6a1,1 0,0 0,1 -1c0,-0.35 -0.05,-3.45 -1.78,-5.18A7,7 0,0 0,15.1 1.81Z',
    filled: true,
  },
  {
    d: 'M10.76,5.3v8H18.7a7.76,7.76 0,0 1,-7.6 7.94A7.79,7.79 0,0 1,3.31 13.4c0,-4.3 3.14,-8.1 7.45,-8.1m0,-1c-4.66,0 -8.45,4.08 -8.45,9.1a8.8,8.8 0,0 0,8.79 8.79,8.78 8.78,0 0,0 8.6,-8.94 1,1 0,0 0,-1 -1H11.76V5.3a1,1 0,0 0,-1 -1Z',
    filled: true,
  },
]);

export const MobillsCheckIcon = createIcon('0 0 24 24', [
  {
    d: 'M19.78,6.65 L9.08,17.35 4.22,12.49',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsCalendarIcon = createIcon('0 0 24 24', [
  {
    d: 'M5,4.5L19,4.5A3,3 0,0 1,22 7.5L22,18.5A3,3 0,0 1,19 21.5L5,21.5A3,3 0,0 1,2 18.5L2,7.5A3,3 0,0 1,5 4.5z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M5.5,10.5L18.5,10.5',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  { d: 'M8,6L8,3', stroked: true, strokeWidth: 1, cap: 'round', join: 'round' },
  {
    d: 'M16,6L16,3',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsFilterIcon = createIcon('0 0 24 24', [
  {
    d: 'M19.12,5.59H4.88l5.7,6.74V17l2.84,1.43V12.33Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsSettingsIcon = createIcon('0 0 24 24', [
  {
    d: 'M12,12m-2.46,0a2.46,2.46 0,1 1,4.92 0a2.46,2.46 0,1 1,-4.92 0',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M18.07,14.46A1.36,1.36 0,0 0,18.34 16l0.05,0.05a1.64,1.64 0,1 1,-2.32 2.33l-0.05,0a1.36,1.36 0,0 0,-2.31 1v0.14a1.65,1.65 0,1 1,-3.29 0v-0.07a1.34,1.34 0,0 0,-0.88 -1.24,1.36 1.36,0 0,0 -1.49,0.27L8,18.39a1.64,1.64 0,0 1,-2.33 -2.32l0,-0.05a1.36,1.36 0,0 0,-1 -2.31H4.62a1.65,1.65 0,1 1,0 -3.29h0.07a1.34,1.34 0,0 0,1.24 -0.88,1.36 1.36,0 0,0 -0.27,-1.49l0,-0.05A1.64,1.64 0,0 1,7.93 5.67l0.05,0A1.33,1.33 0,0 0,9.47 6h0.07a1.35,1.35 0,0 0,0.82 -1.23V4.62a1.64,1.64 0,1 1,3.28 0v0.07A1.36,1.36 0,0 0,15 6,1.34 1.34,0 0,0 16,5.66l0.05,0a1.64,1.64 0,1 1,2.33 2.32l0,0.05A1.33,1.33 0,0 0,18 9.47v0.07a1.35,1.35 0,0 0,1.23 0.82h0.14a1.64,1.64 0,1 1,0 3.28h-0.07A1.36,1.36 0,0 0,18.07 14.46Z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);

export const MobillsOrientationVerticalIcon = createIcon('0 0 24 24', [
  {
    d: 'M3.85,2.94L20.14,2.94A0.91,0.91 0,0 1,21.05 3.85L21.05,9.27A0.91,0.91 0,0 1,20.14 10.18L3.85,10.18A0.91,0.91 0,0 1,2.94 9.27L2.94,3.85A0.91,0.91 0,0 1,3.85 2.94z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
  {
    d: 'M3.85,13.81L20.14,13.81A0.91,0.91 0,0 1,21.05 14.72L21.05,20.14A0.91,0.91 0,0 1,20.14 21.05L3.85,21.05A0.91,0.91 0,0 1,2.94 20.14L2.94,14.72A0.91,0.91 0,0 1,3.85 13.81z',
    stroked: true,
    strokeWidth: 1,
    cap: 'round',
    join: 'round',
  },
]);
