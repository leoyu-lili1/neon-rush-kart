// Kart physics and the AI drivers. One update per kart per frame: steering,
// acceleration, drifting, off-road slowdown, the dirt shortcut, spins from
// oil, and the boost. The AI steers toward a lookahead point on the racing
// line, with a per-driver skill factor and gentle rubber-banding.

import { AI, KART, ROAD_HALF, TOTAL_LAPS } from './config.js';
import { curvatureAhead, locateKart, pointAt } from './track.js';
import { crossStartLine, rng } from './state.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Drive one kart for `dt` seconds. `drive` is { throttle, brake, steer,
 * drift, useItem } — the player's keys, or the AI's decisions. Returns true
 * when the kart crossed the finish and the race is over for it.
 */
export function updateKart(state, kart, drive, dt) {
  const track = state.track;
  if (kart.finished) {
    // Finished karts cruise on, slowing to a parade lap.
    kart.speed = Math.max(0, kart.speed - 120 * dt);
  }

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.spinAngle += dt * 14;
    kart.speed = Math.max(0, kart.speed - 260 * dt);
    kart.angle += dt * 9 * (kart.driftDir || 1);
  } else {
    const steering = kart.drifting ? KART.driftSteer : KART.steerRate;
    const speedFactor = clamp(Math.abs(kart.speed) / 160, 0, 1);
    kart.angle += drive.steer * steering * speedFactor * dt * (kart.speed >= 0 ? 1 : -1);
  }

  // Drifting: hold drift while steering hard; releasing a long drift fires
  // a mini-boost. Drifting scrubs a little speed but turns much harder.
  if (drive.drift && Math.abs(drive.steer) > 0.4 && Math.abs(kart.speed) > 120 && kart.spinTimer <= 0) {
    if (!kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(drive.steer);
      kart.driftTimer = 0;
    }
    kart.driftTimer += dt;
    kart.speed -= 30 * dt;
  } else if (kart.drifting) {
    if (kart.driftTimer >= KART.driftChargeTime) {
      kart.boostTimer = Math.max(kart.boostTimer, 0.9);
    }
    kart.drifting = false;
    kart.driftTimer = 0;
  }

  const boosting = kart.boostTimer > 0;
  if (kart.boostTimer > 0) kart.boostTimer -= dt;
  const topSpeed = boosting ? KART.boostMaxSpeed : (drive.topSpeed ?? KART.maxSpeed);
  const loc = locateKart(track, kart.x, kart.y);
  const offroad = !loc.onRoad && !loc.onShortcut;
  kart.offroad = offroad;
  const cap = offroad ? KART.offroadMaxSpeed : topSpeed;

  if (drive.throttle && kart.spinTimer <= 0) {
    kart.speed += KART.accel * dt * (offroad ? 0.55 : 1) * (loc.onShortcut ? 0.8 : 1);
  }
  if (drive.brake) {
    if (kart.speed > 5) kart.speed -= KART.brake * dt;
    else kart.speed -= KART.reverseAccel * dt;
  }
  if (!drive.throttle && !drive.brake) kart.speed -= Math.sign(kart.speed) * 60 * dt;
  kart.speed = clamp(kart.speed, -KART.maxReverse, cap);

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;

  // Road edge: push the kart back inside and scrub speed, never let it
  // escape the world. The shortcut corridor counts as road.
  const after = locateKart(track, kart.x, kart.y);
  if (!after.onRoad && !after.onShortcut) {
    const over = after.dist - ROAD_HALF;
    if (over > 0 && over < 220) {
      const toward = Math.atan2(after.y - kart.y, after.x - kart.x);
      kart.x += Math.cos(toward) * Math.min(over, 260 * dt + 2);
      kart.y += Math.sin(toward) * Math.min(over, 260 * dt + 2);
      kart.speed *= 0.985;
      // Pressing into the wall: glance the kart off by turning it toward
      // the road's forward direction, so it slides along the edge and
      // rejoins the track instead of wedging into the grass nose-first.
      const nx = (kart.x - after.x) / Math.max(after.dist, 0.001);
      const ny = (kart.y - after.y) / Math.max(after.dist, 0.001);
      const outward = Math.cos(kart.angle) * nx + Math.sin(kart.angle) * ny;
      if (outward > 0.4 && kart.speed > 40) {
        kart.angle += angleDiff(after.roadAngle, kart.angle) * Math.min(1, 3.5 * dt);
      }
    } else if (over >= 220) {
      // Lost in the grass: tow the kart back to the centreline.
      const spot = pointAt(track, kart.s);
      kart.x = spot.x;
      kart.y = spot.y;
      kart.angle = spot.angle;
      kart.speed = 60;
    }
  }

  // Progress along the track, and the lap line.
  const prevS = kart.s;
  const now = locateKart(track, kart.x, kart.y);
  kart.s = now.s;
  let ds = kart.s - prevS;
  if (ds < -track.length / 2) ds += track.length;
  if (ds > track.length / 2) ds -= track.length;
  kart.totalProgress += ds;
  if (prevS > track.length * 0.75 && kart.s < track.length * 0.25 && ds > 0) {
    if (!kart.started) {
      // The first crossing is the grid rolling over the line: it starts
      // lap 1's clock, it does not finish a lap.
      kart.started = true;
      kart.lapStart = state.raceTime;
    } else {
      crossStartLine(state, kart, state.raceTime);
    }
  }

  // Dust and boost-flame trail, for the renderer.
  kart.trail.push({ x: kart.x, y: kart.y, t: 0 });
  if (kart.trail.length > 14) kart.trail.shift();
  return kart.finished;
}

