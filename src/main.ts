import './style.css';
import { GameEngine } from './game/engine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiLayer = document.getElementById('ui-layer') as HTMLElement;
const touchControls = document.getElementById('touch-controls');

const engine = new GameEngine(canvas, uiLayer, touchControls);
engine.start();

// Debug handle (read-only convenience for local testing and automated screenshots).
(window as unknown as { __sketchbook?: GameEngine }).__sketchbook = engine;
