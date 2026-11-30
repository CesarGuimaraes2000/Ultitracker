import OBR from '@owlbear-rodeo/sdk';
import {
  CLOCK_BTN_MINUS_PREFIX,
  CLOCK_BTN_PLUS_PREFIX,
  CLOCK_CONTEXT_REMOVE_ID,
  CLOCK_META_KEY,
  CLOCK_POPOVER_ID,
  CLOCK_TOOL_ID,
  CONTEXT_REMOVE_ID,
  ITEM_META_KEY,
  MAP_BTN_NEXT_ID,
  MAP_BTN_PREV_ID,
  MAP_BTN_REMOVE_ID,
  POPOVER_ID,
  TOOL_ID,
} from './constants/keys';
import {
  clearTrackerFromScene,
  removeActiveSlotOnScene,
  stepTrackerOnScene,
} from './obr/sceneTracker';
import {
  getClockItemMeta,
  removeClocksFromScene,
  stepClockOnScene,
} from './obr/sceneClocks';

const BUTTON_COOLDOWN_MS = 180;

let actionQueue: Promise<void> = Promise.resolve();

function enqueueAction(task: () => Promise<void>): void {
  actionQueue = actionQueue
    .then(task)
    .catch((err) => console.error('[UltiTracker] Action error:', err));
}

function clearSelectionWithFollowUps(): void {
  void OBR.player.deselect();
  setTimeout(() => void OBR.player.deselect(), 40);
  setTimeout(() => void OBR.player.deselect(), 120);
}

OBR.onReady(async () => {
  // 1. Right-hand toolbar button for Initiative Tracker.
  void OBR.tool.create({
    id: TOOL_ID,
    icons: [
      {
        icon: '/ultitracker-icon.svg',
        label: 'UltiTracker',
      },
    ],
    onClick(_context, elementId) {
      void OBR.popover.open({
        id: POPOVER_ID,
        url: '/',
        width: 264,
        height: 298,
        anchorElementId: elementId,
        anchorOrigin: {
          horizontal: 'LEFT',
          vertical: 'CENTER',
        },
        transformOrigin: {
          horizontal: 'RIGHT',
          vertical: 'CENTER',
        },
      });

      // Keep the user's currently active map tool (e.g. Move) selected.
      return false;
    },
  });

  // 2. Separate right-hand toolbar button for Progress Clocks.
  void OBR.tool.create({
    id: CLOCK_TOOL_ID,
    icons: [
      {
        icon: '/clock-icon.svg',
        label: 'Clocks',
      },
    ],
    onClick(_context, elementId) {
      void OBR.popover.open({
        id: CLOCK_POPOVER_ID,
        url: '/?view=clocks',
        width: 264,
        height: 312,
        anchorElementId: elementId,
        anchorOrigin: {
          horizontal: 'LEFT',
          vertical: 'CENTER',
        },
        transformOrigin: {
          horizontal: 'RIGHT',
          vertical: 'CENTER',
        },
      });

      return false;
    },
  });

  // 3. Right-click context menu on the initiative bar to remove it from the map.
  void OBR.contextMenu.create({
    id: CONTEXT_REMOVE_ID,
    icons: [
      {
        icon: '/ultitracker-icon.svg',
        label: 'Remove Initiative',
        filter: {
          every: [
            {
              key: ['metadata', ITEM_META_KEY, 'kind'],
              value: 'bar',
              operator: '==',
            },
          ],
        },
      },
    ],
    onClick() {
      enqueueAction(() => clearTrackerFromScene());
    },
  });

  // 4. Right-click context menu on any clock bar to remove only that clock.
  void OBR.contextMenu.create({
    id: CLOCK_CONTEXT_REMOVE_ID,
    icons: [
      {
        icon: '/clock-icon.svg',
        label: 'Remove Clock',
        filter: {
          every: [
            {
              key: ['metadata', CLOCK_META_KEY, 'kind'],
              value: 'bar',
              operator: '==',
            },
          ],
        },
      },
    ],
    onClick(context) {
      const clockIds = context.items
        .map((item) => getClockItemMeta(item)?.clockId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0);
      if (clockIds.length > 0) {
        enqueueAction(() => removeClocksFromScene(clockIds));
      }
    },
  });

  // 5. Direct on-map button click detection for Initiative and Clocks.
  const buttonLastTriggered = new Map<string, number>();

  OBR.player.onChange((player) => {
    const selection = player.selection ?? [];
    if (selection.length === 0) return;

    const initiativeButtons = [
      MAP_BTN_PREV_ID,
      MAP_BTN_REMOVE_ID,
      MAP_BTN_NEXT_ID,
    ].filter((id) => selection.includes(id));

    const clockButton = selection.find(
      (id) =>
        id.startsWith(CLOCK_BTN_MINUS_PREFIX) ||
        id.startsWith(CLOCK_BTN_PLUS_PREFIX),
    );

    const targetButton = initiativeButtons[0] ?? clockButton;
    if (!targetButton) return;

    // Immediately clear selection and catch pointerup re-selections so OBR
    // never keeps the floating item options menu visible over a button.
    clearSelectionWithFollowUps();

    const now = Date.now();
    const lastTriggered = buttonLastTriggered.get(targetButton) ?? 0;
    if (now - lastTriggered < BUTTON_COOLDOWN_MS) return;

    buttonLastTriggered.set(targetButton, now);

    enqueueAction(async () => {
      if (targetButton === MAP_BTN_PREV_ID) {
        await stepTrackerOnScene('prev');
      } else if (targetButton === MAP_BTN_REMOVE_ID) {
        await removeActiveSlotOnScene();
      } else if (targetButton === MAP_BTN_NEXT_ID) {
        await stepTrackerOnScene('next');
      } else if (targetButton.startsWith(CLOCK_BTN_MINUS_PREFIX)) {
        const clockId = targetButton.slice(CLOCK_BTN_MINUS_PREFIX.length);
        await stepClockOnScene(clockId, -1);
      } else if (targetButton.startsWith(CLOCK_BTN_PLUS_PREFIX)) {
        const clockId = targetButton.slice(CLOCK_BTN_PLUS_PREFIX.length);
        await stepClockOnScene(clockId, 1);
      }
      await OBR.player.deselect();
    });
  });
});
