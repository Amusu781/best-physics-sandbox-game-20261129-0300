// Keyboard and mouse input, translated into game coordinates. The canvas
// scales the fixed 1280x800 field to the window, so every pointer position
// is mapped back into field space before the game sees it.
import { FIELD } from './config.js';
import { toolByKey } from './tools.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESET = 4;
export const ACTION_NEXT = 8;
export const ACTION_QUAKE = 16;
export const ACTION_MENU = 32;

export function createInput(canvas) {
  const state = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    down: false,
    dragStart: null,
    actions: 0,
    keys: new Set(),
    toolKey: null,
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const pos = toField(event);
    state.x = pos.x;
    state.y = pos.y;
    state.down = true;
    state.dragStart = { x: pos.x, y: pos.y };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const pos = toField(event);
    state.x = pos.x;
    state.y = pos.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    const pos = toField(event);
    state.x = pos.x;
    state.y = pos.y;
    state.down = false;
    state.dragStart = null;
  });
  canvas.addEventListener('pointercancel', () => {
    state.down = false;
    state.dragStart = null;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    // Ignore key presses while the player is typing in a form field.
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    state.keys.add(key);
    const tool = toolByKey(key);
    if (tool) state.toolKey = tool.id;
    if (key === ' ' || key === 'enter') {
      state.actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (key === 'p' || key === 'escape') state.actions |= ACTION_PAUSE;
    if (key === 'r') state.actions |= ACTION_RESET;
    if (key === 'n') state.actions |= ACTION_NEXT;
    if (key === 'q') state.actions |= ACTION_QUAKE;
    if (key === 'm' || key === 'tab') {
      state.actions |= ACTION_MENU;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    state.keys.delete(event.key.toLowerCase());
  });

  function takeActions() {
    const actions = state.actions;
    state.actions = 0;
    return actions;
  }

  function takeToolKey() {
    const tool = state.toolKey;
    state.toolKey = null;
    return tool;
  }

  return { state, takeActions, takeToolKey };
}
