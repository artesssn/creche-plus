import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Carregando, Folha, FotoCreche, I, Topo, useToast } from '../components/ui'
import { api } from '../lib/api'
import { idadeMeses } from '../lib/demoApi'
import { faixaIdade, idadeTexto, linkComoChegar, linkFotosMaps, linkStreetView, TURNO } from '../lib/format'

const CHAVE_MAPS = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined
import { useDados } from '../lib/sessao'
import type { Turno } from '../lib/types'

export default function CrechePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { dados: c, erro } = useDados(() => api.creche(id!), [id])
  const { dados: favs, setDados: setFavs } = useDados(() => api.favoritos())
  const { dados: filhos } = useDados(() => api.listarCriancas())
  const { dados: pedidos } = useDados(() => api.minhasSolicitacoes())
  const [pedir, setPedir] = useState(false)

  if (erro) return <div className="tela"><Topo voltar titulo="Creche" /><div className="conteudo"><div className="erro">{erro}</div></div></div>
  if (!c) return <Carregando />

  const fav = favs?.includes(c.id) ?? false
  async function alternarFav() {
    setFavs(fav ? favs!.filter(x => x !== c!.id) : [...(favs ?? []), c!.id])
    await api.alternarFavorito(c!.id, !fav)
    toast(fav ? 'Removida dos favoritos' : 'Adicionada aos favoritos')
  }
  async function conversar() {
    try { const cid = await api.abrirConversa({ crecheId: c!.id }); nav(`/mensagens/${cid}`) }
    catch (e) { toast((e as Error).message) }
  }
  const pedidosAqui = (pedidos ?? []).filter(p => p.creche?.id === c.id && !['recusada', 'cancelada'].includes(p.status))

  return (
    <div className="tela">
      <Topo voltar titulo="Detalhes da creche" direita={
        <button className="icone-btn" onClick={alternarFav} aria-label={fav ? 'Remover dos favoritos' : 'Favoritar'} aria-pressed={fav}>
          {fav ? <I.coracaoCheio /> : <I.coracao />}
        </button>
      } />
      <div className="foto-grande" style={{ marginTop: 16, position: 'relative' }}>
        {c.foto_url ? <FotoCreche nome={c.nome} cor={c.cor} url={c.foto_url} />
          : CHAVE_MAPS && c.lat != null && c.lng != null
            ? <iframe title={`Fachada da ${c.nome} no Street View`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" style={{ border: 0, width: '100%', height: '100%' }}
                src={`https://www.google.com/maps/embed/v1/streetview?key=${CHAVE_MAPS}&location=${c.lat},${c.lng}&fov=80`} allowFullScreen />
            : <>
                <FotoCreche nome={c.nome} cor={c.cor} />
                {c.lat != null && c.lng != null && (
                  <a className="selo-foto" href={linkFotosMaps(c)} target="_blank" rel="noopener noreferrer">📷 Ver fotos reais no Google Maps</a>
                )}
              </>}
      </div>
      <div className="conteudo">
        <div>
          <h2 style={{ fontSize: 22, color: 'var(--navy)' }}>{c.nome}</h2>
          {c.sobre && <p className="muted" style={{ color: 'var(--navy)', marginTop: 4 }}>{c.sobre}</p>}
          {c.id.startsWith('33333333') && <p className="muted pequeno" style={{ color: 'var(--navy)', marginTop: 4 }}>Nome oficial no Censo Escolar (INEP) · código {c.id.slice(-8)}</p>}
        </div>

        <div className="infos">
          <div className="info"><span>Bairro</span><b>{c.bairro}</b></div>
          {c.endereco && <div className="info"><span>Endereço</span><b>{c.endereco}</b></div>}
          <div className="info"><span>Vagas disponíveis</span><b>{c.vagas ? c.vagas : 'Lista de espera'}</b></div>
          {c.diretores.length > 0 && <div className="info"><span>Direção</span><b>{c.diretores.join(', ')}</b></div>}
          {c.horario_manha && <div className="info"><span>Manhã</span><b>{c.horario_manha}</b></div>}
          {c.horario_tarde && <div className="info"><span>Tarde</span><b>{c.horario_tarde}</b></div>}
          {c.telefone && <a className="info" href={`tel:${c.telefone.replace(/\D/g, '')}`}><span>Telefone</span><b>{c.telefone}</b></a>}
          {c.email && <div className="info"><span>E-mail</span><b style={{ wordBreak: 'break-all' }}>{c.email}</b></div>}
        </div>

        <section className="cartao">
          <h2 style={{ marginBottom: 4 }}>Turmas e vagas</h2>
          <p className="muted pequeno">Vagas = capacidade da turma menos as crianças já matriculadas.</p>
          {api.modo === 'demo' && <p className="muted pequeno" style={{ marginTop: 4 }}><b>Demonstração:</b> turmas e vagas são ilustrativas.{c.id.startsWith('33333333') ? ' Nome, endereço, telefone e etapas vêm do Censo Escolar (INEP).' : ''}</p>}
          {c.turmas.map(t => (
            <div key={t.turma_id} className="turma">
              <b>{t.nome} · {TURNO[t.turno]}</b>
              <span className={'vagas-tag' + (t.vagas ? '' : ' zero')}>{t.vagas ? `${t.vagas} vagas` : 'Cheia'}</span>
              <span className="muted pequeno">{faixaIdade(t.idade_min_meses, t.idade_max_meses)} · {t.matriculadas}/{t.capacidade} ocupadas</span>
              <div className="barra"><i className={t.vagas ? '' : 'cheia'} style={{ width: `${Math.min(100, (t.matriculadas / Math.max(t.capacidade, 1)) * 100)}%` }} /></div>
            </div>
          ))}
        </section>

        {pedidosAqui.length > 0 && (
          <div className="aviso azul">
            Você já tem {pedidosAqui.length === 1 ? 'um pedido' : `${pedidosAqui.length} pedidos`} nesta creche. <Link className="link" to="/pedidos">Acompanhar</Link>
          </div>
        )}

        {c.lat != null && c.lng != null && (
          <div className="botoes">
            <a className="btn claro mini" href={linkComoChegar(c.lat, c.lng)} target="_blank" rel="noopener noreferrer"><I.local />Como chegar</a>
            <a className="btn claro mini" href={linkStreetView(c.lat, c.lng)} target="_blank" rel="noopener noreferrer" title="Pode ficar preto em navegadores embutidos; no celular e no Chrome funciona">🧭 Street View</a>
          </div>
        )}

        <div className="botoes">
          <button className="btn claro" onClick={conversar}><I.chat />Conversar</button>
          <button className="btn" onClick={() => setPedir(true)}>Solicitar vaga</button>
        </div>
      </div>

      <Folha aberta={pedir} fechar={() => setPedir(false)} titulo={`Pedir vaga na ${c.nome}`}>
        {filhos && filhos.length === 0 ? (
          <div className="form">
            <p className="muted">Antes de pedir a vaga, cadastre a criança.</p>
            <button className="btn" onClick={() => nav('/filhos/novo?volta=' + encodeURIComponent(`/creches/${c.id}`))}>Cadastrar filho(a)</button>
          </div>
        ) : (
          <FormPedido crecheId={c.id} turmas={c.turmas} filhos={filhos ?? []} aoEnviar={() => { setPedir(false); toast('Pedido enviado! A creche vai responder por aqui.'); nav('/pedidos') }} />
        )}
      </Folha>
    </div>
  )
}

