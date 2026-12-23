// The race step: one fixed tick of the live race, shared by the real loop
// in main.js and by the staged screenshot builder in shots.js, so a staged
// frame is a frame the game itself produced. Countdown, driving, items,
// spins, lap messages and the finish all happen here.

import { AI, TOTAL_LAPS } from './config.js';
import { aiDrive, aiTopSpeed, updateKart } from './karts.js';
import { ageSlicks, checkBoxPickups, checkSlicks, emitTrail, respawnBoxes, updateParticles, useItem } from './items.js';
import { playerKart, rankKarts, showMessage } from './state.js';

/**
 * Advance the race by `dt` seconds. `drive` is the player's input for this
 * tick ({ throttle, brake, steer, drift, useItem }); `audio` may be null
 * (staged shots run silent). Returns an event name when something audible
 * happened, or null.
 */
export function stepRace(state, drive, dt, audio) {
  state.time += dt;

  if (state.screen === 'countdown') {
    const shown = Math.ceil(state.countdown);
    state.countdown -= dt;
    if (state.countdown > 0 && shown !== Math.ceil(state.countdown) && audio) audio.count(false);
    if (state.countdown <= 0) {
      state.screen = 'race';
      state.countdown = 0;
      if (audio) audio.count(true);
      showMessage(state, 'GO!', 1.2);
    }
    return null;
  }
  if (state.screen !== 'race') return null;

  state.raceTime += dt;
  const player = playerKart(state);
  let event = null;

  if (drive.useItem) {
    const ev = useItem(state, player);
    if (ev === 'turbo' && audio) audio.boost();
    if (ev === 'oil' && audio) audio.click();
    if (ev === 'shield' && audio) audio.blocked();
    if (ev) event = ev;
  }
  updateKart(state, player, drive, dt);

  for (const kart of state.karts) {
    if (kart.isPlayer) continue;
    const ai = aiDrive(state, kart, dt);
    ai.topSpeed = aiTopSpeed(kart);
    if (ai.useItem) {
      const ev = useItem(state, kart);
      if (ev === 'turbo') event = 'ai-turbo';
    }
    updateKart(state, kart, ai, dt);
  }

  for (const kart of state.karts) {
    const got = checkBoxPickups(state, kart);
    if (got) {
      if (kart.isPlayer && audio) audio.pickup();
      if (!kart.isPlayer) kart.aiUseAt = state.time + AI.itemUseDelay;
    }
    const hit = checkSlicks(state, kart);
    if (hit === 'spun' && kart.isPlayer && audio) audio.spin();
    if (hit === 'blocked' && kart.isPlayer && audio) audio.blocked();
    if (hit) event = hit;
  }

  respawnBoxes(state);
  ageSlicks(state);
  for (const kart of state.karts) emitTrail(state, kart, dt);
  updateParticles(state, dt);
  rankKarts(state);

  if (player.lap === TOTAL_LAPS && player.started && !player.finalLapShown) {
    player.finalLapShown = true;
    showMessage(state, 'FINAL LAP!', 2.5);
  }

  if (player.finished && state.screen === 'race') {
    state.screen = 'results';
    state.winner = player;
    if (audio) audio.finish();
    event = 'finish';
  }
  return event;
}

/** Run the race headlessly for `seconds`, driving every kart with the AI. */
export function simulateRace(state, seconds, dt = 1 / 60) {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen === 'results') break;
    const player = playerKart(state);
    const drive = state.screen === 'race' ? aiDrive(state, player, dt) : { throttle: false, brake: false, steer: 0, drift: false, useItem: false };
    stepRace(state, drive, dt, null);
  }
  return state;
}
