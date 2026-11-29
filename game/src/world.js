// The world: bodies, joints, particles, the active level, its goal, stars
// and upgrades. It owns placement (what each tool drops), the goal checks
// for all seven levels, bombs, fans, magnets, the quake boss, and the save
// of stars and upgrades between visits.
import { BOMB, FAN, FIELD, GRAVITY, MAGNET, MATERIAL, SAVE_KEY, STEP } from './config.js';
import { levelById, UPGRADES } from './levels.js';
import { makeBody, makeJoint, stepWorld } from './physics.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_WIN = 1;
export const EVENT_LOSE = 2;
export const EVENT_BANG = 4;

const CART_W = 110;
const CART_H = 46;

function loadSave() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SAVE_KEY) || '{}');
    return { stars: parsed.stars || {}, upgrades: parsed.upgrades || [] };
  } catch {
    return { stars: {}, upgrades: [] };
  }
}

function persistSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage off: progress lasts this visit only.
  }
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const save = loadSave();
  const state = {
    bodies: [],
    joints: [],
    particles: [],
    floats: [],
    level: levelById(1),
    levelIndex: 0,
    mode: 'title',
    partsUsed: 0,
    partsLeft: 0,
    bombsLeft: 0,
    bombsUsed: 0,
    lastBombAt: -10,
    time: 0,
    levelTime: 0,
    holdTimer: 0,
    quakeTimer: 0,
    quakeActive: false,
    debrisTimer: 0,
    won: false,
    lost: false,
    winStars: 0,
    message: '',
    messageTimer: 0,
    egg: null,
    cart: null,
    crown: null,
    lantern: null,
    flag: null,
    nest: null,
    fans: [],
    magnets: [],
    bombs: [],
    totalStars: 0,
    save,
    shake: 0,
  };
  recomputeTotalStars(state);

  function recomputeTotalStars(world) {
    world.totalStars = Object.values(world.save.stars).reduce((sum, v) => sum + v, 0);
  }

  function hasUpgrade(id) {
    return state.save.upgrades.includes(id);
  }

  function partsBudget(level) {
    return level.parts + (hasUpgrade('parts') ? 8 : 0);
  }

  function bombBudget(level) {
    return level.bombs + (hasUpgrade('bombs') ? 2 : 0);
  }

  function beamStrain() {
    return MATERIAL.wood.breakStrain * (hasUpgrade('steel') ? 2 : 1);
  }

  function ropeStrain() {
    return MATERIAL.rope.breakStrain * (hasUpgrade('rope') ? 1.6 : 1);
  }

  function addBody(body) {
    state.bodies.push(body);
    return body;
  }

  function addParticle(x, y, vx, vy, life, colour, size) {
    state.particles.push({ x, y, vx, vy, life, maxLife: life, colour, size });
  }

  function burst(x, y, count, colour, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      addParticle(x, y, Math.cos(angle) * v, Math.sin(angle) * v - speed * 0.3, random.range(0.4, 1.1), colour, random.range(2, 6));
    }
  }

  function floatText(x, y, text, colour) {
    state.floats.push({ x, y, text, colour, life: 1.4 });
  }

  function setMessage(text, seconds = 3) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function groundBlock(x, y, w, h) {
    return addBody(makeBody({
      shape: 'box', x, y, w, h, fixed: true, kind: 'ground',
      material: 'wood', rest: 0.1, fric: 0.9, mass: 0,
    }));
  }

  function steelBall(x, y, r = 22) {
    return addBody(makeBody({
      shape: 'circle', x, y, r, mass: 2.2, kind: 'ball',
      material: 'steel', rest: 0.55, fric: 0.3, hp: 160,
    }));
  }

  function woodBlock(x, y, w = 64, h = 64) {
    return addBody(makeBody({
      shape: 'box', x, y, w, h, mass: 2, kind: 'block',
      material: 'wood', rest: 0.15, fric: 0.9, hp: MATERIAL.wood.hp,
    }));
  }

  function woodBeam(x, y, w, angle = 0) {
    return addBody(makeBody({
      shape: 'box', x, y, w, h: 6, angle, mass: 20, kind: 'beam',
      material: 'wood', rest: 0.15, fric: 0.7, hp: MATERIAL.wood.hp,
    }));
  }

  /** A point in world space, expressed in a body's local frame. */
  function toLocal(body, x, y) {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = x - body.x;
    const dy = y - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  /** Whether a world point lies on a body: a beam's end welds only where it
   * actually lands on a part, not to a body floating a few pixels away — a
   * pin to a body the beam merely hovers over would drag that body along
   * as the beam fell, instead of the beam resting on it.
   */
  function pointNearBody(x, y, body) {
    if (body.shape === 'circle') return Math.hypot(body.x - x, body.y - y) <= body.r + 2;
    const local = toLocal(body, x, y);
    return Math.abs(local.x) <= body.w / 2 + 2 && Math.abs(local.y) <= body.h / 2 + 2;
  }

  function setupLevel(levelId) {
    state.level = levelById(levelId);
    state.levelIndex = state.level.id - 1;
    state.bodies = [];
    state.joints = [];
    state.particles = [];
    state.floats = [];
    state.partsUsed = 0;
    state.partsLeft = partsBudget(state.level);
    state.bombsLeft = bombBudget(state.level);
    state.bombsUsed = 0;
    state.time = 0;
    state.levelTime = 0;
    state.holdTimer = 0;
    state.quakeTimer = 0;
    state.quakeActive = false;
    state.debrisTimer = 0;
    state.won = false;
    state.lost = false;
    state.winStars = 0;
    state.egg = null;
    state.cart = null;
    state.crown = null;
    state.lantern = null;
    state.flag = null;
    state.nest = null;
    state.fans = [];
    state.magnets = [];
    state.bombs = [];
    state.shake = 0;
    state.lastBombAt = -10;
    state.mode = 'play';
    const L = state.level;

    // The yard floor, with a ditch for the bridge level. The ditch is
    // 200 wide so one 260 beam spans it with bearing on both banks; a
    // wider ditch would need a jointed span, and pin welds hinge.
    if (L.id === 1) {
      groundBlock(300, FIELD.groundY + 38, 600, 76);
      groundBlock(1040, FIELD.groundY + 38, 480, 76);
      groundBlock(700, FIELD.groundY + 190, 200, 40);
    } else {
      groundBlock(640, FIELD.groundY + 38, 1280, 76);
    }
    // Side fences.
    groundBlock(6, 400, 12, 800);
    groundBlock(1274, 400, 12, 800);

    if (L.id === 1) {
      // The cart: a box body on two wheel bodies, welded lightly.
      const cart = addBody(makeBody({
        shape: 'box', x: L.cart.x, y: L.cart.y, w: CART_W, h: CART_H, mass: 3,
        kind: 'cart', material: 'wood', rest: 0.1, fric: 0.4, hp: 120, group: 'cart',
      }));
      const w1 = addBody(makeBody({
        shape: 'circle', x: L.cart.x - 36, y: L.cart.y + 26, r: 22, mass: 1.2,
        kind: 'wheel', material: 'steel', rest: 0.2, fric: 0.15, hp: 100, group: 'cart',
      }));
      const w2 = addBody(makeBody({
        shape: 'circle', x: L.cart.x + 36, y: L.cart.y + 26, r: 22, mass: 1.2,
        kind: 'wheel', material: 'steel', rest: 0.2, fric: 0.15, hp: 100, group: 'cart',
      }));
      // Pin each wheel to the cart at the wheel's own centre: a pure pin, so
      // the wheel spins freely and is never pulled up into the cart body.
      state.joints.push(makeJoint(cart, w1, -36, 26, 0, 0, 'weld', { stiff: 1, breakStrain: Infinity }));
      state.joints.push(makeJoint(cart, w2, 36, 26, 0, 0, 'weld', { stiff: 1, breakStrain: Infinity }));
      state.cart = cart;
      state.flag = { x: L.flag.x, y: L.flag.y };
      setMessage('Bridge the ditch — the cart must reach the flag.');
    }
    if (L.id === 2) {
      setMessage('Stack up to the painted line and hold it still.');
    }
    if (L.id === 3) {
      // The fortress: two towers of blocks with a crown beam on top.
      const baseY = FIELD.groundY;
      for (const cx of [520, 760]) {
        for (let row = 0; row < 4; row += 1) {
          woodBlock(cx, baseY - 32 - row * 64);
        }
      }
      const crown = woodBeam(640, baseY - 4 * 64 - 8, 340);
      state.crown = crown;
      setMessage('Three bombs. Bring the crown below the red line.');
    }
    if (L.id === 4) {
      const egg = addBody(makeBody({
        shape: 'circle', x: L.eggDrop.x, y: L.eggDrop.y, r: 20, mass: 1,
        kind: 'egg', material: 'wood', rest: 0.25, fric: 0.6, hp: 40,
      }));
      state.egg = egg;
      state.nest = { x: L.nest.x, y: L.nest.y, w: L.nest.w };
      // The nest: two low curved walls that catch the egg.
      woodBlock(L.nest.x - 70, L.nest.y - 10, 18, 44);
      woodBlock(L.nest.x + 70, L.nest.y - 10, 18, 44);
      setMessage('The egg drops left of the nest — guide it in, land it soft.');
    }
    if (L.id === 5) {
      state.flag = { x: L.flag.x, y: L.flag.y };
      for (const fan of L.fans) {
        placeFan(fan.x, fan.y, 1, true);
      }
      setMessage('Build a roller, let the fans push it to the flag.');
    }
    if (L.id === 6) {
      const lantern = addBody(makeBody({
        shape: 'circle', x: L.lantern.x, y: L.lantern.y, r: 22, mass: 1.5,
        kind: 'lantern', material: 'steel', rest: 0.2, fric: 0.6, hp: 200,
      }));
      state.lantern = lantern;
      setMessage('Build a shelter over the lantern — then start the quake!');
    }
    if (L.id === 7) {
      // A few starter toys so the yard never looks empty.
      woodBlock(300, FIELD.groundY - 32);
      steelBall(980, FIELD.groundY - 22);
      woodBeam(500, FIELD.groundY - 60, 160, 0.2);
      setMessage('Free build — the whole yard is yours.');
    }
  }

  function placeFan(x, y, dir, free) {
    const fan = { x, y, dir, on: true };
    state.fans.push(fan);
    if (!free) {
      state.partsUsed += 1;
      state.partsLeft -= 1;
    }
    return fan;
  }

  function placeMagnet(x, y) {
    const magnet = { x, y, on: true };
    state.magnets.push(magnet);
    state.partsUsed += 2;
    state.partsLeft -= 2;
    return magnet;
  }

  /** Drop a part at (x, y); beams are dragged from (x0, y0) to (x, y). */
  function place(toolId, x, y, x0 = null, y0 = null) {
    if (state.won || state.lost || state.mode !== 'play') return null;
    if (toolId === 'eraser') return eraseAt(x, y);
    if (toolId === 'bomb') {
      if (state.bombsLeft <= 0) {
        setMessage('Out of bombs for this level.');
        return null;
      }
      const bomb = { x, y, lit: false, fuse: 0 };
      state.bombs.push(bomb);
      state.bombsLeft -= 1;
      state.bombsUsed += 1;
      return bomb;
    }
    if (toolId === 'fan') {
      if (state.partsLeft < 1) return null;
      return placeFan(x, y, 1, false);
    }
    if (toolId === 'magnet') {
      if (state.partsLeft < 2) return null;
      return placeMagnet(x, y);
    }
    if (toolId === 'beam') {
      if (state.partsLeft < 1 || x0 === null) return null;
      const len = Math.hypot(x - x0, y - y0);
      if (len < 30) return null;
      const capped = Math.min(len, 260);
      // The drawn line is the beam's BOTTOM edge, not its centreline: a
      // beam drawn along the ground rests on it instead of being buried
      // half its thickness in it (buried beams get shoved back out by the
      // collision, float above the ground, lose all friction, and slide
      // away). Lift the centreline half a thickness up the perpendicular
      // that points upward, and weld from the centreline ends.
      const dirx = (x - x0) / len;
      const diry = (y - y0) / len;
      let px = -diry;
      let py = dirx;
      if (py > 0) { px = -px; py = -py; }
      const half = 3;
      const ex0 = x0 + px * half;
      const ey0 = y0 + py * half;
      const ex1 = x0 + dirx * capped + px * half;
      const ey1 = y0 + diry * capped + py * half;
      const mx = (ex0 + ex1) / 2;
      const my = (ey0 + ey1) / 2;
      const angle = Math.atan2(ey1 - ey0, ex1 - ex0);
      const beam = woodBeam(mx, my, capped, angle);
      state.partsUsed += 1;
      state.partsLeft -= 1;
      // The beam's ends are its welds: anything a drawn end touches is
      // pinned to it. The weld anchors the beam at its CENTRELINE end,
      // not its bottom edge: a pin at the bottom edge puts the beam's mass
      // above its pivot, an inverted pendulum that flips the span over.
      // The other body anchors at the drawn point itself. The fixed
      // ground is NOT pinned: a beam rests on the ground by friction and
      // its own weight, and a ground pin is a soft spring that lets the
      // cart's weight sag the span into the ditch. Beam-to-beam welds can
      // snap.
      for (const end of [
        { drawn: { x: x0, y: y0 }, centre: { x: ex0, y: ey0 } },
        { drawn: { x: x0 + dirx * capped, y: y0 + diry * capped }, centre: { x: ex1, y: ey1 } },
      ]) {
        for (const other of state.bodies) {
          if (other === beam || other.dead || other.fixed) continue;
          if (pointNearBody(end.drawn.x, end.drawn.y, other)) {
            const aLocal = toLocal(beam, end.centre.x, end.centre.y);
            const bLocal = toLocal(other, end.drawn.x, end.drawn.y);
            state.joints.push(makeJoint(beam, other, aLocal.x, aLocal.y, bLocal.x, bLocal.y, 'weld', { stiff: 1, breakStrain: beamStrain() }));
          }
        }
      }
      // The other direction: a beam placed earlier may already have an end
      // resting on this new beam (two spans overlapping over the ditch).
      // Its end was never checked against this beam, so check it now, or
      // the spans join at one point only and hinge into the ditch.
      for (const other of state.bodies) {
        if (other === beam || other.dead || other.fixed || other.kind !== 'beam') continue;
        const c = Math.cos(other.angle);
        const s = Math.sin(other.angle);
        const hw = other.w / 2;
        for (const end of [
          { x: other.x - c * hw, y: other.y - s * hw },
          { x: other.x + c * hw, y: other.y + s * hw },
        ]) {
          if (pointNearBody(end.x, end.y, beam)) {
            const aLocal = toLocal(other, end.x, end.y);
            const bLocal = toLocal(beam, end.x, end.y);
            state.joints.push(makeJoint(other, beam, aLocal.x, aLocal.y, bLocal.x, bLocal.y, 'weld', { stiff: 1, breakStrain: beamStrain() }));
          }
        }
      }
      return beam;
    }
    if (toolId === 'block') {
      if (state.partsLeft < 1) return null;
      state.partsUsed += 1;
      state.partsLeft -= 1;
      return woodBlock(x, y);
    }
    if (toolId === 'ball') {
      if (state.partsLeft < 1) return null;
      state.partsUsed += 1;
      state.partsLeft -= 1;
      return steelBall(x, y);
    }
    if (toolId === 'wheel') {
      if (state.partsLeft < 2) return null;
      state.partsUsed += 2;
      state.partsLeft -= 2;
      return addBody(makeBody({
        shape: 'circle', x, y, r: 34, mass: 2, kind: 'wheel',
        material: 'steel', rest: 0.25, fric: 0.12, hp: 140,
      }));
    }
    if (toolId === 'rope' || toolId === 'spring') {
      if (state.partsLeft < (toolId === 'spring' ? 2 : 1) || x0 === null) return null;
      const a = bodyAt(x0, y0);
      const b = bodyAt(x, y);
      if (!a || !b || a === b) return null;
      const kind = toolId === 'rope' ? 'rope' : 'spring';
      const strain = toolId === 'rope' ? ropeStrain() : Infinity;
      const joint = makeJoint(a, b, 0, 0, 0, 0, kind, { stiff: 1, breakStrain: strain });
      state.joints.push(joint);
      state.partsUsed += toolId === 'spring' ? 2 : 1;
      state.partsLeft -= toolId === 'spring' ? 2 : 1;
      return joint;
    }
    return null;
  }

  function bodyAt(x, y) {
    for (let i = state.bodies.length - 1; i >= 0; i -= 1) {
      const b = state.bodies[i];
      if (b.dead || b.fixed) continue;
      if (b.shape === 'circle') {
        if (Math.hypot(b.x - x, b.y - y) <= b.r + 6) return b;
      } else {
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 + 6 && Math.abs(ly) <= b.h / 2 + 6) return b;
      }
    }
    return null;
  }

  function eraseAt(x, y) {
    const body = bodyAt(x, y);
    if (!body) return null;
    body.dead = true;
    state.joints = state.joints.filter((j) => j.a !== body && j.b !== body);
    const refund = body.kind === 'wheel' ? 2 : 1;
    state.partsUsed = Math.max(0, state.partsUsed - refund);
    state.partsLeft += refund;
    burst(body.x, body.y, 10, '#9aa3b5', 160);
    return body;
  }

  function lightBombAt(x, y) {
    for (const bomb of state.bombs) {
      if (!bomb.lit && Math.hypot(bomb.x - x, bomb.y - y) < 40) {
        bomb.lit = true;
        bomb.fuse = 1.2;
        return bomb;
      }
    }
    return null;
  }

  function detonate(bomb) {
    const power = BOMB.power * (hasUpgrade('bombs') ? 1.5 : 1);
    const radius = BOMB.radius * (hasUpgrade('bombs') ? 1.2 : 1);
    state.shake = 14;
    state.lastBombAt = state.levelTime;
    burst(bomb.x, bomb.y, 46, '#ffb347', 520);
    burst(bomb.x, bomb.y, 30, '#ff5d4d', 380);
    burst(bomb.x, bomb.y, 20, '#5a5f6e', 240);
    for (const body of state.bodies) {
      if (body.dead || body.fixed) continue;
      const dx = body.x - bomb.x;
      const dy = body.y - bomb.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;
      const falloff = 1 - dist / radius;
      const nx = dx / dist;
      const ny = dy / dist;
      body.vx += nx * power * falloff * body.invMass;
      body.vy += ny * power * falloff * body.invMass - 160 * falloff;
      body.av += (Math.random() - 0.5) * 6 * falloff;
      body.hp -= 70 * falloff;
      body.flash = 0.25;
      if (body.hp <= 0) {
        body.dead = true;
        burst(body.x, body.y, 14, '#c9a86a', 260);
      }
    }
    state.bombs = state.bombs.filter((b) => b !== bomb);
    return EVENT_BANG;
  }

  function applyFansAndMagnets(dt) {
    for (const fan of state.fans) {
      if (!fan.on) continue;
      for (const body of state.bodies) {
        if (body.dead || body.fixed) continue;
        const dx = body.x - fan.x;
        const dy = body.y - fan.y;
        const dist = Math.hypot(dx, dy);
        if (dist > FAN.radius) continue;
        // Fans blow rightward and slightly up, strongest near the fan.
        const strength = FAN.power * (1 - dist / FAN.radius) * dt;
        body.vx += fan.dir * strength * body.invMass;
        body.vy -= strength * 0.25 * body.invMass;
      }
    }
    for (const magnet of state.magnets) {
      if (!magnet.on) continue;
      for (const body of state.bodies) {
        if (body.dead || body.fixed || body.material !== 'steel') continue;
        const dx = magnet.x - body.x;
        const dy = magnet.y - body.y;
        const dist = Math.hypot(dx, dy);
        if (dist > MAGNET.radius || dist < 10) continue;
        const strength = MAGNET.power * (1 - dist / MAGNET.radius) * dt;
        body.vx += (dx / dist) * strength * body.invMass;
        body.vy += (dy / dist) * strength * body.invMass;
      }
    }
  }

  function starCount() {
    const L = state.level;
    let stars = 1;
    if (L.stars.parts > 0 && state.partsUsed <= L.stars.parts) stars += 1;
    if (L.stars.time > 0 && state.levelTime <= L.stars.time) stars += 1;
    return Math.min(stars, 3);
  }

  function awardWin() {
    state.won = true;
    state.winStars = starCount();
    const prev = state.save.stars[state.level.id] || 0;
    if (state.winStars > prev) {
      state.save.stars[state.level.id] = state.winStars;
      recomputeTotalStars(state);
      persistSave(state.save);
    }
    floatText(640, 300, `★ ${state.winStars} star${state.winStars === 1 ? '' : 's'}!`, '#ffd94d');
    setMessage(`Level complete — ${state.winStars} star${state.winStars === 1 ? '' : 's'}! Press N for the next level.`, 6);
  }

  function checkGoal() {
    const L = state.level;
    if (state.won || state.lost) return;
    if (L.id === 1 && state.cart) {
      if (state.cart.x > L.flag.x - 30 && Math.abs(state.cart.vx) < 220) awardWin();
      if (state.cart.y > FIELD.groundY + 120) {
        state.lost = true;
        setMessage('The cart fell in the ditch — press R to rebuild.', 5);
      }
    }
    if (L.id === 2) {
      let top = Infinity;
      let moving = false;
      for (const b of state.bodies) {
        if (b.fixed || b.dead || b.kind === 'ground') continue;
        const topY = b.shape === 'circle' ? b.y - b.r : b.y - b.h / 2;
        if (topY < top) top = topY;
        // A tower still settling creeps at ~27 px/s; the hold is about
        // standing, not being frozen, so 40 px/s counts as still.
        if (Math.abs(b.vx) > 40 || Math.abs(b.vy) > 40) moving = true;
      }
      if (top < L.lineY && !moving && state.partsUsed > 0) {
        state.holdTimer += STEP;
        if (state.holdTimer >= L.holdSeconds) awardWin();
      } else {
        state.holdTimer = 0;
      }
    }
    if (L.id === 3 && state.crown) {
      if (state.crown.y > L.crownLineY || state.crown.dead) awardWin();
      else if (state.bombsLeft === 0 && state.bombs.length === 0 && state.bombsUsed > 0 && state.levelTime - state.lastBombAt > 3) {
        // No bombs left and the crown still stands after the rubble settled:
        // give the player a retry.
        state.lost = true;
        setMessage('Out of bombs and the crown still stands — press R to retry.', 5);
      }
    }
    if (L.id === 4 && state.egg) {
      const egg = state.egg;
      if (egg.dead) {
        state.lost = true;
        setMessage('The egg broke! Press R to try again.', 5);
        return;
      }
      const speed = Math.hypot(egg.vx, egg.vy);
      if (egg.y > FIELD.groundY - 30 && Math.abs(egg.x - L.nest.x) < L.nest.w / 2) {
        if (speed < 350) awardWin();
        else {
          egg.dead = true;
          burst(egg.x, egg.y, 20, '#fff3c4', 200);
          state.lost = true;
          setMessage('Too hard a landing — the egg broke! Press R.', 5);
        }
      } else if (egg.y > FIELD.groundY - 10 && Math.abs(egg.x - L.nest.x) >= L.nest.w / 2) {
        egg.dead = true;
        burst(egg.x, egg.y, 20, '#fff3c4', 200);
        state.lost = true;
        setMessage('The egg missed the nest — press R to try again.', 5);
      }
    }
    if (L.id === 5) {
      for (const b of state.bodies) {
        if (b.dead || b.fixed) continue;
        if (b.kind === 'wheel' || b.kind === 'ball' || b.kind === 'block' || b.kind === 'beam') {
          if (b.x > L.flag.x - 40 && b.y > FIELD.groundY - 120) awardWin();
        }
      }
    }
    if (L.id === 6 && state.lantern) {
      if (state.quakeActive) {
        state.quakeTimer += STEP;
        // Shake the ground: jolt every loose body sideways (not the lantern
        // itself — the danger to it is falling debris, not the shake).
        for (const b of state.bodies) {
          if (b.dead || b.fixed || b === state.lantern) continue;
          b.vx += Math.sin(state.time * 22 + b.x * 0.02) * 2 * STEP * 60;
        }
        // Debris rains near the lantern: a shelter roof intercepts it.
        state.debrisTimer -= STEP;
        if (state.debrisTimer <= 0) {
          state.debrisTimer = 1.2;
          const dx = state.lantern.x + random.range(-220, 220);
          const debris = woodBlock(dx, 60, 44, 44);
          debris.kind = 'debris';
        }
        // Fast debris that reaches the lantern smashes it.
        for (const b of state.bodies) {
          if (b.dead || b.kind !== 'debris') continue;
          const d = Math.hypot(b.x - state.lantern.x, b.y - state.lantern.y);
          const speed = Math.hypot(b.vx, b.vy);
          if (d < 64 && speed > 150) {
            b.dead = true;
            burst(b.x, b.y, 16, '#c9a86a', 260);
            state.lantern.hp -= 50;
            state.lantern.flash = 0.3;
            state.shake = 8;
            if (state.lantern.hp <= 0) state.lantern.dead = true;
          }
        }
        if (state.quakeTimer >= L.quakeSeconds) {
          state.quakeActive = false;
          if (!state.lantern.dead && state.lantern.y < FIELD.groundY + 60) awardWin();
          else {
            state.lost = true;
            setMessage('The lantern was lost in the quake — press R.', 5);
          }
        }
      }
      if (state.lantern.dead || state.lantern.y > FIELD.groundY + 80) {
        state.lost = true;
        setMessage('The lantern was lost — press R to rebuild.', 5);
      }
    }
  }

  function step(dt) {
    if (state.mode !== 'play') return EVENT_NONE;
    state.time += dt;
    state.levelTime += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.messageTimer > 0) state.messageTimer -= dt;
    // The cart drives itself right at a slow cruise, so a finished bridge
    // carries it to the flag and an unfinished one drops it in the ditch.
    if (state.level.id === 1 && state.cart && !state.cart.dead && !state.won && !state.lost) {
      state.cart.vx += (90 - state.cart.vx) * dt * 14;
    }
    // The egg falls on a little parachute of air: its top speed is gentle
    // enough that a soft bed or a slow roll can save it.
    if (state.egg && !state.egg.dead) {
      // The egg is light and feathery: strong air drag caps its fall near
      // 250, under the speed that breaks it, so a guided landing survives
      // and only a hard slam (or missing the nest) loses the level.
      state.egg.vy *= 0.90;
      state.egg.vx *= 0.97;
    }
    applyFansAndMagnets(dt);
    // Bomb fuses tick down.
    let events = EVENT_NONE;
    for (const bomb of [...state.bombs]) {
      if (bomb.lit) {
        bomb.fuse -= dt;
        if (bomb.fuse <= 0) events |= detonate(bomb);
      }
    }
    stepWorld(state, dt);
    // Break bodies whose hp ran out from impacts.
    for (const body of state.bodies) {
      if (!body.dead && body.hp <= 0) {
        body.dead = true;
        burst(body.x, body.y, 12, '#c9a86a', 220);
      }
    }
    state.bodies = state.bodies.filter((b) => !b.dead);
    // Particles and floating text age.
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += GRAVITY * 0.4 * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floats) {
      f.y -= 30 * dt;
      f.life -= dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    checkGoal();
    if (state.won) events |= EVENT_WIN;
    if (state.lost) events |= EVENT_LOSE;
    return events;
  }

  function startQuake() {
    if (state.level.id !== 6 || state.quakeActive || state.won || state.lost) return;
    state.quakeActive = true;
    state.quakeTimer = 0;
    state.shake = 10;
    setMessage('QUAKE! Hold on for ten seconds!', 4);
  }

  function buyUpgrade(id) {
    const upgrade = UPGRADES.find((u) => u.id === id);
    if (!upgrade || hasUpgrade(id)) return false;
    if (state.totalStars < upgrade.cost) return false;
    state.save.upgrades.push(id);
    recomputeTotalStars(state);
    persistSave(state.save);
    return true;
  }

  function nextLevel() {
    const next = state.level.id + 1;
    if (next > 7) return false;
    setupLevel(next);
    return true;
  }

  function reset() {
    setupLevel(state.level.id);
  }

  setupLevel(1);
  return {
    state,
    setupLevel,
    place,
    lightBombAt,
    eraseAt,
    bodyAt,
    step,
    startQuake,
    buyUpgrade,
    nextLevel,
    reset,
    hasUpgrade,
    burst,
    floatText,
    setMessage,
    recomputeTotalStars,
  };
}
