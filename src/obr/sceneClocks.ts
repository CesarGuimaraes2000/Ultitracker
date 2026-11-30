import OBR, {
  buildImage,
  buildLabel,
  type Image,
  type Item,
} from '@owlbear-rodeo/sdk';
import {
  CLOCK_BAR_PREFIX,
  CLOCK_BTN_MINUS_PREFIX,
  CLOCK_BTN_PLUS_PREFIX,
  CLOCK_FILL_PREFIX,
  CLOCK_META_KEY,
  CLOCK_TITLE_PREFIX,
} from '../constants/keys';
import {
  CLOCK_BAR_DIMENSIONS,
  CLOCK_BUTTON_SPRITES,
  CLOCK_FILL_DIMENSIONS,
  clampClockSize,
  getClockBarSrc,
  getClockColorOption,
} from '../constants/clocks';
import { resolveAssetUrl } from '../constants/sprites';
import type { ClockColorId, ClockItemMeta } from '../types/clock';
import type { MapPoint } from '../types/tracker';

const CLOCK_BAR_CELLS_TALL = 0.85;
const CLOCK_BTN_CELLS_TALL = 0.34;
const CLOCK_BTN_OFFSET_X_CELLS = 0.38;
const CLOCK_BTN_OFFSET_Y_CELLS = CLOCK_BAR_CELLS_TALL / 2 + 0.3;
const CLOCK_TITLE_OFFSET_Y_CELLS = CLOCK_BAR_CELLS_TALL / 2 + 0.08;

export function getClockItemMeta(item: Item): ClockItemMeta | null {
  const raw = item.metadata?.[CLOCK_META_KEY];
  if (typeof raw !== 'object' || raw === null) return null;
  const rec = raw as Record<string, unknown>;
  if (
    typeof rec.clockId !== 'string' ||
    !rec.clockId ||
    (rec.kind !== 'bar' &&
      rec.kind !== 'fill' &&
      rec.kind !== 'title' &&
      rec.kind !== 'btn-minus' &&
      rec.kind !== 'btn-plus')
  ) {
    return null;
  }
  return rec as unknown as ClockItemMeta;
}

