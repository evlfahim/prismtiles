import { APP_NAME } from './app-info'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `<h1>${APP_NAME}</h1><p>Light through water-filled prisms.</p>`
}
