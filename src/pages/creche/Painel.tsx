import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar, BotaoAvisos, Carregando, Folha, I, StatusTag, Topo, useToast, Vazio } from '../../components/ui'
import { api } from '../../lib/api'
import { dataHora, idadeTexto, quando, STATUS, TURNO } from '../../lib/format'
import { useDados, useSessao } from '../../lib/sessao'
import type { Solicitacao, Status } from '../../lib/types'

const GRUPOS: { chave: string; rotulo: string; status: Status[] }[] = [
  { chave: 'novos', rotulo: 'Novos', status: ['enviada'] },
  { chave: 'andamento', rotulo: 'Em andamento', status: ['em_analise', 'vaga_ofertada'] },
  { chave: 'espera', rotulo: 'Lista de espera', status: ['lista_espera'] },
  { chave: 'fechados', rotulo: 'Concluídos', status: ['matriculada', 'recusada', 'cancelada'] }
]

export function Painel() {
  const { perfil } = useSessao()
  const { dados: pedidos } = useDados(() => api.pedidosDaCreche())
  const { dados: creche } = useDados(() => api.creche(perfil!.creche_id!), [perfil?.creche_id])
  const [aba, setAba] = useState('novos')
  const nav = useNavigate()

  const conta = (s: Status[]) => (pedidos ?? []).filter(p => s.includes(p.status)).length
  const grupo = GRUPOS.find(g => g.chave === aba)!
  const lista = (pedidos ?? []).filter(p => grupo.status.includes(p.status))

  return (
    <div className="tela">
      <header className="topo alto">
        <div className="linha">
          <div className="marca" style={{ flex: 1 }}><img src={import.meta.env.BASE_URL + 'mascote.png'} alt="" />Creche+</div>
          <BotaoAvisos />
        </div>
        <p className="sub" style={{ marginTop: 10, fontSize: 16 }}>Olá, {perfil?.nome.split(' ')[0]}!</p>
        <h1 style={{ fontSize: 22, marginTop: 2 }}>{creche?.nome ?? 'Sua creche'}</h1>
      </header>
      <div className="conteudo">
        <div className="numeros">
          <div className="numero destaque"><b>{conta(['enviada'])}</b><span>Esperando resposta</span></div>
          <div className="numero"><b>{conta(['em_analise', 'vaga_ofertada'])}</b><span>Em andamento</span></div>
          <div className="numero"><b>{conta(['lista_espera'])}</b><span>Na lista de espera</span></div>
          <Link to="/creche/turmas" className="numero"><b>{creche?.vagas ?? '–'}</b><span>Vagas livres ›</span></Link>
        </div>

        <div className="abas" role="tablist">
          {GRUPOS.map(g => <button key={g.chave} role="tab" className="aba" aria-selected={aba === g.chave} onClick={() => setAba(g.chave)}>{g.rotulo} ({conta(g.status)})</button>)}
        </div>

        {!pedidos ? <Carregando /> : lista.length === 0 ? <Vazio texto="Nenhum pedido aqui." /> :
          <div className="lista">
            {lista.map(p => (
              <button key={p.id} className="item" onClick={() => nav(`/creche/pedidos/${p.id}`)}>
                <Avatar nome={p.crianca.nome} />
                <div className="meio">
                  <strong>{p.crianca.nome}</strong>
                  <span className="muted">{idadeTexto(p.crianca.data_nascimento)} · {TURNO[p.turno_preferido]}{p.posicao_fila ? ` · ${p.posicao_fila}º na fila` : ''}</span>
                  <span className="muted pequeno">{p.responsavel?.nome} · há {quando(p.criado_em)}</span>
                </div>
                <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
                  <StatusTag status={p.status} />
                  {p.crianca.cuidados && <span className="status" style={{ background: '#FFF1D9', color: '#A2620A' }}>Cuidados</span>}
                </div>
              </button>
            ))}
          </div>}
      </div>
    </div>
  )
}