function FormPedido({ crecheId, turmas, filhos, aoEnviar }: {
  crecheId: string
  turmas: { nome: string; turno: Turno; idade_min_meses: number; idade_max_meses: number; vagas: number }[]
  filhos: { id: string; nome: string; data_nascimento: string }[]
  aoEnviar: () => void
}) {
  const [crianca, setCrianca] = useState(filhos[0]?.id ?? '')
  const [turno, setTurno] = useState<Turno>('manha')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const f = filhos.find(x => x.id === crianca)
  const meses = f ? idadeMeses(f.data_nascimento) : 0
  const compativeis = turmas.filter(t => meses >= t.idade_min_meses && meses <= t.idade_max_meses)
  const turnos = [...new Set(compativeis.map(t => t.turno))]
  const vagasTurno = compativeis.filter(t => t.turno === turno).reduce((s, t) => s + t.vagas, 0)

  async function enviar() {
    setErro(null); setOcupado(true)
    try { await api.solicitarVaga({ crianca_id: crianca, creche_id: crecheId, turno_preferido: turno, observacao: obs.trim() }); aoEnviar() }
    catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <div className="form">
      <div className="campo"><span>Para quem é a vaga?</span>
        <div className="escolhas">
          {filhos.map(x => <button key={x.id} type="button" className="escolha" aria-pressed={x.id === crianca} onClick={() => setCrianca(x.id)}>{x.nome.split(' ')[0]} · {idadeTexto(x.data_nascimento)}</button>)}
        </div>
      </div>
      {f && (compativeis.length === 0
        ? <div className="aviso">Esta creche não tem turma para a idade de {f.nome.split(' ')[0]} ({idadeTexto(f.data_nascimento)}). Você ainda pode enviar o pedido e conversar com a direção.</div>
        : <p className="muted pequeno">Turma indicada pela idade: <b>{[...new Set(compativeis.map(t => t.nome))].join(' ou ')}</b></p>)}
      <div className="campo"><span>Turno preferido</span>
        <div className="escolhas">
          {(['manha', 'tarde', 'integral'] as Turno[]).map(t => (
            <button key={t} type="button" className="escolha" aria-pressed={t === turno} onClick={() => setTurno(t)}>
              {TURNO[t]}{turnos.length > 0 && !turnos.includes(t) ? ' (sem turma)' : ''}
            </button>
          ))}
        </div>
        {compativeis.length > 0 && turnos.includes(turno) && (
          <small>{vagasTurno ? `${vagasTurno} vaga(s) livre(s) nesse turno agora.` : 'Turno cheio no momento — o pedido pode entrar na lista de espera.'}</small>
        )}
      </div>
      <label className="campo"><span>Recado para a creche (opcional)</span>
        <textarea className="input" maxLength={500} placeholder="Ex.: trabalho à tarde, prefiro a manhã." value={obs} onChange={e => setObs(e.target.value)} />
      </label>
      <p className="muted pequeno">Pedir vaga não é matrícula. A creche analisa e responde por aqui, e você acompanha cada etapa.</p>
      {erro && <div className="erro">{erro}</div>}
      <button className="btn" disabled={!crianca || ocupado} onClick={enviar}>{ocupado ? 'Enviando…' : 'Enviar pedido'}</button>
    </div>
  )
}
