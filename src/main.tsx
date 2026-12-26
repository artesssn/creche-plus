import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { registerSW } from 'virtual:pwa-register'

// Quando sai versão nova no site, o app troca sozinho (sem ficar preso na versão guardada)
const atualizar = registerSW({
  immediate: true,
  onNeedRefresh() { atualizar(true) },
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const checar = () => reg.update().catch(() => {})
    setInterval(checar, 30 * 60 * 1000)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checar() })
  }
})

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
