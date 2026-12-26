import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { crechesPerto, Mapa, RAIO_PERTO_KM } from '../components/Mapa'
import { FotoCreche, I } from '../components/ui'
import { km } from '../lib/format'
import { AvisoLocal, filtrar, useCreches } from './Inicio'

export default function MapaPage() {
  const { creches, voce, statusLocal, pedirLocal } = useCreches(true)
  const [sel, setSel] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [verTodas, setVerTodas] = useState(false)
  const [centralizar, setCentralizar] = useState(0)
  const nav = useNavigate()

  const perto = voce.real ? crechesPerto(creches, voce) : creches
  const semNenhumaPerto = voce.real && perto.length === 0
  const base = verTodas || !voce.real || semNenhumaPerto ? creches : perto
  const lista = filtrar(base, q)
  const c = creches.find(x => x.id === sel)

  function minhaLocalizacao() {
    setSel(null)
    if (voce.real) { setVerTodas(false); setCentralizar(n => n + 1) } else pedirLocal()
  }

  return (
    <div className="tela tela-mapa">
      <header className="topo" style={{ borderRadius: 0, paddingBottom: 14 }}>
        <label className="busca">
          <I.busca />
          <input className="input" placeholder="Buscar creche ou bairro" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar no mapa" />
        </label>
        <p className="sub pequeno" style={{ marginTop: 8 }}>
          {voce.real && !verTodas && !semNenhumaPerto
            ? `${lista.length} creche${lista.length === 1 ? '' : 's'} a até ${RAIO_PERTO_KM} km de você`
            : `${lista.length} creches`} · toque em um pino para ver detalhes
        </p>
        {voce.real && !semNenhumaPerto && perto.length < creches.length && (
          <div className="escolhas" style={{ marginTop: 10 }}>
            <button className="escolha" aria-pressed={!verTodas} onClick={() => { setVerTodas(false); setSel(null) }}>Perto de mim</button>
            <button className="escolha" aria-pressed={verTodas} onClick={() => { setVerTodas(true); setSel(null) }}>Todas</button>
          </div>
        )}
      </header>

      <div className="mapa-area">
        <Mapa className="mapa-cheio" creches={lista} selecionada={sel} aoSelecionar={setSel} voce={voce} centralizar={centralizar} />


      <div className="mapa-cartao">
        <button className="btn-local" onClick={minhaLocalizacao} disabled={statusLocal === 'buscando'}
          aria-label={voce.real ? 'Centralizar em mim' : 'Usar minha localização'} title={voce.real ? 'Centralizar em mim' : 'Usar minha localização'}>
          {statusLocal === 'buscando' ? <span className="giro mini" /> : <I.alvo />}
        </button>
        {c ? (
          <div className="cartao" style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden', flex: 'none' }}><FotoCreche nome={c.nome} cor={c.cor} url={c.foto_url} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2>{c.nome}</h2>
                <p className="muted">{c.bairro} · {c.cidade}{voce.real && c.distancia_km != null ? ` · ${km(c.distancia_km)}` : ''}</p>
                <span className={'vagas-tag' + (c.vagas ? '' : ' zero')}>{c.vagas ? `${c.vagas} vagas` : 'Lista de espera'}</span>
              </div>
            </div>
            <button className="btn" onClick={() => nav(`/creches/${c.id}`)}>Ver detalhes e pedir vaga</button>
          </div>
        ) : semNenhumaPerto ? (
          <div className="cartao fino" style={{ display: 'grid', gap: 6 }}>
            <strong style={{ color: 'var(--navy)' }}>Ainda não há creches do Creche+ perto de você</strong>
            <p className="muted pequeno">Nenhuma creche cadastrada a até {RAIO_PERTO_KM} km. O mapa mostra a sua região; arraste para ver as outras cidades.</p>
          </div>
        ) : !voce.real ? (
          <div className="cartao fino" style={{ display: 'grid', gap: 8 }}>
            <p className="muted pequeno" style={{ textAlign: 'center' }}>Permita a localização para ver as creches ao seu redor.</p>
            <AvisoLocal status={statusLocal} pedir={pedirLocal} />
          </div>
        ) : (
          <div className="cartao fino muted" style={{ textAlign: 'center' }}>Selecione uma creche no mapa</div>
        )}
      </div>
      </div>
    </div>
  )
}
