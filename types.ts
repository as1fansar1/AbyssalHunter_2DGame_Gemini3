export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
}

export enum EntityType {
  PLAYER = 'PLAYER',
  SHARK = 'SHARK',
  TURTLE = 'TURTLE',
  MISSILE = 'MISSILE',
  BUBBLE = 'BUBBLE',
  EXPLOSION = 'EXPLOSION'
}

export interface Vector {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  type: EntityType;
  position: Vector;
  velocity: Vector;
  width: number;
  height: number;
  active: boolean;
  rotation?: number;
  frame?: number; // For animation
  health?: number;
}

export interface Particle extends Entity {
  life: number;
  maxLife: number;
  color: string;
}

export interface GameStats {
  score: number;
  sharksKilled: number;
  turtlesSaved: number; // Turtles avoided
  survivalTime: number; // Seconds
}