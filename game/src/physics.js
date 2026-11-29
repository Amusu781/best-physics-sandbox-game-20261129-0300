// Crumbleworks' own small 2D physics engine, written from scratch: gravity,
// circles and rectangles, collision with impulse and friction, distance
// joints (rope, spring, welded beams) that can snap under strain, and
// breakable parts. No external library.
//
// A body is { shape: 'circle' | 'box', x, y, vx, vy, angle, av, w, h, r,
// mass, invMass, fixed, rest, fric, kind, material, hp, dead, id }.
// A joint is { a, b, ax, ay, bx, by, rest, kind: 'weld' | 'rope' | 'spring',
// stiff, breakStrain, broken }. Anchor offsets are in each body's local frame.
import { GRAVITY, SOLVER_ITERATIONS, STEP } from './config.js';

let nextBodyId = 1;

export function makeBody(spec) {
  const body = {
    id: nextBodyId++,
    shape: spec.shape,
    x: spec.x,
    y: spec.y,
    vx: spec.vx || 0,
    vy: spec.vy || 0,
    angle: spec.angle || 0,
    av: spec.av || 0,
    w: spec.w || 0,
    h: spec.h || 0,
    r: spec.r || 0,
    mass: spec.mass ?? 1,
    fixed: !!spec.fixed,
    rest: spec.rest ?? 0.2,
    fric: spec.fric ?? 0.5,
    kind: spec.kind || 'part',
    material: spec.material || 'wood',
    group: spec.group || null,
    hp: spec.hp ?? 100,
    dead: false,
    asleep: false,
    flash: 0,
  };
  body.invMass = body.fixed || body.mass <= 0 ? 0 : 1 / body.mass;
  // Rotational inertia: circle 0.5*m*r^2, box m*(w^2+h^2)/12.
  const inertia = body.shape === 'circle'
    ? 0.5 * body.mass * body.r * body.r
    : body.mass * (body.w * body.w + body.h * body.h) / 12;
  body.invInertia = body.fixed || inertia <= 0 ? 0 : 1 / inertia;
  return body;
}

