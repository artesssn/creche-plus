import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mapa } from '../components/Mapa'
import { FotoCreche, I } from '../components/ui'
import { km } from '../lib/format'
import { filtrar, useCreches } from './Inicio'

export default function MapaPage() {
  const { creches, voce } = useCreches()
  const [sel, setSel] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const lista = filtrar(creches, q)
  const c = creches.find(x => x.id === sel)

  return (
    <div className="tela">
      <header className="topo" style={{ borderRadius: 0, paddingBottom: 14 }}>
        <label className="busca">
          <I.busca />
          <input className="input" placeholder="Buscar creche ou bairro" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar no mapa" />
        </label>
        <p className="sub pequeno" style={{ marginTop: 8 }}>{lista.length} creches · toque em um pino para ver detalhes</p>
      </header>
      <Mapa className="mapa-cheio" creches={lista} selecionada={sel} aoSelecionar={setSel} voce={voce} />
      <div className="conteudo" style={{ marginTop: -70, position: 'relative', zIndex: 2 }}>
        {c ? (
          <div className="cartao" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden', flex: 'none' }}><FotoCreche nome={c.nome} cor={c.cor} url={c.foto_url} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2>{c.nome}</h2>
                <p className="muted">{c.bairro}{voce.real && c.distancia_km != null ? ` · ${km(c.distancia_km)}` : ''}</p>
                <span className={'vagas-tag' + (c.vagas ? '' : ' zero')}>{c.vagas ? `${c.vagas} vagas` : 'Lista de espera'}</span>
              </div>
            </div>
            <button className="btn" onClick={() => nav(`/creches/${c.id}`)}>Ver detalhes e pedir vaga</button>
          </div>
        ) : (
          <div className="cartao fino muted" style={{ textAlign: 'center' }}>Selecione uma creche no mapa</div>
        )}
      </div>
    </div>
  )
}
