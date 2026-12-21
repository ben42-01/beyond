import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles/app.css'

// paint the theme the window opened with before React renders, then follow changes
document.documentElement.dataset.theme = window.api.initialTheme
window.api.onTheme((t) => (document.documentElement.dataset.theme = t))

createRoot(document.getElementById('root')!).render(<App />)