export function makeJoint(a, b, ax, ay, bx, by, kind, opts = {}) {
  // Anchor offsets are in each body's local frame: rotate them into world
  // space before measuring the rest length, so a pin joint (both anchors at
  // one world point) really has rest zero whatever the bodies' angles.
  const pa = worldPoint(a, ax, ay);
  const pb = worldPoint(b, bx, by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  return {
    a, b, ax, ay, bx, by,
    rest: Math.hypot(dx, dy),
    kind,
    stiff: opts.stiff ?? 1,
    breakStrain: opts.breakStrain ?? Infinity,
    broken: false,
    strain: 0,
  };
}

/** Rotate a local offset by a body's angle into world space. */
function worldPoint(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += body.invInertia * (rx * iy - ry * ix);
}

function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

function resolvePair(a, b, nx, ny, depth, px, py) {
  if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(depth)) return;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Positional correction: push apart along the normal, split by inverse mass.
  // Gentle (a fifth of the overlap per pass) so a stack converges instead of
  // jittering: an aggressive correction overshoots, bounces the boxes apart,
  // and the stack feeds on its own energy until it explodes.
  const percent = 0.2;
  const slop = 0.5;
  const push = Math.max(depth - slop, 0) * percent / totalInv;
  a.x -= nx * push * a.invMass;
  a.y -= ny * push * a.invMass;
  b.x += nx * push * b.invMass;
  b.y += ny * push * b.invMass;

  const va = pointVelocity(a, px, py);
  const vb = pointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return;
  // Restitution only on a real impact: resting contacts get no bounce, or
  // the small kicks accumulate and a stack jitters itself apart.
  const rest = vn < -60 ? Math.min(a.rest, b.rest) : 0;
  const targetVn = -vn * rest;
  const rxA = px - a.x;
  const ryA = py - a.y;
  const rxB = px - b.x;
  const ryB = py - b.y;
  const crossA = rxA * ny - ryA * nx;
  const crossB = rxB * ny - ryB * nx;
  const denom = totalInv + crossA * crossA * a.invInertia + crossB * crossB * b.invInertia;
  const jn = (targetVn - vn) / denom;
  const ix = jn * nx;
  const iy = jn * ny;
  applyImpulse(a, -ix, -iy, px, py);
  applyImpulse(b, ix, iy, px, py);

  // Friction along the tangent.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.fric * b.fric);
  // The friction limit is the normal force, not just this pass's normal
  // impulse: after the first solver pass the resting velocity is already
  // cancelled, so jn is ~0 and friction would vanish for the other five
  // passes while a push (a cart driving into a beam) keeps applying. Floor
  // the normal at the weight impulse of the lighter body, so resting
  // contacts keep their grip all step.
  const lighter = Math.min(a.fixed ? Infinity : a.mass, b.fixed ? Infinity : b.mass);
  const weightImpulse = (Number.isFinite(lighter) ? lighter : 0) * GRAVITY * STEP;
  const normalForFriction = Math.max(Math.abs(jn), weightImpulse);
  let jt = -vt / denom;
  jt = Math.max(-normalForFriction * mu, Math.min(normalForFriction * mu, jt));
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const depth = a.r + b.r - dist;
  // A half-pixel contact slop: bodies exactly touching (depth 0) still
  // collide, so resting friction holds instead of only firing on the
  // steps where gravity has sunk them a fraction in.
  if (depth < -0.5) return;
  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  const px = a.x + nx * (a.r - Math.max(depth, 0) / 2);
  const py = a.y + ny * (a.r - Math.max(depth, 0) / 2);
  resolvePair(a, b, nx, ny, Math.max(depth, 0), px, py);
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  // Inside the box means the closest point IS the centre, so the outside
  // branch below would divide by zero: push out along the smallest exit.
  if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
    const exits = [
      { d: hw - Math.abs(lx), x: Math.sign(lx || 1), y: 0 },
      { d: hh - Math.abs(ly), x: 0, y: Math.sign(ly || 1) },
    ];
    const exit = exits[0].d < exits[1].d ? exits[0] : exits[1];
    const cc = Math.cos(box.angle);
    const ss = Math.sin(box.angle);
    const wx = exit.x * cc - exit.y * ss;
    const wy = exit.x * ss + exit.y * cc;
    // Normal runs from the box toward the circle, so resolve with box first.
    resolvePair(box, circle, wx, wy, circle.r + exit.d, circle.x, circle.y);
    return;
  }
  const nx0 = lx - cx;
  const ny0 = ly - cy;
  const len = Math.hypot(nx0, ny0);
  const depth = circle.r - len;
  // Half-pixel contact slop, as in collideCircleCircle.
  if (depth < -0.5) return;
  if (len < 0.001) return;
  const nx = nx0 / len;
  const ny = ny0 / len;
  const cc = Math.cos(box.angle);
  const ss = Math.sin(box.angle);
  const wx = nx * cc - ny * ss;
  const wy = nx * ss + ny * cc;
  const px = box.x + (cx * cc - cy * ss);
  const py = box.y + (cx * ss + cy * cc);
  // Normal runs from the box toward the circle, so resolve with box first.
  resolvePair(box, circle, wx, wy, Math.max(depth, 0), px, py);
}

