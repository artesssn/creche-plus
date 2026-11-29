import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLocalizacao } from '../components/Mapa'
import { BotaoAvisos, FotoCreche, I, StatusTag, Trilha } from '../components/ui'
import { api } from '../lib/api'
import { distanciaKm, km } from '../lib/format'
import { useDados, useSessao } from '../lib/sessao'
import type { Creche } from '../lib/types'

export function useCreches() {
  const voce = useLocalizacao()
  const { dados, erro } = useDados(() => api.listarCreches())
  const creches = useMemo(() => (dados ?? []).map(c => ({
    ...c, distancia_km: c.lat != null && c.lng != null ? distanciaKm(voce, { lat: c.lat, lng: c.lng! }) : null
  })).sort((a, b) => (a.distancia_km ?? 99) - (b.distancia_km ?? 99)), [dados, voce])
  return { creches, carregado: !!dados, erro, voce }
}

export function filtrar(creches: Creche[], q: string) {
  const t = q.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  if (!t) return creches
  return creches.filter(c => (c.nome + ' ' + c.bairro).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').includes(t))
}

export default function Inicio() {
  const { perfil, naoLidas } = useSessao()
  const nav = useNavigate()
  const { creches, carregado, voce } = useCreches()
  const { dados: filhos } = useDados(() => api.listarCriancas())
  const { dados: pedidos } = useDados(() => api.minhasSolicitacoes())
  const { dados: favs } = useDados(() => api.favoritos())
  const [q, setQ] = useState('')
  const [soFav, setSoFav] = useState(false)

  const lista = filtrar(soFav ? creches.filter(c => favs?.includes(c.id)) : creches, q)
  const ativos = (pedidos ?? []).filter(p => !['recusada', 'cancelada'].includes(p.status)).slice(0, 2)
  const primeiroNome = perfil?.nome.split(' ')[0]

  return (
    <div className="tela">
      <header className="topo alto">
        <div className="linha">
          <div className="marca" style={{ flex: 1 }}><img src={import.meta.env.BASE_URL + 'mascote.png'} alt="" />Creche+</div>
          <BotaoAvisos />
        </div>
        <p className="sub" style={{ margin: '12px 0 12px', fontSize: 16 }}>Olá{primeiroNome ? `, ${primeiroNome}` : ''}! Vamos encontrar uma creche?</p>
        <label className="busca">
          <I.busca />
          <input className="input" placeholder="Buscar creche ou bairro" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar creche ou bairro" />
        </label>
        <div className="atalhos">
          <button className="atalho" aria-pressed={soFav} onClick={() => setSoFav(!soFav)} style={soFav ? { background: '#fff', color: 'var(--azul)' } : undefined}>
            <I.coracao />Favoritos
          </button>
          <Link className="atalho" to="/filhos"><I.filhos />Filhos</Link>
          <Link className="atalho" to="/mensagens"><I.chat />Chat{naoLidas.mensagens > 0 && <span className="bolinha">{naoLidas.mensagens}</span>}</Link>
        </div>
      </header>

      <div className="conteudo">
        {filhos && filhos.length === 0 && (
          <Link to="/filhos/novo" className="cartao" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <img src={import.meta.env.BASE_URL + 'mascote.png'} alt="" style={{ height: 52 }} />
            <div style={{ flex: 1 }}><h2>Cadastre seu filho(a)</h2><p className="muted">É o primeiro passo para pedir uma vaga.</p></div>
            <I.chev className="chev" />
          </Link>
        )}

        {ativos.length > 0 && !q && (
          <section className="lista" aria-label="Pedidos em andamento">
            <div className="secao-titulo">Meus pedidos <Link to="/pedidos">Ver todos</Link></div>
            {ativos.map(p => (
              <Link key={p.id} to={`/pedidos/${p.id}`} className="cartao fino" style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <strong style={{ color: 'var(--navy)' }}>{p.crianca.nome.split(' ')[0]} · {p.creche?.nome}</strong>
                  <StatusTag status={p.status} />
                </div>
                <Trilha status={p.status} />
              </Link>
            ))}
          </section>
        )}

        <section>
          <div className="secao-titulo" style={{ marginBottom: 12 }}>
            {q ? `Resultados (${lista.length})` : soFav ? 'Suas favoritas' : 'Creches por perto'}
            <Link to="/mapa">Ver no mapa</Link>
          </div>
          {!voce.real && !q && <p className="muted pequeno" style={{ marginTop: -6, marginBottom: 10, color: 'var(--navy)' }}>Permita a localização para ver as distâncias a partir de onde você está.</p>}
          {carregado && lista.length === 0 && <div className="cartao vazio">{soFav ? 'Você ainda não favoritou nenhuma creche.' : 'Nenhuma creche encontrada.'}</div>}
          <div className="grade">
            {lista.map(c => (
              <button key={c.id} className="grade-item" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => nav(`/creches/${c.id}`)}>
                <div className="foto"><FotoCreche nome={c.nome} cor={c.cor} url={c.foto_url} /></div>
                <span>{c.nome.replace(/^Creche /, '')}</span>
                <small>{c.bairro}{c.distancia_km != null && voce.real ? ` · ${km(c.distancia_km)}` : ''}</small>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
