import { AmbientAudio } from './audio/AmbientAudio.js';
import { UiController } from './ui/UiController.js';
import { GameEngine } from './engine/GameEngine.js';

const canvas = document.getElementById('scene-canvas');
const audio = new AmbientAudio();
const ui = new UiController(audio);
const engine = new GameEngine(canvas, audio, ui);

ui.bindEngineActions({
  onStart: () => engine.startExperience(),
  onToggleInventory: (force) => engine.toggleInventory(force),
  onClickPrompt: () => engine.jumpToInteractableOrDoor(),
  onOpenQuickSlot: (relicId) => engine.toggleInventory(true, relicId),
});

// Expose clean debug hook on window for testing & live inspection
window.__CANTANGJIN__ = { engine, ui, audio };

engine.startLoop();