function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    { x: body.x + (-hw * c - -hh * s), y: body.y + (-hw * s + -hh * c) },
    { x: body.x + (hw * c - -hh * s), y: body.y + (hw * s + -hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

function project(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(angle), y: Math.sin(angle) });
  }
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  let bestDepth = Infinity;
  let secondDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = project(ca, axis.x, axis.y);
    const pb = project(cb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    // Half-pixel contact slop, as in the circle collisions.
    if (overlap <= -0.5) return;
    if (overlap < bestDepth) {
      secondDepth = bestDepth;
      bestDepth = overlap;
      bestAxis = axis;
    } else if (overlap < secondDepth) {
      secondDepth = overlap;
    }
  }
  // A corner-to-corner touch (both overlaps ~0) is not a contact: the
  // friction there would spin both boxes, and a stack of blocks touches
  // at its corners everywhere. Only a face contact (one overlap clearly
  // larger) collides.
  if (bestDepth <= 0 && secondDepth <= 0.5) return;
  // Face the normal from a toward b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: the average of the corners that actually lie inside the
  // other box (the real contact patch). Averaging ALL corners pulls the
  // point toward a big body's centre — a block on the wide ground would get
  // its impulse 20px off-centre and spin for no reason, and a stack feeds
  // on that spin until it explodes. If no corner is inside (edge-to-edge),
  // fall back to the midpoint between the centres.
  let px = 0;
  let py = 0;
  let count = 0;
  const inside = (p, body) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = p.x - body.x;
    const dy = p.y - body.y;
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    return Math.abs(lx) <= body.w / 2 + 0.5 && Math.abs(ly) <= body.h / 2 + 0.5;
  };
  for (const p of ca) if (inside(p, b)) { px += p.x; py += p.y; count += 1; }
  for (const p of cb) if (inside(p, a)) { px += p.x; py += p.y; count += 1; }
  if (count === 0) { px = (a.x + b.x) / 2; py = (a.y + b.y) / 2; count = 1; }
  resolvePair(a, b, nx, ny, Math.max(bestDepth, 0), px / count, py / count);
}

function collidePair(a, b) {
  if (a.dead || b.dead) return;
  if (a.invMass === 0 && b.invMass === 0) return;
  // Bodies sharing a group (a cart and its own wheels) never collide.
  if (a.group && a.group === b.group) return;
  if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b);
  else if (a.shape === 'circle') collideCircleBox(a, b);
  else if (b.shape === 'circle') collideCircleBox(b, a);
  else collideBoxBox(a, b);
}

function solveJoint(joint, dt) {
  if (joint.broken) return;
  const pa = worldPoint(joint.a, joint.ax, joint.ay);
  const pb = worldPoint(joint.b, joint.bx, joint.by);
  let dx = pb.x - pa.x;
  let dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) return;
  const error = dist - joint.rest;
  joint.strain = Math.abs(error) / Math.max(joint.rest, 1);
  if (joint.kind === 'rope' && error <= 0) return; // Rope only pulls, never pushes.
  if (joint.kind === 'spring') {
    // A spring pulls gently toward its rest length instead of snapping rigid.
    const k = 0.02 * joint.stiff;
    const fx = (dx / dist) * error * k;
    const fy = (dy / dist) * error * k;
    joint.a.vx += fx * joint.a.invMass * dt * 60;
    joint.a.vy += fy * joint.a.invMass * dt * 60;
    joint.b.vx -= fx * joint.b.invMass * dt * 60;
    joint.b.vy -= fy * joint.b.invMass * dt * 60;
    return;
  }
  // Weld / rigid: positional correction split by inverse mass. The correction
  // is deliberately relaxed (a third of the error per pass): several joints
  // pulling on one body would ping-pong and amplify with a full correction.
  const totalInv = joint.a.invMass + joint.b.invMass;
  if (totalInv === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const correction = error * 0.3 * joint.stiff;
  joint.a.x += nx * correction * (joint.a.invMass / totalInv) * 2;
  joint.a.y += ny * correction * (joint.a.invMass / totalInv) * 2;
  joint.b.x -= nx * correction * (joint.b.invMass / totalInv) * 2;
  joint.b.y -= ny * correction * (joint.b.invMass / totalInv) * 2;
  // Only a joint with a real rest length can snap: a pin joint (rest near
  // zero, such as a wheel on its cart or a beam pinned to the ground) holds
  // whatever the strain, since its strain is measured against nothing.
  if (joint.rest > 1 && joint.strain > joint.breakStrain) joint.broken = true;

  // A weld is rigid: its anchor points must MOVE together, not just sit
  // together. Cancel their relative velocity, or gravity's growing velocity
  // wins over the positional correction above and the joint drags its bodies
  // down instead of holding them. A pin (rest near zero) constrains the
  // whole velocity vector; a span weld only the component along the joint.
  if (joint.kind === 'weld') {
    const pa = worldPoint(joint.a, joint.ax, joint.ay);
    const pb = worldPoint(joint.b, joint.bx, joint.by);
    const va = pointVelocity(joint.a, pa.x, pa.y);
    const vb = pointVelocity(joint.b, pb.x, pb.y);
    const rvx = vb.x - va.x;
    const rvy = vb.y - va.y;
    const invSum = joint.a.invMass + joint.b.invMass;
    if (invSum > 0) {
      const relax = 0.5;
      if (joint.rest < 1) {
        const jx = (-rvx / invSum) * relax;
        const jy = (-rvy / invSum) * relax;
        applyImpulse(joint.a, -jx, -jy, pa.x, pa.y);
        applyImpulse(joint.b, jx, jy, pb.x, pb.y);
      } else {
        const rvn = rvx * nx + rvy * ny;
        const jimp = (-rvn / invSum) * relax;
        applyImpulse(joint.a, -jimp * nx, -jimp * ny, pa.x, pa.y);
        applyImpulse(joint.b, jimp * nx, jimp * ny, pb.x, pb.y);
      }
    }
  }
}

