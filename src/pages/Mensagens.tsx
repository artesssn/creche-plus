import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar, Carregando, I, Topo, useToast, Vazio } from '../components/ui'
import { api } from '../lib/api'
import { hora, quando } from '../lib/format'
import { useDados, useSessao } from '../lib/sessao'

export function Mensagens() {
  const { perfil } = useSessao()
  const { dados } = useDados(() => api.conversas())
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const lista = (dados ?? []).filter(c => c.titulo.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="tela">
      <Topo titulo="Mensagens" sub={perfil?.papel === 'diretor' ? 'Conversas com as famílias' : 'Conversas com as creches'}>
        <label className="busca" style={{ marginTop: 12 }}>
          <I.busca /><input className="input" placeholder="Buscar conversa" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar conversa" />
        </label>
      </Topo>
      <div className="conteudo">
        {!dados ? <Carregando /> : dados.length === 0
          ? <Vazio texto={perfil?.papel === 'diretor' ? 'Quando uma família mandar mensagem, ela aparece aqui.' : 'Abra uma creche e toque em "Conversar" para falar com a direção.'}>
              {perfil?.papel !== 'diretor' && <button className="btn auto" onClick={() => nav('/')}>Ver creches</button>}
            </Vazio>
          : <div className="lista">
              {lista.map(c => (
                <Link key={c.id} to={`/mensagens/${c.id}`} className="item conversa-item">
                  <Avatar nome={c.titulo} tamanho={50} />
                  <div className="meio">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{c.titulo}</strong><span className="muted pequeno">{quando(c.ultima_em)}</span>
                    </div>
                    <span className="muted" style={c.nao_lidas ? { color: 'var(--tinta)', fontWeight: 600 } : undefined}>{c.ultima_texto ?? 'Nenhuma mensagem ainda'}</span>
                  </div>
                  {c.nao_lidas > 0 && <span className="nao-lida">{c.nao_lidas}</span>}
                </Link>
              ))}
            </div>}
      </div>
    </div>
  )
}

export function Chat() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const nav = useNavigate()
  const toast = useToast()
  const { dados: msgs, setDados } = useDados(() => api.mensagens(id!), [id])
  const { dados: convs } = useDados(() => api.conversas())
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const conv = convs?.find(c => c.id === id)

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' })
    if (msgs?.some(m => !m.lida_em && m.autor_id !== perfil?.id)) api.marcarLidas(id!)
  }, [msgs, id, perfil?.id])

  async function enviar() {
    const t = texto.trim(); if (!t) return
    setEnviando(true); setTexto('')
    // aparece na hora; o tempo real confirma em seguida
    setDados([...(msgs ?? []), { id: 'tmp' + Date.now(), conversa_id: id!, autor_id: perfil!.id, texto: t, criado_em: new Date().toISOString() }])
    try { await api.enviarMensagem(id!, t) } catch (e) { toast((e as Error).message); setTexto(t) } finally { setEnviando(false) }
  }

  let diaAnterior = ''
  return (
    <div className="tela sem-nav" style={{ paddingBottom: 0 }}>
      <div className="chat-topo">
        <button className="icone-btn claro" onClick={() => nav(-1)} aria-label="Voltar"><I.voltar /></button>
        {conv && <Avatar nome={conv.titulo} />}
        <div className="meio">
          <strong>{conv?.titulo ?? 'Conversa'}</strong>
          <span className="muted pequeno">{conv?.subtitulo}</span>
        </div>
        {perfil?.papel === 'responsavel' && conv && <button className="icone-btn claro" onClick={() => nav(`/creches/${conv.creche_id}`)} aria-label="Ver creche"><I.casa /></button>}
      </div>
      <div className="chat-corpo" role="log" aria-live="polite">
        <p className="dia" style={{ textAlign: 'center', maxWidth: 300 }}>As mensagens ficam vinculadas à sua conta e só a família e a direção da creche podem ler.</p>
        {!msgs ? <Carregando /> : msgs.map(m => {
          const dia = new Date(m.criado_em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })
          const mostraDia = dia !== diaAnterior; diaAnterior = dia
          return (
            <div key={m.id} style={{ display: 'contents' }}>
              {mostraDia && <span className="dia">{dia}</span>}
              <div className={'bolha ' + (m.autor_id === perfil?.id ? 'minha' : 'deles')}>{m.texto}<time>{hora(m.criado_em)}{m.autor_id === perfil?.id && m.lida_em ? ' · lida' : ''}</time></div>
            </div>
          )
        })}
        <div ref={fim} />
      </div>
      <form className="chat-envio" onSubmit={e => { e.preventDefault(); enviar() }}>
        <input placeholder="Mensagem…" value={texto} onChange={e => setTexto(e.target.value)} maxLength={2000} aria-label="Escreva uma mensagem" />
        <button disabled={!texto.trim() || enviando} aria-label="Enviar"><I.enviar /></button>
      </form>
    </div>
  )
}

export function Avisos() {
  const { dados } = useDados(() => api.notificacoes())
  const nav = useNavigate()
  const temNovas = dados?.some(n => !n.lida)
  useEffect(() => { if (temNovas) { const t = setTimeout(() => api.marcarNotificacoesLidas(), 1500); return () => clearTimeout(t) } }, [temNovas])
  return (
    <div className="tela">
      <Topo voltar titulo="Avisos" sub="Respostas da creche e novas mensagens" />
      <div className="conteudo">
        {!dados ? <Carregando /> : dados.length === 0 ? <Vazio texto="Nenhum aviso por enquanto." /> :
          <div className="lista">
            {dados.map(n => (
              <button key={n.id} className="item" onClick={() => n.link && nav(n.link)} style={!n.lida ? { boxShadow: 'inset 4px 0 0 var(--azul), var(--sombra)' } : undefined}>
                <span className="avatar" style={{ background: n.lida ? '#c3c9d4' : 'var(--azul)' }}>{n.titulo.startsWith('Nova mensagem') ? <I.chat className="ic-branco" /> : <I.sino className="ic-branco" />}</span>
                <div className="meio">
                  <strong style={{ whiteSpace: 'normal' }}>{n.titulo}</strong>
                  {n.texto && <span className="muted">{n.texto}</span>}
                  <span className="muted pequeno">{quando(n.criado_em)}</span>
                </div>
              </button>
            ))}
          </div>}
      </div>
    </div>
  )
}
