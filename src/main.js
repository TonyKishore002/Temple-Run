import { Game } from './core/Game.js';

window.addEventListener('DOMContentLoaded', () => {
  // Initialize Master Game Engine
  const game = new Game();
  window.__GAME__ = game; // Exposed for debugging / testing
});
