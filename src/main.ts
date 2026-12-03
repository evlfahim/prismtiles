import { APP_NAME } from './app-info'
import { generateLevel, evaluate, type LevelState } from '../packages/core/src/index'
import { render } from './renderer'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <header><h1>${APP_NAME}</h1><p>Light through water-filled prisms.</p></header>
    <main><canvas id="game" aria-label="PrismTiles game board"></canvas></main>
  `
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const level = generateLevel(2026, { difficulty: 2, name: 'Demo' })
  const state: LevelState = {
    level,
    waterLevels: {},
    moves: 0,
    status: 'playing',
    undoStack: [],
    hitTargets: [],
    score: 0,
  }
  evaluate(state)
  render(canvas, state)
}