const PROXIMOS: Record<string, Status[]> = {
  enviada: ['em_analise', 'vaga_ofertada', 'lista_espera', 'recusada'],
  em_analise: ['vaga_ofertada', 'lista_espera', 'recusada'],
  lista_espera: ['vaga_ofertada', 'recusada'],
  vaga_ofertada: ['matriculada', 'lista_espera', 'recusada']
}
const ACAO: Record<string, string> = {
  em_analise: 'Começar análise', vaga_ofertada: 'Oferecer vaga', lista_espera: 'Colocar na lista de espera',
  matriculada: 'Confirmar matrícula', recusada: 'Não podemos atender'
}
const NOTA_PADRAO: Record<string, string> = {
  vaga_ofertada: 'Temos vaga! Venha à creche com certidão de nascimento, cartão de vacina e comprovante de residência.',
  lista_espera: 'No momento a turma está completa. Seu pedido está na fila e avisaremos quando abrir vaga.',
  matriculada: 'Matrícula confirmada. Seja bem-vindo(a)!',
  em_analise: '', recusada: ''
}

export function PedidoCreche() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const nav = useNavigate()
  const toast = useToast()
  const { dados: pedidos } = useDados(() => api.pedidosDaCreche())
  const { dados: creche } = useDados(() => api.creche(perfil!.creche_id!), [perfil?.creche_id])
  const [acao, setAcao] = useState<Status | null>(null)

  if (!pedidos) return <Carregando />
  const p = pedidos.find(x => x.id === id)
  if (!p) return <div className="tela"><Topo voltar titulo="Pedido" /><div className="conteudo"><Vazio texto="Pedido não encontrado." /></div></div>

  async function conversar() {
    try { const cid = await api.abrirConversa({ responsavelId: p!.responsavel!.id }); nav(`/mensagens/${cid}`) }
    catch (e) { toast((e as Error).message) }
  }

  return (
    <div className="tela">
      <Topo voltar titulo={p.crianca.nome} sub={`Pedido recebido em ${dataHora(p.criado_em)}`} />
      <div className="conteudo">
        <div className="cartao" style={{ display: 'grid', gap: 10 }}>
          <StatusTag status={p.status} />
          {p.posicao_fila && <p className="muted">{p.posicao_fila}º na lista de espera desta creche</p>}
          <div className="infos">
            <div className="info"><span>Idade</span><b>{idadeTexto(p.crianca.data_nascimento)}</b></div>
            <div className="info"><span>Nascimento</span><b>{new Date(p.crianca.data_nascimento + 'T12:00').toLocaleDateString('pt-BR')}</b></div>
            <div className="info"><span>Turno pedido</span><b>{TURNO[p.turno_preferido]}</b></div>
            {p.turma && <div className="info"><span>Turma</span><b>{p.turma.nome} · {TURNO[p.turma.turno]}</b></div>}
            {p.crianca.cpf && <div className="info"><span>CPF</span><b>{p.crianca.cpf}</b></div>}
          </div>
          {p.crianca.cuidados && <div className="aviso"><b>Cuidados informados pela família:</b><br />{p.crianca.cuidados}</div>}
          {p.observacao && <div className="aviso azul"><b>Recado da família:</b> {p.observacao}</div>}
        </div>

        <div className="cartao" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Avatar nome={p.responsavel?.nome || 'Família'} />
          <div style={{ flex: 1 }}>
            <strong style={{ color: 'var(--navy)' }}>{p.responsavel?.nome}</strong>
            <p className="muted pequeno">Responsável{p.responsavel?.bairro ? ` · ${p.responsavel.bairro}` : ''}</p>
          </div>
          {p.responsavel?.telefone && <a className="icone-btn claro" href={`tel:${p.responsavel.telefone.replace(/\D/g, '')}`} aria-label="Ligar"><I.telefone /></a>}
          <button className="icone-btn claro" onClick={conversar} aria-label="Mensagem"><I.chat /></button>
        </div>

        {PROXIMOS[p.status] && (
          <div className="cartao form">
            <h2>Responder pedido</h2>
            {PROXIMOS[p.status].map(s => (
              <button key={s} className={'btn ' + (s === 'recusada' ? 'perigo' : s === 'matriculada' || s === 'vaga_ofertada' ? 'verde' : 'claro')} onClick={() => setAcao(s)}>{ACAO[s]}</button>
            ))}
          </div>
        )}

        <div className="cartao">
          <h2 style={{ marginBottom: 12 }}>Histórico</h2>
          <div className="linha-tempo">
            {p.eventos.map((e, i) => (
              <div key={i} className="evento" style={{ color: STATUS[e.status].cor === '#FFFFFF' ? STATUS[e.status].fundo : STATUS[e.status].cor }}>
                <span className="ponto" style={{ background: 'currentColor' }} />
                <div style={{ color: 'var(--tinta)' }}><b>{STATUS[e.status].rotulo}</b> <span className="muted pequeno">· {dataHora(e.criado_em)}</span>{e.nota && <p>{e.nota}</p>}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Folha aberta={!!acao} fechar={() => setAcao(null)} titulo={acao ? ACAO[acao] : ''}>
        {acao && creche && <FormAcao p={p} acao={acao} turmas={creche.turmas} aoConcluir={() => { setAcao(null); toast('Família avisada') }} />}
      </Folha>
    </div>
  )
}

function FormAcao({ p, acao, turmas, aoConcluir }: {
  p: Solicitacao; acao: Status
  turmas: { turma_id: string; nome: string; turno: string; idade_min_meses: number; idade_max_meses: number; vagas: number; capacidade: number }[]
  aoConcluir: () => void
}) {
  const meses = p.crianca.idade_meses ?? 0
  const sugeridas = turmas.filter(t => meses >= t.idade_min_meses && meses <= t.idade_max_meses)
  const ordem = [...sugeridas, ...turmas.filter(t => !sugeridas.includes(t))]
  const inicial = p.turma?.id ?? (sugeridas.find(t => t.turno === p.turno_preferido) ?? sugeridas[0])?.turma_id ?? ''
  const [turma, setTurma] = useState(inicial)
  const [nota, setNota] = useState(NOTA_PADRAO[acao] ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const pedeTurma = acao === 'vaga_ofertada' || acao === 'matriculada' || acao === 'lista_espera'
  const t = turmas.find(x => x.turma_id === turma)

  async function confirmar() {
    setErro(null)
    if (acao === 'matriculada' && !turma) return setErro('Escolha a turma.')
    if (acao === 'recusada' && !nota.trim()) return setErro('Explique o motivo para a família.')
    setOcupado(true)
    try { await api.atualizarSolicitacao(p.id, acao, nota.trim(), pedeTurma ? turma || null : null); aoConcluir() }
    catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  return (
    <div className="form">
      {pedeTurma && (
        <label className="campo"><span>Turma {acao === 'matriculada' ? '*' : '(opcional)'}</span>
          <select className="input" value={turma} onChange={e => setTurma(e.target.value)}>
            <option value="">Escolher depois</option>
            {ordem.map(x => <option key={x.turma_id} value={x.turma_id}>{x.nome} · {TURNO[x.turno as keyof typeof TURNO]} — {x.vagas} vaga(s){sugeridas.includes(x) ? ' ✓ idade' : ''}</option>)}
          </select>
          {t && t.vagas === 0 && acao !== 'lista_espera' && <small style={{ color: 'var(--perigo)' }}>Esta turma está cheia. A matrícula será bloqueada até abrir vaga.</small>}
        </label>
      )}
      <label className="campo"><span>Mensagem para a família {acao === 'recusada' ? '*' : ''}</span>
        <textarea className="input" maxLength={600} value={nota} onChange={e => setNota(e.target.value)} placeholder="Próximos passos, documentos, horário…" />
      </label>
      {erro && <div className="erro">{erro}</div>}
      <button className={'btn ' + (acao === 'recusada' ? '' : 'azul')} disabled={ocupado} onClick={confirmar}>{ocupado ? 'Salvando…' : 'Confirmar e avisar a família'}</button>
    </div>
  )
}
