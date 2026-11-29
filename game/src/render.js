// The renderer: paints the workshop yard, every body with a material
// texture, the build toolbar, the HUD and the title, level-select, pause and
// result screens. The field is a fixed 1280x800; the canvas is scaled to
// fit the window and letterboxed.
import { FIELD, MATERIAL, PALETTE, FONT } from './config.js';
import { LEVELS } from './levels.js';
import { TOOLS } from './tools.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_LEVELS = 'levels';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TOOLBAR_BUTTONS = 10;

export function toolbarRect() {
  return { x: 0, y: 0, w: FIELD.width, h: FIELD.toolbarH };
}

export function toolButtonRect(index) {
  const bw = 100;
  const gap = 6;
  const x0 = 160 + index * (bw + gap);
  return { x: x0, y: 8, w: bw, h: FIELD.toolbarH - 16 };
}

export function toolAtPoint(x, y) {
  if (y < 0 || y > FIELD.toolbarH) return null;
  for (let i = 0; i < TOOLBAR_BUTTONS; i += 1) {
    const r = toolButtonRect(i);
    if (x >= r.x && x <= r.x + r.w) return i;
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, colour, align = 'left', weight = '600') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Distant workshop silhouettes: roofline, chimney, crane.
    ctx.fillStyle = '#1a1e2b';
    ctx.fillRect(0, 560, 220, 164);
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(110, 500);
    ctx.lineTo(220, 560);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(1050, 470, 230, 254);
    ctx.beginPath();
    ctx.moveTo(1050, 470);
    ctx.lineTo(1165, 410);
    ctx.lineTo(1280, 470);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(1200, 360, 26, 120);
    // String lights across the yard.
    ctx.strokeStyle = '#2c3348';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.quadraticCurveTo(640, 190, 1280, 120);
    ctx.stroke();
    for (let i = 0; i < 16; i += 1) {
      const t = i / 15;
      const x = t * 1280;
      const y = 120 + Math.sin(t * Math.PI) * 55;
      ctx.fillStyle = i % 3 === 0 ? '#ffb347' : i % 3 === 1 ? '#6fd3ff' : '#ffd94d';
      ctx.beginPath();
      ctx.arc(x, y + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGround(world) {
    const L = world.level;
    ctx.fillStyle = PALETTE.ground;
    if (L.id === 1) {
      ctx.fillRect(0, FIELD.groundY, 560, FIELD.height - FIELD.groundY);
      ctx.fillRect(800, FIELD.groundY, 480, FIELD.height - FIELD.groundY);
      ctx.fillRect(560, FIELD.groundY + 170, 240, 40);
    } else {
      ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    }
    ctx.fillStyle = PALETTE.groundTop;
    if (L.id === 1) {
      ctx.fillRect(0, FIELD.groundY, 560, 10);
      ctx.fillRect(800, FIELD.groundY, 480, 10);
    } else {
      ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    }
    // Hazard stripes along the ditch edges.
    if (L.id === 1) {
      for (const x0 of [540, 780]) {
        for (let i = 0; i < 4; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? '#ffd94d' : '#171a21';
          ctx.fillRect(x0 + i * 5, FIELD.groundY, 5, 10);
        }
      }
    }
    // Scattered sawdust and bolts on the floor.
    ctx.fillStyle = 'rgba(255, 220, 150, 0.12)';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173) % 1280;
      const y = FIELD.groundY + 18 + ((i * 47) % 50);
      ctx.fillRect(x, y, 5, 2);
    }
  }

  function drawLevelScenery(world) {
    const L = world.level;
    if (L.id === 1 && world.flag) {
      drawFlag(world.flag.x, world.flag.y, 'FLAG');
    }
    if (L.id === 2) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(120, L.lineY);
      ctx.lineTo(1160, L.lineY);
      ctx.stroke();
      ctx.setLineDash([]);
      text('BUILD ABOVE THIS LINE', 640, L.lineY - 18, 16, '#ffd94d', 'center');
      if (world.holdTimer > 0) {
        text(`HOLDING… ${world.holdTimer.toFixed(1)}s / ${L.holdSeconds}s`, 640, L.lineY + 24, 16, '#7ddc7a', 'center');
      }
    }
    if (L.id === 3) {
      ctx.strokeStyle = '#ff5d4d';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(120, L.crownLineY);
      ctx.lineTo(1160, L.crownLineY);
      ctx.stroke();
      ctx.setLineDash([]);
      text('BRING THE CROWN BELOW THIS LINE', 130, L.crownLineY - 18, 16, '#ff5d4d', 'left');
    }
    if (L.id === 4 && world.nest) {
      text('NEST', world.nest.x, world.nest.y + 34, 14, '#ffd94d', 'center');
    }
    if (L.id === 5 && world.flag) {
      drawFlag(world.flag.x, world.flag.y, 'FLAG');
    }
    if (L.id === 6 && world.quakeActive) {
      text(`QUAKE! ${Math.max(0, world.level.quakeSeconds - world.quakeTimer).toFixed(1)}s`, 640, 130, 26, '#ff5d4d', 'center', '800');
    }
  }

  function drawFlag(x, y, label) {
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 90);
    ctx.stroke();
    ctx.fillStyle = '#7ddc7a';
    ctx.beginPath();
    ctx.moveTo(x, y - 90);
    ctx.lineTo(x + 56, y - 74);
    ctx.lineTo(x, y - 58);
    ctx.closePath();
    ctx.fill();
    text(label, x + 28, y - 108, 13, '#7ddc7a', 'center');
  }

  function drawBody(body) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    if (body.flash > 0) {
      ctx.shadowColor = '#ffb347';
      ctx.shadowBlur = 18;
    }
    if (body.shape === 'circle') {
      const grad = ctx.createRadialGradient(-body.r * 0.3, -body.r * 0.3, body.r * 0.2, 0, 0, body.r);
      if (body.kind === 'egg') {
        grad.addColorStop(0, '#fff8e0');
        grad.addColorStop(1, '#e8d9a8');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, body.r * 0.85, body.r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c9b478';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#5a4a2a';
        ctx.beginPath();
        ctx.arc(-6, -4, 2.5, 0, Math.PI * 2);
        ctx.arc(6, -4, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5a4a2a';
        ctx.beginPath();
        ctx.arc(0, 4, 5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else if (body.kind === 'lantern') {
        grad.addColorStop(0, '#ffe9a8');
        grad.addColorStop(1, '#e8a83c');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, body.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8a5c1a';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#8a5c1a';
        ctx.fillRect(-body.r * 0.5, -body.r - 8, body.r, 8);
      } else if (body.kind === 'wheel') {
        grad.addColorStop(0, '#5a6678');
        grad.addColorStop(1, '#2c3340');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, body.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#171a21';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#9aa3b5';
        ctx.lineWidth = 3;
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (body.r - 6), Math.sin(a) * (body.r - 6));
          ctx.stroke();
        }
        ctx.fillStyle = '#c9d2e0';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Steel ball.
        grad.addColorStop(0, '#aeb9cc');
        grad.addColorStop(1, '#5a6678');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, body.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#39405a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(-body.r * 0.3, -body.r * 0.35, body.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const mat = MATERIAL[body.material] || MATERIAL.wood;
      const w = body.w;
      const h = body.h;
      ctx.fillStyle = body.kind === 'ground' ? PALETTE.ground : mat.colour;
      if (body.kind === 'ground') {
        ctx.fillRect(-w / 2, -h / 2, w, h);
      } else {
        roundRect(-w / 2, -h / 2, w, h, 4);
        ctx.fill();
        ctx.strokeStyle = mat.dark;
        ctx.lineWidth = 2;
        ctx.stroke();
        // Wood grain or steel rivets, so materials read at a glance.
        if (body.material === 'wood') {
          ctx.strokeStyle = 'rgba(90, 55, 20, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-w / 2 + 6, -h / 4);
          ctx.lineTo(w / 2 - 6, -h / 4);
          ctx.moveTo(-w / 2 + 6, h / 4);
          ctx.lineTo(w / 2 - 6, h / 4);
          ctx.stroke();
          ctx.fillStyle = mat.dark;
          ctx.beginPath();
          ctx.arc(-w / 2 + 8, 0, 2.5, 0, Math.PI * 2);
          ctx.arc(w / 2 - 8, 0, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(20, 24, 34, 0.6)';
          for (const [rx, ry] of [[-w / 2 + 8, -h / 2 + 8], [w / 2 - 8, -h / 2 + 8], [-w / 2 + 8, h / 2 - 8], [w / 2 - 8, h / 2 - 8]]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (body.kind === 'cart') {
          ctx.fillStyle = '#7d8aa0';
          ctx.fillRect(-w / 2 + 8, -h / 2 + 6, w - 16, 10);
          text('CART', 0, 4, 13, '#171a21', 'center', '800');
        }
        // Damage cracks show how close a part is to breaking.
        if (body.hp < 60 && body.hp > 0) {
          ctx.strokeStyle = 'rgba(30, 16, 8, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-w / 4, -h / 2);
          ctx.lineTo(0, 0);
          ctx.lineTo(w / 4, h / 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawJoint(joint) {
    if (joint.broken) return;
    const a = joint.a;
    const b = joint.b;
    const ax = a.x + joint.ax * Math.cos(a.angle) - joint.ay * Math.sin(a.angle);
    const ay = a.y + joint.ax * Math.sin(a.angle) + joint.ay * Math.cos(a.angle);
    const bx = b.x + joint.bx * Math.cos(b.angle) - joint.by * Math.sin(b.angle);
    const by = b.y + joint.bx * Math.sin(b.angle) + joint.by * Math.cos(b.angle);
    if (joint.kind === 'rope') {
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (joint.kind === 'spring') {
      ctx.strokeStyle = '#6fd3ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const segments = 8;
      for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t + (i % 2 === 0 ? -6 : 6) * Math.sin(t * Math.PI);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      // Weld: a small bolt plate where two parts join.
      ctx.fillStyle = '#39405a';
      ctx.beginPath();
      ctx.arc((ax + bx) / 2, (ay + by) / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9d2e0';
      ctx.beginPath();
      ctx.arc((ax + bx) / 2, (ay + by) / 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFan(fan) {
    ctx.save();
    ctx.translate(fan.x, fan.y);
    // Wind cone, faint so the player reads the direction.
    const grad = ctx.createLinearGradient(0, 0, 220 * fan.dir, 0);
    grad.addColorStop(0, 'rgba(111, 211, 255, 0.35)');
    grad.addColorStop(1, 'rgba(111, 211, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(220 * fan.dir, -58);
    ctx.lineTo(220 * fan.dir, 58);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#39405a';
    roundRect(-16, -30, 32, 60, 6);
    ctx.fill();
    ctx.strokeStyle = '#6fd3ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#6fd3ff';
    for (let i = 0; i < 3; i += 1) {
      const a = (Date.now() / 300 + (i * Math.PI * 2) / 3) % (Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.fillStyle = '#c9d2e0';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMagnet(magnet) {
    ctx.save();
    ctx.translate(magnet.x, magnet.y);
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 90);
    grad.addColorStop(0, 'rgba(255, 93, 77, 0.25)');
    grad.addColorStop(1, 'rgba(255, 93, 77, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d4d';
    ctx.beginPath();
    ctx.arc(0, 0, 26, Math.PI / 2, Math.PI * 1.5);
    ctx.arc(0, 0, 14, Math.PI * 1.5, Math.PI / 2, true);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8e2d0';
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI / 2, Math.PI / 2);
    ctx.arc(0, 0, 14, Math.PI / 2, -Math.PI / 2, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBomb(bomb) {
    ctx.save();
    ctx.translate(bomb.x, bomb.y);
    ctx.fillStyle = '#171a21';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a5f6e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-5, -5, 4, 0, Math.PI * 2);
    ctx.fill();
    // Fuse spark.
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(6, -26, 0, -30);
    ctx.stroke();
    if (bomb.lit) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(0, -32, 4 + Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
      text(bomb.fuse.toFixed(1), 0, 22, 13, '#ff5d4d', 'center', '800');
    }
    ctx.restore();
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const f of world.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 22, f.colour, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }

  function drawToolbar(world, activeTool) {
    const bar = toolbarRect();
    ctx.fillStyle = PALETTE.toolbar;
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    ctx.fillStyle = PALETTE.toolbarEdge;
    ctx.fillRect(0, bar.h - 2, FIELD.width, 2);
    text('CRUMBLEWORKS', 16, 24, 15, PALETTE.text, 'left', '800');
    text('the workshop yard', 16, 46, 11, PALETTE.muted, 'left');
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const rect = toolButtonRect(i);
      const active = tool.id === activeTool;
      const affordable = tool.cost === 0 || world.partsLeft >= tool.cost;
      ctx.fillStyle = active ? '#3a4a6e' : PALETTE.panel;
      roundRect(rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      ctx.globalAlpha = affordable ? 1 : 0.45;
      drawToolIcon(tool.id, rect.x + rect.w / 2, rect.y + 17);
      text(tool.name, rect.x + rect.w / 2, rect.y + 35, 12, PALETTE.text, 'center');
      text(tool.key, rect.x + rect.w - 7, rect.y + 9, 10, PALETTE.muted, 'right');
      if (tool.cost > 0) text(`−${tool.cost}`, rect.x + 7, rect.y + 9, 10, PALETTE.accent, 'left');
      ctx.globalAlpha = 1;
    }
  }

  function drawToolIcon(id, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#e8e2d0';
    ctx.fillStyle = '#e8e2d0';
    ctx.lineWidth = 2;
    if (id === 'beam') {
      ctx.fillStyle = '#b07a3e';
      ctx.fillRect(-14, -4, 28, 8);
    } else if (id === 'block') {
      ctx.fillStyle = '#b07a3e';
      ctx.fillRect(-9, -9, 18, 18);
    } else if (id === 'ball') {
      ctx.fillStyle = '#aeb9cc';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'wheel') {
      ctx.strokeStyle = '#9aa3b5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'rope') {
      ctx.strokeStyle = '#c9a86a';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(12, -8);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (id === 'spring') {
      ctx.strokeStyle = '#6fd3ff';
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-6, -8);
      ctx.lineTo(0, 8);
      ctx.lineTo(6, -8);
      ctx.lineTo(12, 0);
      ctx.stroke();
    } else if (id === 'bomb') {
      ctx.fillStyle = '#171a21';
      ctx.beginPath();
      ctx.arc(0, 2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(4, -12, 0, -13);
      ctx.stroke();
    } else if (id === 'fan') {
      ctx.strokeStyle = '#6fd3ff';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(9, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(-4, 8);
      ctx.moveTo(0, 0);
      ctx.lineTo(-4, -8);
      ctx.stroke();
    } else if (id === 'magnet') {
      ctx.strokeStyle = '#ff5d4d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -2, 8, Math.PI, 0);
      ctx.stroke();
    } else if (id === 'eraser') {
      ctx.fillStyle = '#ff8a80';
      ctx.save();
      ctx.rotate(-0.5);
      ctx.fillRect(-10, -5, 20, 10);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHud(world, activeTool) {
    const L = world.level;
    // Level banner under the toolbar.
    ctx.fillStyle = 'rgba(18, 20, 27, 0.75)';
    roundRect(16, FIELD.toolbarH + 10, 560, 76, 10);
    ctx.fill();
    const tool = TOOLS.find((t) => t.id === activeTool);
    text(`LEVEL ${L.id} — ${L.name}`, 30, FIELD.toolbarH + 28, 17, PALETTE.text, 'left', '800');
    text(L.goal, 30, FIELD.toolbarH + 50, 13, PALETTE.accent2, 'left');
    text(`TOOL: ${tool ? tool.name : ''} — ${tool ? tool.desc : ''}`, 30, FIELD.toolbarH + 70, 11, PALETTE.muted, 'left');
    // Right side: time, parts, bombs and stars.
    ctx.fillStyle = 'rgba(18, 20, 27, 0.75)';
    roundRect(FIELD.width - 296, FIELD.toolbarH + 10, 280, 54, 10);
    ctx.fill();
    text(`TIME ${Math.floor(world.levelTime)}s`, FIELD.width - 30, FIELD.toolbarH + 28, 15, PALETTE.text, 'right');
    text(`PARTS ${world.partsLeft} · BOMBS ${world.bombsLeft} · ★ ${world.totalStars}`, FIELD.width - 30, FIELD.toolbarH + 50, 11, world.partsLeft > 0 ? PALETTE.muted : PALETTE.danger, 'right');
    // Message toast.
    if (world.messageTimer > 0 && world.message) {
      ctx.fillStyle = 'rgba(18, 20, 27, 0.85)';
      const mw = Math.min(760, ctx.measureText(world.message).width + 40);
      roundRect((FIELD.width - mw) / 2, FIELD.height - 64, mw, 40, 10);
      ctx.fill();
      text(world.message, FIELD.width / 2, FIELD.height - 44, 15, PALETTE.text, 'center');
    }
    // Quake button hint on level 6.
    if (L.id === 6 && !world.quakeActive && !world.won && !world.lost) {
      ctx.fillStyle = '#ff5d4d';
      roundRect(FIELD.width / 2 - 130, FIELD.height - 120, 260, 44, 10);
      ctx.fill();
      text('PRESS Q TO START THE QUAKE', FIELD.width / 2, FIELD.height - 98, 16, '#fff', 'center', '800');
    }
    if (world.won) {
      ctx.fillStyle = 'rgba(18, 20, 27, 0.82)';
      roundRect(FIELD.width / 2 - 260, 250, 520, 190, 14);
      ctx.fill();
      ctx.strokeStyle = PALETTE.star;
      ctx.lineWidth = 2;
      ctx.stroke();
      text('LEVEL COMPLETE!', FIELD.width / 2, 300, 34, PALETTE.star, 'center', '800');
      text('★'.repeat(world.winStars) + '☆'.repeat(3 - world.winStars), FIELD.width / 2, 348, 30, PALETTE.star, 'center');
      text(`Finished in ${Math.floor(world.levelTime)}s with ${world.partsUsed} part${world.partsUsed === 1 ? '' : 's'}.`, FIELD.width / 2, 388, 15, PALETTE.text, 'center');
      text('N — next level      R — replay      M — levels', FIELD.width / 2, 418, 14, PALETTE.muted, 'center');
    }
    if (world.lost) {
      ctx.fillStyle = 'rgba(18, 20, 27, 0.82)';
      roundRect(FIELD.width / 2 - 260, 280, 520, 130, 14);
      ctx.fill();
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 2;
      ctx.stroke();
      text('NOT THIS TIME', FIELD.width / 2, 322, 30, PALETTE.danger, 'center', '800');
      text('R — try again      M — levels', FIELD.width / 2, 366, 14, PALETTE.muted, 'center');
    }
  }

  function drawDragPreview(world, activeTool, dragStart, pointer) {
    if (!dragStart || !pointer.down) return;
    if (activeTool === 'beam') {
      const len = Math.hypot(pointer.x - dragStart.x, pointer.y - dragStart.y);
      ctx.strokeStyle = len >= 30 ? 'rgba(255, 179, 71, 0.9)' : 'rgba(255, 93, 77, 0.9)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(dragStart.x, dragStart.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      text(`${Math.round(Math.min(len, 260))} px beam`, pointer.x + 12, pointer.y - 12, 13, '#fff', 'left');
    }
    if (activeTool === 'rope' || activeTool === 'spring') {
      ctx.strokeStyle = activeTool === 'rope' ? '#c9a86a' : '#6fd3ff';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(dragStart.x, dragStart.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawPlacementGhost(world, activeTool, pointer) {
    if (pointer.down || pointer.y < FIELD.toolbarH + 70) return;
    ctx.globalAlpha = 0.5;
    if (activeTool === 'block') {
      ctx.fillStyle = '#b07a3e';
      ctx.fillRect(pointer.x - 32, pointer.y - 32, 64, 64);
    } else if (activeTool === 'ball') {
      ctx.fillStyle = '#aeb9cc';
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 22, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeTool === 'wheel') {
      ctx.strokeStyle = '#9aa3b5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (activeTool === 'bomb') {
      ctx.fillStyle = '#171a21';
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeTool === 'fan' || activeTool === 'magnet') {
      ctx.strokeStyle = activeTool === 'fan' ? '#6fd3ff' : '#ff5d4d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(world) {
    drawSky();
    // A cheerful yard diorama behind the title: stacked blocks, a ball, a beam.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    const demo = [
      { x: 220, y: 692, w: 64, h: 64, a: 0 },
      { x: 220, y: 628, w: 64, h: 64, a: 0.1 },
      { x: 284, y: 692, w: 64, h: 64, a: -0.05 },
      { x: 1050, y: 700, w: 150, h: 16, a: 0.3 },
    ];
    for (const d of demo) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.a);
      ctx.fillStyle = '#b07a3e';
      ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.strokeStyle = '#8a5c2a';
      ctx.lineWidth = 2;
      ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.restore();
    }
    ctx.fillStyle = '#aeb9cc';
    ctx.beginPath();
    ctx.arc(1020, 700, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(18, 20, 27, 0.72)';
    roundRect(240, 150, 800, 330, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('CRUMBLEWORKS', 640, 220, 64, PALETTE.accent, 'center', '800');
    text('a physics sandbox in the workshop yard', 640, 272, 20, PALETTE.text, 'center');
    text('Build with beams, balls, wheels, ropes and springs —', 640, 322, 16, PALETTE.muted, 'center');
    text('then smash it, roll it, and fly it through 7 challenges.', 640, 348, 16, PALETTE.muted, 'center');
    text('CLICK OR PRESS SPACE TO START', 640, 408, 18, '#7ddc7a', 'center', '800');
    text('Mouse to build · Keys 1–0 pick a tool · R retry · P pause · M levels', 640, 448, 14, PALETTE.muted, 'center');
  }

  function drawLevels(world) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('CHOOSE A LEVEL', 640, 90, 40, PALETTE.text, 'center', '800');
    text(`Total stars: ${world.totalStars} ★    Upgrades: ${world.save.upgrades.length} owned`, 640, 132, 16, PALETTE.muted, 'center');
    const cols = 4;
    const cw = 280;
    const ch = 150;
    const gap = 20;
    const x0 = (FIELD.width - (cols * cw + (cols - 1) * gap)) / 2;
    LEVELS.forEach((level, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = x0 + col * (cw + gap);
      const y = 170 + row * (ch + gap);
      const stars = world.save.stars[level.id] || 0;
      ctx.fillStyle = PALETTE.panel;
      roundRect(x, y, cw, ch, 12);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(`${level.id}. ${level.name}`, x + 16, y + 28, 18, PALETTE.text, 'left', '800');
      text(level.goal, x + 16, y + 58, 13, PALETTE.accent2, 'left');
      text(`Parts ${level.parts} · Bombs ${level.bombs}`, x + 16, y + 84, 13, PALETTE.muted, 'left');
      text('★'.repeat(stars) + '☆'.repeat(3 - stars), x + 16, y + 116, 20, PALETTE.star, 'left');
      text('click to play', x + cw - 16, y + 116, 12, PALETTE.muted, 'right');
    });
    // Upgrade shop row.
    text('WORKSHOP UPGRADES — spend stars', 640, 560, 20, PALETTE.text, 'center', '800');
    const upgrades = [
      { id: 'steel', name: 'Steel Beams', cost: 2, desc: 'Beams hold twice the strain' },
      { id: 'parts', name: 'Bigger Crate', cost: 2, desc: '+8 parts on every level' },
      { id: 'bombs', name: 'Heavy Powder', cost: 3, desc: 'Bombs hit harder, +2 carried' },
      { id: 'rope', name: 'Tough Rope', cost: 2, desc: 'Ropes stretch further' },
    ];
    upgrades.forEach((up, i) => {
      const x = x0 + i * (cw + gap);
      const y = 590;
      const owned = world.save.upgrades.includes(up.id);
      const afford = world.totalStars >= up.cost;
      ctx.fillStyle = owned ? '#2c3a2c' : PALETTE.panel;
      roundRect(x, y, cw, 96, 12);
      ctx.fill();
      ctx.strokeStyle = owned ? PALETTE.good : afford ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(up.name, x + 16, y + 24, 16, PALETTE.text, 'left', '800');
      text(up.desc, x + 16, y + 50, 12, PALETTE.muted, 'left');
      text(owned ? 'OWNED' : `${up.cost} ★ — click to buy`, x + 16, y + 76, 13, owned ? PALETTE.good : afford ? PALETTE.accent : PALETTE.muted, 'left');
    });
    text('ESC — back to the game', 640, 730, 14, PALETTE.muted, 'center');
  }

  function drawPaused(world) {
    ctx.fillStyle = 'rgba(10, 12, 16, 0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', 640, 340, 48, PALETTE.text, 'center', '800');
    text('P or click — resume      R — restart level      M — levels', 640, 400, 16, PALETTE.muted, 'center');
  }

  function draw(world, screen, activeTool, pointer, dragStart) {
    fit();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    if (world.shake > 0) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
    } else if (screen === SCREEN_LEVELS) {
      drawLevels(world);
    } else {
      drawSky();
      drawGround(world);
      drawLevelScenery(world);
      for (const fan of world.fans) drawFan(fan);
      for (const magnet of world.magnets) drawMagnet(magnet);
      for (const joint of world.joints) drawJoint(joint);
      for (const body of world.bodies) drawBody(body);
      for (const bomb of world.bombs) drawBomb(bomb);
      drawParticles(world);
      drawToolbar(world, activeTool);
      drawHud(world, activeTool);
      drawPlacementGhost(world, activeTool, pointer);
      drawDragPreview(world, activeTool, dragStart, pointer);
      if (screen === SCREEN_PAUSED) drawPaused(world);
    }
    ctx.restore();
  }

  return { draw, fit };
}
