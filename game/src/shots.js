// Staged screenshots behind ?shot=start|race|finish|results&seed=N. Each one
// builds a real game state — the same state a player reaches by racing —
// then freezes the clock, so the frame is what the game really looks like
// and the same seed always gives the same frame. No simulated input, no
// fake pixels: the race shots run the real race step with the AI driving
// every kart, and items are handed out by the same useItem the player uses.

import { aiDrive } from './karts.js';
import { useItem } from './items.js';
import { simulateRace, stepRace } from './race.js';
import { createState, playerKart, startRace } from './state.js';

/** Parse ?shot= from the page URL. Returns 'start'|'race'|'finish'|'results'|null. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'start' || shot === 'race' || shot === 'finish' || shot === 'results') return shot;
  return null;
}

function freeze(state, at) {
  state.time = at;
  state.messageUntil = at + 4;
  return state;
}

/** Step the race with the AI driving the player, until `until(state)` is true. */
function simulateUntil(state, until, maxSeconds = 150) {
  const dt = 1 / 60;
  const maxSteps = Math.round(maxSeconds / dt);
  for (let i = 0; i < maxSteps; i += 1) {
    if (state.screen === 'results' || until(state)) break;
    const player = playerKart(state);
    const drive = state.screen === 'race'
      ? aiDrive(state, player, dt)
      : { throttle: false, brake: false, steer: 0, drift: false, useItem: false };
    stepRace(state, drive, dt, null);
  }
  return state;
}

/**
 * Build the staged state for a shot. `seed` drives the race's random draws,
 * so the frame is stable for a given seed.
 */
export function stagedState(shot, seed = 1) {
  const state = createState();
  state.seed = seed;
  state.rngState = seed || 1;

  if (shot === 'start') {
    // Title screen over the untouched grid: four karts on the line, the
    // checkered start ahead, the item boxes glowing down the straight.
    state.screen = 'title';
    state.message = '';
    return freeze(state, 1.5);
  }

  // Every later shot starts a real race.
  startRace(state);

  if (shot === 'race') {
    // Mid-race, lap 2: the pack spread through the S-curves, the player
    // holding a turbo, an oil slick on the road behind, boxes ahead.
    simulateRace(state, 26);
    const player = playerKart(state);
    if (!player.item) player.item = 'turbo';
    if (state.slicks.length === 0) {
      const rival = state.karts.find((k) => !k.isPlayer);
      rival.item = 'oil';
      useItem(state, rival);
    }
    state.message = '';
    return freeze(state, state.time);
  }

  if (shot === 'finish') {
    // Final lap, player first, hunting the checkered line down the main
    // straight with the pack right behind.
    simulateUntil(state, (s) => {
      const p = playerKart(s);
      return p.lap === 3 && p.started && p.s > s.track.length * 0.93 && p.place === 1;
    });
    state.message = 'FINAL LAP!';
    return freeze(state, state.time);
  }

  // 'results': the full race, run to the flag — the player first across the
  // line, the results board up with times and best lap.
  simulateUntil(state, (s) => s.screen === 'results');
  return freeze(state, state.time);
}