function createClockId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${ts}-${rand}`;
}

async function resolveSpawnAnchor(sceneDpi: number): Promise<MapPoint> {
  const [vw, vh, existingBars] = await Promise.all([
    OBR.viewport.getWidth(),
    OBR.viewport.getHeight(),
    OBR.scene.items.getItems((item) => getClockItemMeta(item)?.kind === 'bar'),
  ]);

  const base = await OBR.viewport.inverseTransformPoint({
    x: vw / 2,
    y: vh / 2,
  });

  const stepY = 1.45 * sceneDpi;
  const stepX = 2.8 * sceneDpi;
  const minDist = 0.45 * sceneDpi;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const col = Math.floor(attempt / 4);
    const row = attempt % 4;
    const candidate: MapPoint = {
      x: base.x + col * stepX,
      y: base.y + row * stepY,
    };

    const occupied = existingBars.some(
      (bar) =>
        Math.hypot(bar.position.x - candidate.x, bar.position.y - candidate.y) <
        minDist,
    );
    if (!occupied) return candidate;
  }

  return base;
}

function computeBarDpi(): number {
  return Math.max(
    1,
    Math.round(CLOCK_BAR_DIMENSIONS.height / CLOCK_BAR_CELLS_TALL),
  );
}

function buildClockFillItem(params: {
  clockId: string;
  barId: string;
  barPos: MapPoint;
  barZIndex: number;
  size: number;
  count: number;
  colorId: ClockColorId;
  sceneDpi: number;
}): Image {
  const barDpi = computeBarDpi();
  const unitPerUpscaledPx = params.sceneDpi / barDpi;
  const color = getClockColorOption(params.colorId);

  // Center of Bar.png (672x232) is (336, 116).
  // Inner groove (23..142, 22..34) at 4x starts at x=92 and has vertical center y=114.
  const fillPos: MapPoint = {
    x:
      params.barPos.x +
      (CLOCK_BAR_DIMENSIONS.grooveX * CLOCK_BAR_DIMENSIONS.scale -
        CLOCK_BAR_DIMENSIONS.width / 2) *
        unitPerUpscaledPx,
    y:
      params.barPos.y +
      ((CLOCK_BAR_DIMENSIONS.grooveY + CLOCK_BAR_DIMENSIONS.grooveH / 2) *
        CLOCK_BAR_DIMENSIONS.scale -
        CLOCK_BAR_DIMENSIONS.height / 2) *
        unitPerUpscaledPx,
  };

  return buildImage(
    {
      width: CLOCK_FILL_DIMENSIONS.width,
      height: CLOCK_FILL_DIMENSIONS.height,
      mime: 'image/png',
      url: resolveAssetUrl(color.fillSrc),
    },
    {
      dpi: barDpi,
      offset: {
        x: 0,
        y: CLOCK_FILL_DIMENSIONS.height / 2,
      },
    },
  )
    .id(`${CLOCK_FILL_PREFIX}${params.clockId}`)
    .name('UltiTracker Clock Fill')
    .layer('PROP')
    .position(fillPos)
    .scale({ x: params.count / params.size, y: 1 })
    .visible(true)
    .zIndex(params.barZIndex + 1)
    .disableAutoZIndex(true)
    .disableHit(true)
    .attachedTo(params.barId)
    .disableAttachmentBehavior(['SCALE', 'ROTATION'])
    .metadata({
      [CLOCK_META_KEY]: {
        clockId: params.clockId,
        kind: 'fill',
      } satisfies ClockItemMeta,
    })
    .build();
}

export async function createClockOnScene(params: {
  size: number;
  colorId: ClockColorId;
  title?: string;
}): Promise<string | null> {
  if (!OBR.isAvailable || !(await OBR.scene.isReady())) return null;

  const size = clampClockSize(params.size);
  const color = getClockColorOption(params.colorId);
  const trimmedTitle = (params.title ?? '').trim();
  const clockId = createClockId();

  const sceneDpi = await OBR.scene.grid.getDpi();
  const anchor = await resolveSpawnAnchor(sceneDpi);
  const baseZ = Date.now();

  const barId = `${CLOCK_BAR_PREFIX}${clockId}`;
  const minusId = `${CLOCK_BTN_MINUS_PREFIX}${clockId}`;
  const plusId = `${CLOCK_BTN_PLUS_PREFIX}${clockId}`;
  const titleId = `${CLOCK_TITLE_PREFIX}${clockId}`;

  const barDpi = computeBarDpi();
  const btnDpi = Math.max(
    1,
    Math.round(CLOCK_BUTTON_SPRITES.plus.height / CLOCK_BTN_CELLS_TALL),
  );
  const controlsY = anchor.y + CLOCK_BTN_OFFSET_Y_CELLS * sceneDpi;
  const controlsGapX = CLOCK_BTN_OFFSET_X_CELLS * sceneDpi;

  const barMeta: ClockItemMeta = {
    clockId,
    kind: 'bar',
    size,
    count: 0,
    colorId: color.id,
    title: trimmedTitle || undefined,
  };

  const barItem: Image = buildImage(
    {
      width: CLOCK_BAR_DIMENSIONS.width,
      height: CLOCK_BAR_DIMENSIONS.height,
      mime: 'image/png',
      url: resolveAssetUrl(getClockBarSrc(size)),
    },
    {
      dpi: barDpi,
      offset: {
        x: CLOCK_BAR_DIMENSIONS.width / 2,
        y: CLOCK_BAR_DIMENSIONS.height / 2,
      },
    },
  )
    .id(barId)
    .name(trimmedTitle ? `UltiTracker Clock: ${trimmedTitle}` : `UltiTracker Clock (${size})`)
    .layer('PROP')
    .position(anchor)
    .scale({ x: 1, y: 1 })
    .zIndex(baseZ)
    .disableAutoZIndex(true)
    .disableHit(false)
    .metadata({ [CLOCK_META_KEY]: barMeta })
    .build();

  const minusItem: Image = buildImage(
    {
      width: CLOCK_BUTTON_SPRITES.minus.width,
      height: CLOCK_BUTTON_SPRITES.minus.height,
      mime: 'image/png',
      url: resolveAssetUrl(CLOCK_BUTTON_SPRITES.minus.src),
    },
    {
      dpi: btnDpi,
      offset: {
        x: CLOCK_BUTTON_SPRITES.minus.width / 2,
        y: CLOCK_BUTTON_SPRITES.minus.height / 2,
      },
    },
  )
    .id(minusId)
    .name('UltiTracker Clock Minus')
    .layer('PROP')
    .position({ x: anchor.x - controlsGapX, y: controlsY })
    .scale({ x: 1, y: 1 })
    .zIndex(baseZ + 10)
    .disableAutoZIndex(true)
    .disableHit(false)
    .attachedTo(barId)
    .disableAttachmentBehavior(['SCALE', 'ROTATION'])
    .metadata({
      [CLOCK_META_KEY]: {
        clockId,
        kind: 'btn-minus',
      } satisfies ClockItemMeta,
    })
    .build();

  const plusItem: Image = buildImage(
    {
      width: CLOCK_BUTTON_SPRITES.plus.width,
      height: CLOCK_BUTTON_SPRITES.plus.height,
      mime: 'image/png',
      url: resolveAssetUrl(CLOCK_BUTTON_SPRITES.plus.src),
    },
    {
      dpi: btnDpi,
      offset: {
        x: CLOCK_BUTTON_SPRITES.plus.width / 2,
        y: CLOCK_BUTTON_SPRITES.plus.height / 2,
      },
    },
  )
    .id(plusId)
    .name('UltiTracker Clock Plus')
    .layer('PROP')
    .position({ x: anchor.x + controlsGapX, y: controlsY })
    .scale({ x: 1, y: 1 })
    .zIndex(baseZ + 11)
    .disableAutoZIndex(true)
    .disableHit(false)
    .attachedTo(barId)
    .disableAttachmentBehavior(['SCALE', 'ROTATION'])
    .metadata({
      [CLOCK_META_KEY]: {
        clockId,
        kind: 'btn-plus',
      } satisfies ClockItemMeta,
    })
    .build();

  // No fill item is added at count 0 so the GM never sees a translucent hidden-item ghost.
  const items: Item[] = [barItem, minusItem, plusItem];

  if (trimmedTitle.length > 0) {
    const titleItem = buildLabel()
      .id(titleId)
      .name('UltiTracker Clock Title')
      .plainText(trimmedTitle)
      .fontFamily('Roboto')
      .fontSize(18)
      .fontWeight(600)
      .padding(6)
      .fillColor('#ffffff')
      .backgroundColor('#14162b')
      .backgroundOpacity(0.88)
      .cornerRadius(8)
      .pointerDirection('DOWN')
      .pointerWidth(0)
      .pointerHeight(0)
      .layer('PROP')
      .position({
        x: anchor.x,
        y: anchor.y - CLOCK_TITLE_OFFSET_Y_CELLS * sceneDpi,
      })
      .zIndex(baseZ + 12)
      .disableAutoZIndex(true)
      .disableHit(true)
      .attachedTo(barId)
      .disableAttachmentBehavior(['SCALE', 'ROTATION'])
      .metadata({
        [CLOCK_META_KEY]: {
          clockId,
          kind: 'title',
        } satisfies ClockItemMeta,
      })
      .build();

    items.push(titleItem);
  }

  await OBR.scene.items.addItems(items);
  return clockId;
}

export async function stepClockOnScene(
  clockId: string,
  delta: 1 | -1,
): Promise<void> {
  if (!OBR.isAvailable || !(await OBR.scene.isReady())) return;

  const barId = `${CLOCK_BAR_PREFIX}${clockId}`;
  const fillId = `${CLOCK_FILL_PREFIX}${clockId}`;

  const items = await OBR.scene.items.getItems([barId, fillId]);
  const barItem = items.find((item) => item.id === barId);
  const fillItem = items.find((item) => item.id === fillId);
  if (!barItem) return;

  const meta = getClockItemMeta(barItem);
  if (!meta || meta.kind !== 'bar') return;

  const size = clampClockSize(meta.size ?? 4);
  const currentCount = Math.max(0, Math.min(size, Math.floor(meta.count ?? 0)));
  const nextCount = Math.max(0, Math.min(size, currentCount + delta));

  // If already at 0, still clean up any legacy hidden fill item if present.
  if (nextCount === currentCount) {
    if (nextCount === 0 && fillItem) {
      await OBR.scene.items.deleteItems([fillId]);
    }
    return;
  }

  const nextMeta: ClockItemMeta = {
    ...meta,
    size,
    count: nextCount,
  };

  if (nextCount === 0) {
    await Promise.all([
      OBR.scene.items.updateItems([barItem], (draft) => {
        for (const item of draft) {
          item.metadata[CLOCK_META_KEY] = nextMeta;
        }
      }),
      fillItem ? OBR.scene.items.deleteItems([fillId]) : Promise.resolve(),
    ]);
    return;
  }

  if (fillItem) {
    await OBR.scene.items.updateItems([barItem, fillItem], (draft) => {
      for (const item of draft) {
        if (item.id === barId) {
          item.metadata[CLOCK_META_KEY] = nextMeta;
        } else if (item.id === fillId) {
          item.visible = true;
          item.scale = { x: nextCount / size, y: 1 };
        }
      }
    });
    return;
  }

  const sceneDpi = await OBR.scene.grid.getDpi();
  const newFill = buildClockFillItem({
    clockId,
    barId,
    barPos: barItem.position,
    barZIndex: barItem.zIndex,
    size,
    count: nextCount,
    colorId: getClockColorOption(meta.colorId).id,
    sceneDpi,
  });

  await Promise.all([
    OBR.scene.items.updateItems([barItem], (draft) => {
      for (const item of draft) {
        item.metadata[CLOCK_META_KEY] = nextMeta;
      }
    }),
    OBR.scene.items.addItems([newFill]),
  ]);
}

export async function removeClocksFromScene(clockIds: string[]): Promise<void> {
  if (clockIds.length === 0 || !OBR.isAvailable || !(await OBR.scene.isReady())) {
    return;
  }

  const targetSet = new Set(clockIds);
  const existing = await OBR.scene.items.getItems((item) => {
    const meta = getClockItemMeta(item);
    return meta !== null && targetSet.has(meta.clockId);
  });

  if (existing.length > 0) {
    await OBR.scene.items.deleteItems(existing.map((item) => item.id));
  }
}
