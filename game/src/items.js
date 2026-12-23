// Items: the floating ? boxes on the racing line, what they give, and what
// using one does. Turbo boosts, oil drops a slick behind the kart, shield
// blocks one spin. Boxes respawn a few seconds after being taken.

import { ITEM_BOX_RESPAWN_S, ITEM_KINDS, KART } from './config.js';
import { rng } from './state.js';

const PICKUP_RADIUS = 52;

function randomItem(state) {
  const roll = rng(state);
  if (roll < 0.42) return 'turbo';
  if (roll < 0.75) return 'oil';
  return 'shield';
}

/** A kart drove through a live box: take it and hand out a random item. */
export function checkBoxPickups(state, kart) {
  if (kart.item) return null;
  for (const box of state.boxes) {
    if (!box.active) continue;
    const d = Math.hypot(kart.x - box.x, kart.y - box.y);
    if (d < PICKUP_RADIUS) {
      box.active = false;
      box.respawnAt = state.time + ITEM_BOX_RESPAWN_S;
      kart.item = randomItem(state);
      kart.itemTimer = 0;
      if (kart.isPlayer) kart.itemFresh = true;
      return kart.item;
    }
  }
  return null;
}

/** Boxes come back a few seconds after being taken. */
export function respawnBoxes(state) {
  for (const box of state.boxes) {
    if (!box.active && state.time >= box.respawnAt) box.active = true;
    box.spin += 0.06;
  }
}

/** Fire the kart's held item. Returns a short event name for sound/effects. */
export function useItem(state, kart) {
  const kind = kart.item;
  if (!kind) return null;
  kart.item = null;
  if (kind === 'turbo') {
    kart.boostTimer = KART.boostTime;
    spawnBurst(state, kart, '#ffcf3d', 14);
    return 'turbo';
  }
  if (kind === 'oil') {
    const bx = kart.x - Math.cos(kart.angle) * 52;
    const by = kart.y - Math.sin(kart.angle) * 52;
    state.slicks.push({ x: bx, y: by, born: state.time, life: 14 });
    return 'oil';
  }
  if (kind === 'shield') {
    kart.shield = true;
    return 'shield';
  }
  return null;
}

/** A kart that hits a slick spins — unless its shield eats the hit. */
export function checkSlicks(state, kart) {
  if (kart.spinTimer > 0 || kart.finished) return false;
  for (const slick of state.slicks) {
    const d = Math.hypot(kart.x - slick.x, kart.y - slick.y);
    if (d < 44) {
      if (kart.shield) {
        kart.shield = false;
        state.slicks.splice(state.slicks.indexOf(slick), 1);
        spawnBurst(state, kart, '#37e0ff', 10);
        return 'blocked';
      }
      kart.spinTimer = KART.spinTime;
      kart.driftDir = rng(state) < 0.5 ? -1 : 1;
      kart.speed *= 0.35;
      spawnBurst(state, kart, '#8a5cff', 12);
      return 'spun';
    }
  }
  return false;
}

export function ageSlicks(state) {
  state.slicks = state.slicks.filter((s) => state.time - s.born < s.life);
}

export function spawnBurst(state, kart, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = rng(state) * Math.PI * 2;
    const v = 60 + rng(state) * 140;
    state.particles.push({
      x: kart.x,
      y: kart.y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.5 + rng(state) * 0.4,
      age: 0,
      color,
      size: 3 + rng(state) * 5,
    });
  }
}

/** Boost flames and dust behind a fast kart, every frame. */
export function emitTrail(state, kart, dt) {
  if (kart.boostTimer > 0) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * 30,
      y: kart.y - Math.sin(kart.angle) * 30,
      vx: -Math.cos(kart.angle) * 120 + (rng(state) - 0.5) * 60,
      vy: -Math.sin(kart.angle) * 120 + (rng(state) - 0.5) * 60,
      life: 0.35,
      age: 0,
      color: rng(state) < 0.5 ? '#ffcf3d' : '#ff7a2f',
      size: 5 + rng(state) * 6,
    });
  } else if (kart.offroad && Math.abs(kart.speed) > 80) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * 26,
      y: kart.y - Math.sin(kart.angle) * 26,
      vx: (rng(state) - 0.5) * 50,
      vy: (rng(state) - 0.5) * 50,
      life: 0.5,
      age: 0,
      color: '#b9a06a',
      size: 4 + rng(state) * 4,
    });
  }
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  for (const k of state.karts) {
    for (const t of k.trail) t.t += dt;
    k.trail = k.trail.filter((t) => t.t < 0.5);
  }
}
