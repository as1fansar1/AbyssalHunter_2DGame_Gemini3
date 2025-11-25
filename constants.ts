export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

export const PLAYER_SPEED = 5;
export const MISSILE_SPEED = 8;
export const SHARK_SPEED_MIN = 2;
export const SHARK_SPEED_MAX = 5;
export const TURTLE_SPEED = 1.5;

export const SPAWN_RATE_SHARK = 0.015; // Probability per frame
export const SPAWN_RATE_TURTLE = 0.005;

export const COLORS = {
  WATER_BG_TOP: '#1e3a8a', // blue-900
  WATER_BG_BOTTOM: '#0f172a', // slate-900
  SUBMARINE: '#facc15', // yellow-400
  SUBMARINE_DETAIL: '#ca8a04', // yellow-600
  SHARK: '#94a3b8', // slate-400
  SHARK_FIN: '#64748b', // slate-500
  TURTLE_SHELL: '#15803d', // green-700
  TURTLE_BODY: '#4ade80', // green-400
  MISSILE: '#ef4444', // red-500
  EXPLOSION: '#f97316', // orange-500
};

export const KEYS = {
  UP: 'ArrowUp',
  DOWN: 'ArrowDown',
  LEFT: 'ArrowLeft',
  RIGHT: 'ArrowRight',
  SPACE: ' ',
};