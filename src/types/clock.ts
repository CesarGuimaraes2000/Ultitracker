export type ClockColorId =
  | 'pink'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'lime'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'purple';

export interface ClockColorOption {
  id: ClockColorId;
  label: string;
  swatch: string;
  fillSrc: string;
}

export interface ClockItemMeta {
  clockId: string;
  kind: 'bar' | 'fill' | 'title' | 'btn-minus' | 'btn-plus';
  size?: number;
  count?: number;
  colorId?: ClockColorId;
  title?: string;
}

export interface LocalClock {
  id: string;
  size: number;
  count: number;
  colorId: ClockColorId;
  title: string;
}
