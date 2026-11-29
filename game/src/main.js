// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, level select, play, paused and game-over screens.
//
// ?seed=N fixes the level layouts. ?shot=cover|bridge|boss|levels|title
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { FIELD, STEP } from './config.js';
import { createWorld, EVENT_BANG, EVENT_LOSE, EVENT_WIN } from './world.js';
import { createRandom } from './random.js';
import {
  ACTION_CONFIRM, ACTION_MENU, ACTION_NEXT, ACTION_PAUSE, ACTION_QUAKE, ACTION_RESET,
  createInput,
} from './input.js';
import {
  SCREEN_LEVELS, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer, toolAtPoint,
} from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';
import { TOOLS } from './tools.js';
import { LEVELS } from './levels.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world);
  const pointer = { x: 640, y: 20, down: false };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.activeTool, pointer, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let activeTool = 'beam';
  let dragStart = null;
  let prevDown = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startLevel(levelId) {
    world.setupLevel(levelId);
    screen = SCREEN_PLAY;
    announce(`Level ${world.state.level.id}: ${world.state.level.name}. ${world.state.level.goal}.`);
  }

  function handlePointer() {
    const pointer = input.state;
    const wasDown = prevDown;
    prevDown = pointer.down;

    // Clicks on the toolbar pick a tool.
    if (pointer.down && !wasDown && pointer.y < FIELD.toolbarH) {
      const index = toolAtPoint(pointer.x, pointer.y);
      if (index !== null && index < TOOLS.length) {
        activeTool = TOOLS[index].id;
        sound.click();
        return;
      }
    }
    if (screen === SCREEN_LEVELS) {
      if (pointer.down && !wasDown) handleLevelsClick(pointer.x, pointer.y);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (pointer.y < FIELD.toolbarH + 4) return;

    // Drag tools (beam, rope, spring) place on release; the rest on press.
    if (activeTool === 'beam' || activeTool === 'rope' || activeTool === 'spring') {
      if (pointer.down && !wasDown) {
        dragStart = { x: pointer.x, y: pointer.y };
      } else if (!pointer.down && wasDown && dragStart) {
        const placed = world.place(activeTool, pointer.x, pointer.y, dragStart.x, dragStart.y);
        if (placed) sound.place();
        dragStart = null;
      }
      return;
    }
    if (pointer.down && !wasDown) {
      if (activeTool === 'bomb') {
        const lit = world.lightBombAt(pointer.x, pointer.y);
        if (lit) {
          sound.click();
        } else {
          const placed = world.place('bomb', pointer.x, pointer.y);
          if (placed) sound.place();
        }
      } else if (activeTool === 'eraser') {
        const removed = world.place('eraser', pointer.x, pointer.y);
        if (removed) sound.click();
      } else {
        const placed = world.place(activeTool, pointer.x, pointer.y);
        if (placed) sound.place();
      }
    }
  }

  function handleLevelsClick(x, y) {
    const cols = 4;
    const cw = 280;
    const ch = 150;
    const gap = 20;
    const x0 = (FIELD.width - (cols * cw + (cols - 1) * gap)) / 2;
    LEVELS.forEach((level, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const lx = x0 + col * (cw + gap);
      const ly = 170 + row * (ch + gap);
      if (x >= lx && x <= lx + cw && y >= ly && y <= ly + ch) {
        startLevel(level.id);
        sound.click();
      }
    });
    // Upgrade shop row.
    const upgrades = ['steel', 'parts', 'bombs', 'rope'];
    upgrades.forEach((id, i) => {
      const ux = x0 + i * (cw + gap);
      const uy = 590;
      if (x >= ux && x <= ux + cw && y >= uy && y <= uy + 96) {
        if (world.buyUpgrade(id)) {
          sound.chime();
          announce(`Upgrade bought: ${id}.`);
        } else {
          sound.sad();
        }
      }
    });
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey) activeTool = toolKey;
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) {
        screen = SCREEN_LEVELS;
        announce('Choose a level.');
      } else if (screen === SCREEN_OVER) {
        startLevel(world.state.level.id);
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
      }
    }
    if (actions & ACTION_MENU) {
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER) {
        screen = screen === SCREEN_LEVELS ? SCREEN_PLAY : SCREEN_LEVELS;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_RESET && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
      world.reset();
      screen = SCREEN_PLAY;
      announce('Level restarted.');
    }
    if (actions & ACTION_NEXT && world.state.won) {
      if (!world.nextLevel()) screen = SCREEN_LEVELS;
      else announce(`Level ${world.state.level.id}: ${world.state.level.name}.`);
    }
    if (actions & ACTION_QUAKE) world.startQuake();
  }

  function step() {
    const events = world.step(STEP);
    if (events & EVENT_WIN) {
      sound.chime();
      announce(`Level complete — ${world.state.winStars} stars.`);
    } else if (events & EVENT_LOSE) {
      sound.sad();
      screen = SCREEN_OVER;
      announce('Level failed. Press R to try again.');
    } else if (events & EVENT_BANG) {
      sound.bang();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handlePointer();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    const drag = dragStart && input.state.down ? dragStart : null;
    renderer.draw(world.state, screen, activeTool, input.state, drag);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Crumbleworks. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
