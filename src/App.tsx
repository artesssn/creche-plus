import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Carregando, Nav, ToastProvider } from './components/ui'
import { api } from './lib/api'
import { reiniciarDemo } from './lib/demoApi'
import { SessaoProvider, useSessao } from './lib/sessao'
import CrechePage from './pages/CrechePage'
import Entrar from './pages/Entrar'
import { FilhoForm, Filhos } from './pages/Filhos'
import Inicio from './pages/Inicio'
import MapaPage from './pages/MapaPage'
import { Avisos, Chat, Mensagens } from './pages/Mensagens'
import { PedidoDetalhe, Pedidos } from './pages/Pedidos'
import Perfil from './pages/Perfil'
import { Painel, PedidoCreche } from './pages/creche/Painel'
import { PerfilCreche, Turmas } from './pages/creche/Turmas'

function Rotas() {
  const { perfil, carregando } = useSessao()
  const loc = useLocation()
  if (carregando) return <Carregando />
  if (!perfil) return <Entrar />
  const semNav = /^\/mensagens\/.+/.test(loc.pathname)

  return (
    <>
      {perfil.papel === 'diretor' ? (
        <Routes>
          <Route path="/creche" element={<Painel />} />
          <Route path="/creche/pedidos/:id" element={<PedidoCreche />} />
          <Route path="/creche/turmas" element={<Turmas />} />
          <Route path="/creche/perfil" element={<PerfilCreche />} />
          <Route path="/mensagens" element={<Mensagens />} />
          <Route path="/mensagens/:id" element={<Chat />} />
          <Route path="/avisos" element={<Avisos />} />
          <Route path="*" element={<Navigate to="/creche" replace />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/mapa" element={<MapaPage />} />
          <Route path="/creches/:id" element={<CrechePage />} />
          <Route path="/filhos" element={<Filhos />} />
          <Route path="/filhos/novo" element={<FilhoForm />} />
          <Route path="/filhos/:id" element={<FilhoForm />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/pedidos/:id" element={<PedidoDetalhe />} />
          <Route path="/mensagens" element={<Mensagens />} />
          <Route path="/mensagens/:id" element={<Chat />} />
          <Route path="/avisos" element={<Avisos />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      {!semNav && <Nav />}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <SessaoProvider>
        <ToastProvider>
          <div className="app">
            {api.modo === 'demo' && (
              <div className="faixa-demo">Demonstração · dados ficam só neste navegador · <button onClick={() => confirm('Apagar os dados da demonstração?') && reiniciarDemo()}>reiniciar</button></div>
            )}
            <Rotas />
          </div>
        </ToastProvider>
      </SessaoProvider>
    </BrowserRouter>
  )
}
