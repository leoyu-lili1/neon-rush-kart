// Starlight Loop: the track itself. A closed Catmull-Rom spline through the
// control points is sampled into a polyline; every kart's place in the race
// is its distance along that polyline, which is how laps, positions and the
// minimap are all measured.

import { ROAD_HALF, SHORTCUT_A, SHORTCUT_B, SHORTCUT_HALF, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/** Sample the closed spline into a dense polyline with cumulative lengths. */
export function buildTrack(samplesPerSpan = 32) {
  const n = TRACK_POINTS.length;
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let j = 0; j < samplesPerSpan; j += 1) {
      pts.push(catmullRom(p0, p1, p2, p3, j / samplesPerSpan));
    }
  }
  const cum = [0];
  for (let i = 1; i <= pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { points: pts, cum, length: cum[pts.length] };
}

function nearestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { dist: Math.hypot(px - x, py - y), x, y, t };
}

/**
 * Find where a kart is relative to the track: the nearest polyline segment,
 * the distance along the track `s`, the signed lateral offset, and the
 * heading of the road there. Also reports the dirt shortcut corridor.
 */
export function locateKart(track, x, y) {
  const pts = track.points;
  let best = null;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const hit = nearestOnSegment(x, y, a[0], a[1], b[0], b[1]);
    if (best === null || hit.dist < best.dist) {
      best = { ...hit, seg: i };
    }
  }
  const a = pts[best.seg];
  const b = pts[(best.seg + 1) % pts.length];
  const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const s = (track.cum[best.seg] + segLen * best.t) % track.length;
  const roadAngle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  // Signed lateral offset: positive to the left of the direction of travel.
  const cross = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const lateral = (cross / Math.max(segLen, 0.001)) * -1;
  const shortcut = nearestOnSegment(x, y, SHORTCUT_A[0], SHORTCUT_A[1], SHORTCUT_B[0], SHORTCUT_B[1]);
  return {
    s,
    dist: best.dist,
    x: best.x,
    y: best.y,
    lateral,
    roadAngle,
    onRoad: best.dist <= ROAD_HALF,
    onShortcut: shortcut.dist <= SHORTCUT_HALF,
    shortcutDist: shortcut.dist,
  };
}

/** A point on the centreline at distance `s` along the track, plus heading. */
export function pointAt(track, s) {
  const len = track.length;
  let t = ((s % len) + len) % len;
  const pts = track.points;
  let lo = 0;
  let hi = track.cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= t) lo = mid; else hi = mid;
  }
  const a = pts[lo % pts.length];
  const b = pts[(lo + 1) % pts.length];
  const segLen = track.cum[lo + 1] - track.cum[lo];
  const f = segLen === 0 ? 0 : (t - track.cum[lo]) / segLen;
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
  };
}

/** How sharply the road turns ahead of `s` (0 = straight, 1 = hairpin). */
export function curvatureAhead(track, s, ahead = 260) {
  const a1 = pointAt(track, s).angle;
  const a2 = pointAt(track, s + ahead).angle;
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d) / Math.PI;
}
