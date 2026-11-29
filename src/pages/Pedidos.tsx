import { Link, useNavigate, useParams } from 'react-router-dom'
import { Carregando, FotoCreche, I, StatusTag, Topo, Trilha, useToast, Vazio } from '../components/ui'
import { api } from '../lib/api'
import { dataHora, quando, STATUS, TURNO } from '../lib/format'
import { useDados } from '../lib/sessao'
import type { Solicitacao } from '../lib/types'

export function Pedidos() {
  const { dados } = useDados(() => api.minhasSolicitacoes())
  const nav = useNavigate()
  const ativos = (dados ?? []).filter(p => !['recusada', 'cancelada'].includes(p.status))
  const fechados = (dados ?? []).filter(p => ['recusada', 'cancelada'].includes(p.status))
  return (
    <div className="tela">
      <Topo titulo="Acompanhamento" sub="Seus pedidos de vaga" />
      <div className="conteudo">
        {!dados ? <Carregando /> : dados.length === 0
          ? <Vazio texto="Você ainda não pediu nenhuma vaga."><button className="btn auto" onClick={() => nav('/')}>Encontrar creches</button></Vazio>
          : <>
              <div className="lista">{ativos.map(p => <CartaoPedido key={p.id} p={p} />)}</div>
              {fechados.length > 0 && <>
                <div className="secao-titulo">Encerrados</div>
                <div className="lista">{fechados.map(p => <CartaoPedido key={p.id} p={p} />)}</div>
              </>}
            </>}
      </div>
    </div>
  )
}

function CartaoPedido({ p }: { p: Solicitacao }) {
  return (
    <Link to={`/pedidos/${p.id}`} className="cartao fino" style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ width: 48, height: 48, borderRadius: 10, overflow: 'hidden', flex: 'none' }}><FotoCreche nome={p.creche!.nome} cor={p.creche!.cor} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ color: 'var(--navy)' }}>{p.crianca.nome}</strong>
          <p className="muted pequeno">{p.creche!.nome} · {TURNO[p.turno_preferido]}</p>
        </div>
        <StatusTag status={p.status} />
      </div>
      <Trilha status={p.status} />
      <p className="muted pequeno">
        {p.status === 'lista_espera' && p.posicao_fila ? `${p.posicao_fila}º na fila · ` : ''}Atualizado há {quando(p.atualizado_em)}
      </p>
    </Link>
  )
}

export function PedidoDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { dados } = useDados(() => api.minhasSolicitacoes())
  if (!dados) return <Carregando />
  const p = dados.find(x => x.id === id)
  if (!p) return <div className="tela"><Topo voltar titulo="Pedido" /><div className="conteudo"><Vazio texto="Pedido não encontrado." /></div></div>
  const s = STATUS[p.status]
  const podeCancelar = !['matriculada', 'recusada', 'cancelada'].includes(p.status)

  async function cancelar() {
    if (!confirm('Cancelar este pedido de vaga? A creche será avisada.')) return
    try { await api.cancelarSolicitacao(p!.id); toast('Pedido cancelado') } catch (e) { toast((e as Error).message) }
  }
  async function conversar() {
    const cid = await api.abrirConversa({ crecheId: p!.creche!.id }); nav(`/mensagens/${cid}`)
  }

  return (
    <div className="tela">
      <Topo voltar titulo={p.crianca.nome} sub={p.creche!.nome} />
      <div className="conteudo">
        <div className="cartao" style={{ display: 'grid', gap: 10 }}>
          <StatusTag status={p.status} />
          <p style={{ fontWeight: 600, color: 'var(--navy)' }}>{s.explica}</p>
          {p.status === 'lista_espera' && p.posicao_fila && <p className="muted">Posição atual na fila: <b>{p.posicao_fila}º</b>. Ela pode mudar conforme as vagas abrem.</p>}
          {p.ultima_nota && <div className="aviso azul"><b>Recado da creche:</b> {p.ultima_nota}</div>}
          <Trilha status={p.status} />
          <div className="infos" style={{ marginTop: 4 }}>
            <div className="info"><span>Turno pedido</span><b>{TURNO[p.turno_preferido]}</b></div>
            {p.turma && <div className="info"><span>Turma</span><b>{p.turma.nome} · {TURNO[p.turma.turno]}</b></div>}
            <div className="info"><span>Enviado em</span><b>{dataHora(p.criado_em)}</b></div>
          </div>
        </div>

        <div className="cartao">
          <h2 style={{ marginBottom: 12 }}>Histórico</h2>
          <div className="linha-tempo">
            {p.eventos.map((e, i) => (
              <div key={i} className="evento" style={{ color: STATUS[e.status].cor === '#FFFFFF' ? STATUS[e.status].fundo : STATUS[e.status].cor }}>
                <span className="ponto" style={{ background: 'currentColor' }} />
                <div style={{ color: 'var(--tinta)' }}>
                  <b>{STATUS[e.status].rotulo}</b> <span className="muted pequeno">· {dataHora(e.criado_em)}</span>
                  {e.nota && <p>{e.nota}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <button className="btn" onClick={conversar}><I.chat />Conversar com a creche</button>
        {podeCancelar && <button className="btn perigo" onClick={cancelar}>Cancelar pedido</button>}
      </div>
    </div>
  )
}