/** What an AI driver wants to do this frame. */
export function aiDrive(state, kart, dt) {
  const track = state.track;
  const drive = { throttle: true, brake: false, steer: 0, drift: false, useItem: false };
  if (kart.finished) {
    drive.throttle = kart.speed < 140;
    return drive;
  }
  const wobble = Math.sin(state.time * 0.9 + kart.s * 0.004) * AI.wobble;
  const target = pointAt(track, kart.s + AI.lookahead);
  // AI karts aim slightly off the centreline so they do not stack up.
  const lane = Math.sin(kart.s * 0.01 + kart.place * 2.1) * 26;
  const nx = Math.cos(target.angle + Math.PI / 2) * lane;
  const ny = Math.sin(target.angle + Math.PI / 2) * lane;
  const want = Math.atan2(target.y + ny - kart.y, target.x + nx - kart.x);
  const diff = angleDiff(want, kart.angle) + wobble;
  drive.steer = clamp(diff * 2.2, -1, 1);

  // Brake for a hairpin, drift through the sweeping corner.
  const curve = curvatureAhead(track, kart.s);
  if (curve > 0.42 && kart.speed > 300) drive.brake = true;
  if (curve > 0.3 && Math.abs(diff) > 0.5) drive.drift = true;

  // Rubber-banding: back markers get a little more pace, the leader a
  // little less, so the pack stays a race.
  const leader = state.karts.reduce((a, b) => (b.totalProgress > a.totalProgress ? b : a));
  const gap = (leader.totalProgress - kart.totalProgress) / track.length;
  const band = clamp(gap, -0.5, 1) * AI.rubberBand;
  kart.skillBoost = 1 + band;

  // Use a held item: turbo on a straight, oil when someone is close behind.
  if (kart.item && state.time > kart.aiUseAt) {
    const behind = state.karts.some((o) => o !== kart && !o.finished && o.totalProgress < kart.totalProgress && kart.totalProgress - o.totalProgress < 500);
    if (kart.item === 'turbo' && curve < 0.2) drive.useItem = true;
    else if (kart.item === 'oil' && behind) drive.useItem = true;
    else if (kart.item === 'shield') drive.useItem = true;
    else if (rng(state) < 0.004) drive.useItem = true;
  }
  return drive;
}

/** AI top speed, scaled by skill and rubber-banding. */
export function aiTopSpeed(kart) {
  return KART.maxSpeed * kart.skill * (kart.skillBoost ?? 1);
}
