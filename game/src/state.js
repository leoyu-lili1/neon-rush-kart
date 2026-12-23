// Race state: the one object the loop, the renderer and the screenshots all
// read. Screens: title -> countdown -> racing -> results. Laps, positions,
// lap times and the finish are all derived here from each kart's progress.

import { COUNTDOWN_S, ITEM_BOX_FRACTIONS, RACERS, TOTAL_LAPS } from './config.js';
import { buildTrack, pointAt } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';

export function createKart(def, index, track) {
  // Grid: two columns just behind the start line, player at the back so the
  // race is a fight forward.
  const row = Math.floor(index / 2);
  const col = index % 2;
  const s = track.length - 90 - row * 70;
  const spot = pointAt(track, s);
  const side = col === 0 ? -38 : 38;
  const nx = Math.cos(spot.angle + Math.PI / 2);
  const ny = Math.sin(spot.angle + Math.PI / 2);
  return {
    id: def.id,
    name: def.name,
    color: def.color,
    dark: def.dark,
    skill: def.skill,
    isPlayer: def.isPlayer,
    x: spot.x + nx * side,
    y: spot.y + ny * side,
    angle: spot.angle,
    speed: 0,
    s,
    lap: 1,
    started: false,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    totalProgress: s,
    finished: false,
    finishTime: null,
    place: index + 1,
    item: null,
    itemTimer: 0,
    boostTimer: 0,
    shield: false,
    spinTimer: 0,
    driftTimer: 0,
    drifting: false,
    driftDir: 0,
    offroad: false,
    aiTarget: 0,
    aiUseAt: 0,
    spinAngle: 0,
    trail: [],
  };
}

export function createState() {
  const track = buildTrack();
  const state = {
    track,
    screen: SCREEN_TITLE,
    time: 0,
    raceTime: 0,
    countdown: COUNTDOWN_S,
    countdownShown: 3,
    karts: RACERS.map((def, i) => createKart(def, i, track)),
    boxes: [],
    slicks: [],
    particles: [],
    popups: [],
    message: '',
    messageUntil: 0,
    winner: null,
    best: 0,
    muted: false,
    seed: 1,
    rngState: 1,
    flash: 0,
  };
  resetBoxes(state);
  return state;
}

/** Place the item boxes on the racing line, one per fraction. */
export function resetBoxes(state) {
  state.boxes = ITEM_BOX_FRACTIONS.map((fraction) => {
    const spot = pointAt(state.track, fraction * state.track.length);
    return { s: fraction * state.track.length, x: spot.x, y: spot.y, active: true, respawnAt: 0, spin: fraction * 6 };
  });
}

/** Deterministic random in [0, 1) so staged shots are reproducible. */
export function rng(state) {
  let t = state.rngState >>> 0;
  t = (t + 0x6d2b79f5) >>> 0;
  let z = t;
  z = Math.imul(z ^ (z >>> 15), z | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  const out = ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  state.rngState = t;
  return out;
}

export function playerKart(state) {
  return state.karts.find((k) => k.isPlayer);
}

/** Rank karts by total progress; ties break by lap, then by `s`. */
export function rankKarts(state) {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    return b.totalProgress - a.totalProgress;
  });
  order.forEach((k, i) => { k.place = i + 1; });
  return order;
}

/** Crossed the start line forward: close the lap, open the next one. */
export function crossStartLine(state, kart, now) {
  if (kart.lap > TOTAL_LAPS) return;
  const lapTime = now - kart.lapStart;
  kart.lapTimes.push(lapTime);
  if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
  kart.lap += 1;
  kart.lapStart = now;
  if (kart.lap > TOTAL_LAPS) {
    kart.finished = true;
    kart.finishTime = now;
  }
}

export function startRace(state) {
  state.screen = SCREEN_COUNTDOWN;
  state.countdown = COUNTDOWN_S;
  state.countdownShown = 3;
  state.raceTime = 0;
  state.message = '';
}

export function resetRace(state) {
  const keepBest = state.best;
  const keepMuted = state.muted;
  const fresh = createState();
  fresh.best = keepBest;
  fresh.muted = keepMuted;
  fresh.seed = state.seed;
  fresh.rngState = state.seed || 1;
  Object.assign(state, fresh);
  state.screen = SCREEN_TITLE;
}

export function showMessage(state, text, seconds = 2.5) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

export function placeWord(place) {
  return ['1st', '2nd', '3rd', '4th'][place - 1] ?? `${place}th`;
}
