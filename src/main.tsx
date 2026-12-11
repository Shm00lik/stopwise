import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/fredoka/400.css'
import '@fontsource/fredoka/500.css'
import '@fontsource/fredoka/600.css'
import './index.css'
import App from './App.tsx'
import { savePlaces } from './core/store'
import { samplePlaces } from './samplePlaces'

// Phone-testing builds only: start with example places, as if added by hand. Never touches places already saved.
if (import.meta.env.VITE_SAMPLE_PLACES && localStorage.getItem('stopwise.places') == null) savePlaces(samplePlaces)

// Draw the first screen only once Fredoka is ready (from the service worker cache, a few ms), so the system font never flashes.
// Capped at 1 s so a missing font can't keep the app blank.
const fontsReady = Promise.all(['400', '500', '600'].map((w) => document.fonts.load(`${w} 1em Fredoka`, 'אa')))
Promise.race([fontsReady, new Promise((ok) => setTimeout(ok, 1000))])
  .catch(() => {})
  .then(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
