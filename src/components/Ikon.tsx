import Svg, { Path } from 'react-native-svg';

const P: Record<string, string> = {
  home: 'M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z',
  cup: 'M5 8 H17 V15 A4 4 0 0 1 13 19 H9 A4 4 0 0 1 5 15 Z M17 10 H19 A2 2 0 0 1 19 14 H17 M8 3 V5 M12 3 V5',
  receipt: 'M6 3 H18 V21 L15 19 L12 21 L9 19 L6 21 Z M9 8 H15 M9 12 H15',
  user: 'M12 12 A4 4 0 1 0 12 4 A4 4 0 0 0 12 12 Z M4 20 A8 8 0 0 1 20 20',
  search: 'M11 18 A7 7 0 1 0 11 4 A7 7 0 0 0 11 18 Z M16 16 L21 21',
  bag: 'M5 8 H19 L18 20 H6 Z M9 8 V6.5 A3 3 0 0 1 15 6.5 V8',
  heart: 'M12 20 C5 15 3 11 3 8.5 A4.5 4.5 0 0 1 12 7 A4.5 4.5 0 0 1 21 8.5 C21 11 19 15 12 20 Z',
  plus: 'M12 5 V19 M5 12 H19',
  minus: 'M5 12 H19',
  trash: 'M5 7 H19 M9 7 V4 H15 V7 M7 7 L8 20 H16 L17 7',
  back: 'M15 5 L8 12 L15 19',
  right: 'M9 5 L16 12 L9 19',
  check: 'M5 12.5 L10 17.5 L19 7',
  pin: 'M12 21 C6 14 5 11 5 9 A7 7 0 0 1 19 9 C19 11 18 14 12 21 Z M12 11.5 A2.5 2.5 0 1 0 12 6.5 A2.5 2.5 0 0 0 12 11.5 Z',
  clock: 'M12 21 A9 9 0 1 0 12 3 A9 9 0 0 0 12 21 Z M12 7 V12 L15.5 14',
  star: 'M12 3.5 L14.6 9 L20.5 9.7 L16.1 13.7 L17.3 19.6 L12 16.6 L6.7 19.6 L7.9 13.7 L3.5 9.7 L9.4 9 Z',
  tag: 'M3 12 V4 H11 L21 14 L14 21 Z M7.5 8 H7.6',
  bike: 'M6 18 A3 3 0 1 0 6 12 A3 3 0 0 0 6 18 Z M18 18 A3 3 0 1 0 18 12 A3 3 0 0 0 18 18 Z M6 15 L10 8 H14 L18 15 M10 8 L9 6 H7',
  store: 'M4 9 L5.5 4 H18.5 L20 9 A2.5 2.5 0 0 1 15 9 A2.5 2.5 0 0 1 10 9 A2.5 2.5 0 0 1 5 9 M5 11 V20 H19 V11 M10 20 V15 H14 V20',
  qr: 'M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 H16 M18 14 H20 M14 18 H20 M16 16 V20',
  wallet: 'M4 7 H19 A1 1 0 0 1 20 8 V19 H5 A1 1 0 0 1 4 18 Z M4 7 L16 4 V7 M15 13 H17',
  cash: 'M3 7 H21 V17 H3 Z M12 14.5 A2.5 2.5 0 1 0 12 9.5 A2.5 2.5 0 0 0 12 14.5 Z',
  bank: 'M3 10 L12 4 L21 10 H3 Z M5 10 V18 M9.5 10 V18 M14.5 10 V18 M19 10 V18 M3 20 H21',
  bell: 'M6 17 V11 A6 6 0 0 1 18 11 V17 L20 19 H4 Z M10 21 H14',
  x: 'M6 6 L18 18 M18 6 L6 18',
  edit: 'M4 20 H8 L19 9 L15 5 L4 16 Z',
  logout: 'M10 4 H5 V20 H10 M14 8 L19 12 L14 16 M19 12 H9',
  gift: 'M4 10 H20 V20 H4 Z M3 7 H21 V10 H3 Z M12 7 V20',
  chart: 'M5 20 V12 M12 20 V5 M19 20 V9',
  lock: 'M6 11 H18 V20 H6 Z M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11',
  grid: 'M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 H20 V20 H14 Z',
};

export type NamaIkon = keyof typeof P;

export function Ikon({
  n,
  size = 22,
  color = '#1B1B1B',
  fill,
  w = 2,
}: {
  n: NamaIkon;
  size?: number;
  color?: string;
  fill?: string;
  w?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={P[n]}
        stroke={color}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={fill ?? 'none'}
      />
    </Svg>
  );
}