/** One fixed step of the world: gravity, integrate, collide, solve joints. */
export function stepWorld(world, dt) {
  const bodies = world.bodies;
  for (const body of bodies) {
    if (body.dead || body.fixed) continue;
    body.vy += GRAVITY * dt;
    // Gentle air drag so wild spins settle instead of spinning forever.
    body.vx *= 0.999;
    body.vy *= 0.9995;
    body.av *= 0.995;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.av * dt;
    if (body.flash > 0) body.flash -= dt;
  }
  // The ground constraint is solved inside the iteration loop, beside the
  // pair collisions: a stack's bottom box is pushed back up every pass, so
  // the load of the boxes above it resolves upward instead of sinking the
  // whole stack a little further into the floor each step.
  // Bodies welded together never collide: joined parts would otherwise push
  // each other apart at the joint and tear their own welds out.
  const welded = new Set();
  for (const joint of world.joints) {
    if (joint.kind !== 'weld' || joint.broken) continue;
    welded.add(`${joint.a.id}:${joint.b.id}`);
    welded.add(`${joint.b.id}:${joint.a.id}`);
  }
  for (let iter = 0; iter < SOLVER_ITERATIONS; iter += 1) {
    for (const body of bodies) {
      if (body.dead || body.fixed) continue;
      keepInYard(body);
    }
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        if (welded.has(`${bodies[i].id}:${bodies[j].id}`)) continue;
        collidePair(bodies[i], bodies[j]);
      }
    }
    for (const joint of world.joints) solveJoint(joint, dt);
  }
  // Sweep up anything that fell out of the yard (into the ditch, off a
  // ledge): it is gone, and keeping it simulated would waste time.
  for (const body of bodies) {
    if (!body.fixed && body.y > 900) body.dead = true;
  }
  // A safety net, applied after the solver has had its say: no body may
  // spin or fly faster than the solver can keep up with. A stack that
  // starts to jitter feeds on its own energy and explodes; clamping the
  // speeds keeps a topple a topple instead of a fireworks show.
  for (const body of bodies) {
    if (body.dead || body.fixed) continue;
    body.vx = Math.max(-1500, Math.min(1500, body.vx));
    body.vy = Math.max(-1500, Math.min(1500, body.vy));
    body.av = Math.max(-25, Math.min(25, body.av));
  }
  world.joints = world.joints.filter((joint) => !joint.broken);
  world.bodies = world.bodies.filter((body) => !body.dead);
}

function keepInYard(body) {
  // The floor is the ground bodies (which can have a ditch in them), not an
  // invisible plane: an invisible floor would catch anything that falls into
  // the ditch and make the ditch meaningless. This only keeps parts inside
  // the yard sideways, and anything that falls out below is swept up by the
  // kill plane in stepWorld.
  const margin = body.shape === 'circle' ? body.r : Math.max(body.w, body.h) / 2;
  if (body.x < margin) {
    body.x = margin;
    if (body.vx < 0) body.vx = -body.vx * body.rest;
  }
  if (body.x > 1280 - margin) {
    body.x = 1280 - margin;
    if (body.vx > 0) body.vx = -body.vx * body.rest;
  }
}
