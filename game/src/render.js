// Rendering: everything on screen is drawn by code on one canvas — the
// grass and trees, the asphalt with red-white curbs, the checkered start
// line, the karts, the item boxes, the particles, the HUD and the minimap.
// No images anywhere; the camera follows the player kart.

import { ITEM_COLOR, ITEM_LABEL, ROAD_HALF, SHORTCUT_A, SHORTCUT_B, SHORTCUT_HALF, TOTAL_LAPS, VIEW_H, VIEW_W } from './config.js';
import { pointAt } from './track.js';
import { formatTime, placeWord, playerKart } from './state.js';

const GRASS_A = '#4cb464';
const GRASS_B = '#43a95c';
const ASPHALT = '#3d4250';
const ASPHALT_EDGE = '#f4f6f8';

function mulberry(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let z = t;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, track) {
  const ctx = canvas.getContext('2d');
  const rand = mulberry(20261222);
  const decorations = [];
  for (let i = 0; i < 46; i += 1) {
    decorations.push({ kind: 'tree', x: 80 + rand() * 2440, y: 80 + rand() * 1540, s: 0.8 + rand() * 0.7 });
  }
  for (let i = 0; i < 90; i += 1) {
    decorations.push({ kind: 'flower', x: 60 + rand() * 2480, y: 60 + rand() * 1580, c: ['#ff5f8f', '#ffd94d', '#ffffff', '#ff8a3d'][i % 4] });
  }
  for (let i = 0; i < 10; i += 1) {
    decorations.push({ kind: 'rock', x: 100 + rand() * 2400, y: 100 + rand() * 1500, s: 0.7 + rand() * 0.8 });
  }

  const camera = { x: 1300, y: 850, scale: 0.92 };

  function worldToScreen(x, y) {
    return [(x - camera.x) * camera.scale + VIEW_W / 2, (y - camera.y) * camera.scale + VIEW_H / 2];
  }

  function drawTrack() {
    const pts = track.points;
    // Mown grass stripes, drawn in screen space so the whole view is green.
    ctx.fillStyle = GRASS_A;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = GRASS_B;
    const stripe = 170;
    const topWorld = camera.y - (VIEW_H / 2) / camera.scale;
    const startY = Math.floor(topWorld / stripe) * stripe;
    for (let y = startY; y < topWorld + VIEW_H / camera.scale + stripe; y += stripe * 2) {
      const [, sy] = worldToScreen(0, y);
      ctx.fillRect(0, sy, VIEW_W, stripe * camera.scale);
    }

    // Decorations outside the road.
    for (const d of decorations) {
      const [sx, sy] = worldToScreen(d.x, d.y);
      if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) continue;
      if (d.kind === 'tree') {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(sx + 8, sy + 10, 26 * d.s, 18 * d.s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2c7a3f';
        ctx.beginPath(); ctx.arc(sx, sy, 24 * d.s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#37a24e';
        ctx.beginPath(); ctx.arc(sx - 6 * d.s, sy - 6 * d.s, 15 * d.s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7a5230';
        ctx.beginPath(); ctx.arc(sx, sy + 16 * d.s, 5 * d.s, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = d.c;
        ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(sx - 1.5, sy - 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#9aa0a8';
        ctx.beginPath(); ctx.arc(sx, sy, 10 * d.s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c3c9d1';
        ctx.beginPath(); ctx.arc(sx - 3 * d.s, sy - 3 * d.s, 5 * d.s, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Dirt shortcut across the hairpin.
    ctx.strokeStyle = '#b98d54';
    ctx.lineWidth = SHORTCUT_HALF * 2 * camera.scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let [ax, ay] = worldToScreen(SHORTCUT_A[0], SHORTCUT_A[1]);
    let [bx, by] = worldToScreen(SHORTCUT_B[0], SHORTCUT_B[1]);
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#a67c46';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 22]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);

    // Road: white border, asphalt, dashed centre line.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [sx, sy] = worldToScreen(x, y);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.strokeStyle = ASPHALT_EDGE;
    ctx.lineWidth = (ROAD_HALF + 7) * 2 * camera.scale;
    ctx.stroke();
    ctx.strokeStyle = ASPHALT;
    ctx.lineWidth = ROAD_HALF * 2 * camera.scale;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,77,0.85)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Red-white curbs along both edges, drawn as offset dashed strokes.
    for (const side of [-1, 1]) {
      for (const [color, dashOffset] of [['#e63946', 0], ['#ffffff', 30]]) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
          const [sx, sy] = worldToScreen(x + Math.cos(ang) * side * (ROAD_HALF + 2), y + Math.sin(ang) * side * (ROAD_HALF + 2));
          if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 7 * camera.scale;
        ctx.setLineDash([30, 30]);
        ctx.lineDashOffset = dashOffset;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }
    }

    drawStartLine();
  }

  function drawStartLine() {
    const spot = pointAt(track, 0);
    const nx = Math.cos(spot.angle + Math.PI / 2);
    const ny = Math.sin(spot.angle + Math.PI / 2);
    const cols = 8;
    const rows = 2;
    const cell = (ROAD_HALF * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const along = (r - 0.5) * 14;
        const across = -ROAD_HALF + c * cell;
        const cx = spot.x + Math.cos(spot.angle) * along + nx * across;
        const cy = spot.y + Math.sin(spot.angle) * along + ny * across;
        const [sx, sy] = worldToScreen(cx, cy);
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(spot.angle);
        ctx.fillRect(-7, -cell / 2, 14, cell + 1);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const [lx, ly] = worldToScreen(spot.x + nx * (ROAD_HALF + 26), spot.y + ny * (ROAD_HALF + 26));
    ctx.fillText('START / FINISH', lx, ly);
  }

  function drawBox(box, time) {
    if (!box.active) return;
    const [sx, sy] = worldToScreen(box.x, box.y);
    const bob = Math.sin(time * 3 + box.spin) * 5;
    const size = 30;
    ctx.save();
    ctx.translate(sx, sy + bob - 14);
    ctx.shadowColor = '#37e0ff';
    ctx.shadowBlur = 18;
    const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
    grad.addColorStop(0, '#37e0ff');
    grad.addColorStop(1, '#b45cff');
    ctx.fillStyle = grad;
    roundRect(ctx, -size / 2, -size / 2, size, size, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }

  function drawSlick(slick) {
    const [sx, sy] = worldToScreen(slick.x, slick.y);
    ctx.fillStyle = '#241a3d';
    ctx.beginPath(); ctx.ellipse(sx, sy, 30, 20, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3fa8';
    ctx.beginPath(); ctx.ellipse(sx - 6, sy - 4, 16, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5cff';
    ctx.beginPath(); ctx.ellipse(sx - 8, sy - 6, 6, 3, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  function drawKart(kart, time) {
    const [sx, sy] = worldToScreen(kart.x, kart.y);
    if (sx < -90 || sx > VIEW_W + 90 || sy < -90 || sy > VIEW_H + 90) return;
    const angle = kart.spinTimer > 0 ? kart.angle + kart.spinAngle : kart.angle;
    ctx.save();
    ctx.translate(sx, sy);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(4, 6, 30, 20, angle, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(angle);
    // Wheels.
    ctx.fillStyle = '#14161c';
    for (const [wx, wy] of [[-16, -20], [14, -20], [-16, 20], [14, 20]]) {
      roundRect(ctx, wx - 7, wy - 5, 14, 10, 3);
      ctx.fill();
    }
    // Body.
    const grad = ctx.createLinearGradient(-26, 0, 26, 0);
    grad.addColorStop(0, kart.color);
    grad.addColorStop(1, kart.dark);
    ctx.fillStyle = grad;
    roundRect(ctx, -26, -17, 52, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Nose stripe and spoiler.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(14, -6, 10, 12);
    ctx.fillStyle = kart.dark;
    roundRect(ctx, -30, -20, 8, 40, 3);
    ctx.fill();
    // Driver helmet.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(2, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(2, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(4, -5, 6, 10);
    ctx.restore();

    // Shield ring.
    if (kart.shield) {
      ctx.strokeStyle = 'rgba(55,224,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, 36 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    // Drift smoke.
    if (kart.drifting) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(sx - Math.cos(angle) * 24, sy - Math.sin(angle) * 24, 8 + Math.sin(time * 20) * 2, 0, Math.PI * 2); ctx.fill();
    }
    // Name + place tag.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = `${kart.isPlayer ? '★ ' : ''}${kart.name} · P${kart.place}`;
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, sx - w / 2, sy - 52, w, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, sx, sy - 38);
    // Held item pip.
    if (kart.item) {
      ctx.fillStyle = ITEM_COLOR[kart.item];
      ctx.beginPath(); ctx.arc(sx + 26, sy - 34, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = kart.item === 'turbo' ? '#111111' : '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(kart.item === 'turbo' ? 'T' : kart.item === 'oil' ? 'O' : 'S', sx + 26, sy - 30);
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const [sx, sy] = worldToScreen(p.x, p.y);
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(sx, sy, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state) {
    const player = playerKart(state);
    // Top bar.
    ctx.fillStyle = 'rgba(10,16,32,0.72)';
    roundRect(ctx, 12, 12, VIEW_W - 24, 64, 14);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Lap counter.
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    const lapText = state.screen === 'title' ? 'LAP –/3' : `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
    ctx.fillText(lapText, 28, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('STARLIGHT LOOP · 3 LAPS', 28, 28);
    // Position, centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = player.place === 1 ? '#ffd94d' : '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(state.screen === 'title' ? '—' : placeWord(player.place), VIEW_W / 2, 54);
    ctx.fillStyle = '#cdd6e4';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('POSITION', VIEW_W / 2, 26);
    // Speed + time, right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.55)} km/h`, VIEW_W - 28, 52);
    ctx.fillStyle = '#cdd6e4';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`TIME ${formatTime(state.screen === 'race' || state.screen === 'results' ? state.raceTime : 0)}`, VIEW_W - 28, 28);

    // Item slot, bottom-left.
    const slot = { x: 16, y: VIEW_H - 84, w: 190, h: 68 };
    ctx.fillStyle = 'rgba(10,16,32,0.72)';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 12);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cdd6e4';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('ITEM  [SPACE]', slot.x + 14, slot.y + 20);
    if (player.item) {
      const label = player.item === 'turbo' ? 'TURBO' : player.item === 'oil' ? 'OIL' : 'SHIELD';
      ctx.fillStyle = ITEM_COLOR[player.item];
      roundRect(ctx, slot.x + 14, slot.y + 30, 84, 28, 6);
      ctx.fill();
      ctx.fillStyle = player.item === 'turbo' ? '#111111' : '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, slot.x + 56, slot.y + 49);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#8b98ac';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('— drive through a ? box —', slot.x + 14, slot.y + 49);
    }

    // Best lap, bottom-left above the slot.
    ctx.fillStyle = 'rgba(10,16,32,0.6)';
    roundRect(ctx, 16, VIEW_H - 122, 190, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`BEST LAP  ${formatTime(player.bestLap)}`, 28, VIEW_H - 103);

    drawMinimap(state);

    // Centre message.
    if (state.message && state.time < state.messageUntil) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px system-ui, sans-serif';
      const w = ctx.measureText(state.message).width + 44;
      ctx.fillStyle = 'rgba(10,16,32,0.75)';
      roundRect(ctx, VIEW_W / 2 - w / 2, 96, w, 52, 12);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.fillText(state.message, VIEW_W / 2, 132);
    }
  }

  function drawMinimap(state) {
    const mw = 230;
    const mh = 150;
    const mx = VIEW_W - mw - 16;
    const my = VIEW_H - mh - 16;
    ctx.fillStyle = 'rgba(10,16,32,0.72)';
    roundRect(ctx, mx, my, mw, mh, 12);
    ctx.fill();
    const sx = mw / 2600;
    const sy = mh / 1700;
    const sc = Math.min(sx, sy) * 0.94;
    const ox = mx + (mw - 2600 * sc) / 2;
    const oy = my + (mh - 1700 * sc) / 2;
    ctx.strokeStyle = '#8b98ac';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.points.forEach(([x, y], i) => {
      const px = ox + x * sc;
      const py = oy + y * sc;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    // Shortcut on the map.
    ctx.strokeStyle = '#b98d54';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + SHORTCUT_A[0] * sc, oy + SHORTCUT_A[1] * sc);
    ctx.lineTo(ox + SHORTCUT_B[0] * sc, oy + SHORTCUT_B[1] * sc);
    ctx.stroke();
    for (const k of state.karts) {
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(ox + k.x * sc, oy + k.y * sc, k.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (k.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#cdd6e4';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TRACK MAP', mx + 10, my + 16);
  }

  function drawCountdown(state) {
    const n = Math.ceil(state.countdown);
    const big = state.countdown <= 0 ? 'GO!' : String(n);
    ctx.textAlign = 'center';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(big, VIEW_W / 2 + 5, VIEW_H / 2 + 45);
    ctx.fillStyle = state.countdown <= 0 ? '#2fd67a' : '#ffd94d';
    ctx.fillText(big, VIEW_W / 2, VIEW_H / 2 + 40);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Hold ↑ to launch — Space uses your item, Shift drifts', VIEW_W / 2, VIEW_H / 2 + 110);
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(8,12,28,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('NEON RUSH KART', VIEW_W / 2, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('霓虹疾驰 · 原创卡丁大奖赛', VIEW_W / 2, 292);
    ctx.fillStyle = '#37e0ff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('STARLIGHT LOOP · 3 LAPS · 4 RACERS · ITEMS · SHORTCUT', VIEW_W / 2, 332);
    const lines = [
      '↑ / W accelerate · ↓ / S brake & reverse · ← → / A D steer',
      'SPACE use item (Turbo / Oil Slick / Shield) · SHIFT drift for a mini-boost',
      'Drive through the glowing ? boxes — and find the dirt shortcut by the hairpin!',
    ];
    ctx.fillStyle = '#e8eef7';
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 396 + i * 32));
    const pulse = 0.65 + Math.sin(state.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#2fd67a';
    roundRect(ctx, VIEW_W / 2 - 230, 520, 460, 64, 14);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#06210f';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('▶  CLICK OR PRESS ENTER TO RACE', VIEW_W / 2, 562);
    if (state.best > 0) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(`BEST RACE  ${formatTime(state.best)}`, VIEW_W / 2, 624);
    }
    ctx.fillStyle = '#cdd6e4';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('An original game — every pixel and sound drawn and synthesised in code.  M mute · R restart', VIEW_W / 2, 668);
  }

  function drawResults(state) {
    ctx.fillStyle = 'rgba(8,12,28,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const player = playerKart(state);
    const w = 620;
    const h = 470;
    const x = VIEW_W / 2 - w / 2;
    const y = 130;
    ctx.fillStyle = '#101a30';
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = player.place === 1 ? '#ffd94d' : '#37e0ff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = player.place === 1 ? '#ffd94d' : '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(player.place === 1 ? '🏆 YOU WIN!' : `YOU FINISHED ${placeWord(player.place).toUpperCase()}`, VIEW_W / 2, y + 78);
    ctx.fillStyle = '#cdd6e4';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(player.place === 1 ? 'First across the line on Starlight Loop!' : 'A finish is a finish — race again and take the win.', VIEW_W / 2, y + 114);
    const order = [...state.karts].sort((a, b) => a.place - b.place);
    ctx.font = 'bold 21px system-ui, sans-serif';
    order.forEach((k, i) => {
      const rowY = y + 168 + i * 44;
      ctx.textAlign = 'left';
      ctx.fillStyle = k.color;
      ctx.fillText(`${placeWord(k.place)}`, x + 36, rowY);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(k.name, x + 110, rowY);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cdd6e4';
      ctx.fillText(k.finished ? formatTime(k.finishTime) : 'DNF', x + w - 36, rowY);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`YOUR TIME  ${formatTime(player.finishTime)}    BEST LAP  ${formatTime(player.bestLap)}`, VIEW_W / 2, y + 356);
    ctx.fillStyle = '#2fd67a';
    roundRect(ctx, VIEW_W / 2 - 190, y + 384, 380, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#06210f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('↻  PRESS R TO RACE AGAIN', VIEW_W / 2, y + 418);
  }

  function render(state) {
    const player = playerKart(state);
    const tx = player.x;
    const ty = player.y;
    camera.x += (tx - camera.x) * 0.12;
    camera.y += (ty - camera.y) * 0.12;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    drawTrack();
    for (const box of state.boxes) drawBox(box, state.time);
    for (const slick of state.slicks) drawSlick(slick);
    drawParticles(state);
    const order = [...state.karts].sort((a, b) => a.y - b.y);
    for (const k of order) drawKart(k, state.time);
    drawHud(state);
    if (state.screen === 'title') drawTitle(state);
    if (state.screen === 'countdown') drawCountdown(state);
    if (state.screen === 'results') drawResults(state);
  }

  return { render, camera };
}
