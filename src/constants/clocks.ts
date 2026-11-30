import type { ClockColorId, ClockColorOption } from '../types/clock';

export const MIN_CLOCK_SIZE = 1;
export const MAX_CLOCK_SIZE = 20;
export const DEFAULT_CLOCK_SIZE = 4;
export const DEFAULT_CLOCK_COLOR: ClockColorId = 'pink';

export const CLOCK_BAR_DIMENSIONS = {
  width: 672,
  height: 232,
  scale: 4,
  grooveX: 23,
  grooveY: 22,
  grooveW: 120,
  grooveH: 13,
} as const;

export const CLOCK_FILL_DIMENSIONS = {
  width: 480,
  height: 52,
} as const;

export const CLOCK_BUTTON_SPRITES = {
  minus: {
    src: '/assets/sprites/clocks/minus.png',
    width: 208,
    height: 208,
  },
  plus: {
    src: '/assets/sprites/clocks/plus.png',
    width: 208,
    height: 208,
  },
} as const;

export const CLOCK_COLORS: ClockColorOption[] = [
  {
    id: 'pink',
    label: 'Pink',
    swatch: '#E99DC2',
    fillSrc: '/assets/sprites/clocks/fill-pink.png',
  },
  {
    id: 'red',
    label: 'Red',
    swatch: '#E99D9D',
    fillSrc: '/assets/sprites/clocks/fill-red.png',
  },
  {
    id: 'orange',
    label: 'Orange',
    swatch: '#E9BF9D',
    fillSrc: '/assets/sprites/clocks/fill-orange.png',
  },
  {
    id: 'yellow',
    label: 'Yellow',
    swatch: '#E9E29D',
    fillSrc: '/assets/sprites/clocks/fill-yellow.png',
  },
  {
    id: 'lime',
    label: 'Light Green',
    swatch: '#AAE99D',
    fillSrc: '/assets/sprites/clocks/fill-lime.png',
  },
  {
    id: 'green',
    label: 'Green',
    swatch: '#75BF87',
    fillSrc: '/assets/sprites/clocks/fill-green.png',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    swatch: '#9DD7E9',
    fillSrc: '/assets/sprites/clocks/fill-cyan.png',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatch: '#7994D1',
    fillSrc: '/assets/sprites/clocks/fill-blue.png',
  },
  {
    id: 'purple',
    label: 'Purple',
    swatch: '#BF9DE9',
    fillSrc: '/assets/sprites/clocks/fill-purple.png',
  },
];

export function clampClockSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CLOCK_SIZE;
  return Math.max(MIN_CLOCK_SIZE, Math.min(MAX_CLOCK_SIZE, Math.floor(value)));
}

export function getClockBarSrc(size: number): string {
  return `/assets/sprites/clocks/bar-${clampClockSize(size)}.png`;
}

export function getClockColorOption(colorId?: string): ClockColorOption {
  if (colorId) {
    const match = CLOCK_COLORS.find((c) => c.id === colorId);
    if (match) return match;
  }
  return CLOCK_COLORS[0];
}
