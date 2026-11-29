// The screenshot scenes behind ?shot=cover|bridge|boss|levels. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by scripted building through the world's own place() calls,
// so the frame is what a real game looks like and the same seed always
// gives the same frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_LEVELS, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Lay a beam between two points through the world's own placement. */
function beam(world, x0, y0, x1, y1) {
  world.place('beam', x1, y1, x0, y0);
}

function stepWorld(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/** Cover: a tall tower mid-collapse after a bomb goes off beside it. */
function stageCover(world) {
  world.setupLevel(2);
  // A tall, slightly leaning tower of blocks and beams.
  for (let row = 0; row < 5; row += 1) {
    world.place('block', 600 + (row % 2) * 4, FIELD.groundY - 32 - row * 64);
    world.place('block', 664 + (row % 2) * -4, FIELD.groundY - 32 - row * 64);
  }
  beam(world, 590, 400, 690, 380);
  world.place('ball', 640, 340);
  world.place('wheel', 520, FIELD.groundY - 34);
  world.place('ball', 760, FIELD.groundY - 22);
  // A short spring bracing the top beam to the block just below it.
  world.place('spring', 690, 380, 664, 436);
  stepWorld(world, 0.4);
  // Shove the tower sideways and burst sawdust at its foot: the collapse
  // is mid-flight when the screenshot is taken.
  for (const body of world.state.bodies) {
    if (!body.fixed && body.y < 560) {
      body.vx += 90;
      body.av += 0.8;
    }
  }
  world.burst(600, 700, 30, '#ffb347', 420);
  world.burst(600, 700, 18, '#c9a86a', 300);
  // Catch it a third of a second in: the tower is leaning and shedding
  // blocks, not yet a flat pile.
  stepWorld(world, 0.35);
  return { screen: SCREEN_PLAY, activeTool: 'bomb' };
}

/** A bridge carrying the cart across the ditch, mid-crossing. */
function stageBridge(world) {
  world.setupLevel(1);
  // The winning span: one flat beam laid across the ditch at ground level,
  // its ends resting on the banks. The cart drives on from the left.
  beam(world, 570, 724, 830, 724);
  stepWorld(world, 0.5);
  // The cart's motor drives it on; catch it mid-crossing, on the beam over
  // the ditch (it reaches the flag at about 5.3s).
  stepWorld(world, 3.5);
  return { screen: SCREEN_PLAY, activeTool: 'beam' };
}

/** The wrecking boss: fortress half-demolished, bomb blast in flight. */
function stageBoss(world) {
  world.setupLevel(3);
  const bomb = world.place('bomb', 640, FIELD.groundY - 90);
  if (bomb) {
    bomb.lit = true;
    bomb.fuse = 0.05;
  }
  world.place('ball', 480, 300);
  world.place('ball', 800, 260);
  stepWorld(world, 0.9);
  return { screen: SCREEN_PLAY, activeTool: 'bomb' };
}

/** The level-select and upgrade screen. */
function stageLevels(world) {
  world.state.save.stars = { 1: 3, 2: 2, 3: 1 };
  world.state.save.upgrades = ['steel'];
  world.recomputeTotalStars(world.state);
  return { screen: SCREEN_LEVELS, activeTool: 'beam' };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the active tool to show in the toolbar.
 */
export function stageShot(name, world) {
  if (name === 'bridge') return stageBridge(world);
  if (name === 'boss') return stageBoss(world);
  if (name === 'levels') return stageLevels(world);
  if (name === 'title') {
    return { screen: SCREEN_TITLE, activeTool: 'beam' };
  }
  return stageCover(world);
}
