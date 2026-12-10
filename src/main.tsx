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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
