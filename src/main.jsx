import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { StoreProvider } from './state/store.jsx'
import App from './App.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'
import { implicitAuthCallbackUrl } from './lib/authRedirect.js'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/fraunces/latin-400.css'
import '@fontsource/fraunces/latin-500.css'
import '@fontsource/fraunces/latin-600.css'
import './styles/global.css'
import './styles/maisie.css'

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('native-app')
}

// Supabase may fall back to the configured Site URL when a requested redirect
// is not allow-listed. Normalize that valid implicit-flow response before the
// router renders so the callback can establish the session and clear the hash.
const implicitCallbackUrl = implicitAuthCallbackUrl(window.location)
if (implicitCallbackUrl) window.history.replaceState(null, '', implicitCallbackUrl)

// Local QA only: load a repeatable care-signal scenario before the store reads
// device data. Vite removes this branch from production builds.
if (import.meta.env.DEV) {
  const { applyDevelopmentQaSeed } = await import('./lib/qaSeed.js')
  applyDevelopmentQaSeed(window.location, window.history, window.localStorage)
}

// Hash-based routing for single-file/static hosts that can't rewrite URLs
// (build with VITE_ROUTER=hash). Normal deploys keep clean BrowserRouter URLs.
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <Router>
        <StoreProvider>
          <App />
        </StoreProvider>
      </Router>
    </AppErrorBoundary>
  </React.StrictMode>,
)
