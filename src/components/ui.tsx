import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { ETAPAS, STATUS } from '../lib/format'
import { useSessao } from '../lib/sessao'
import type { Status } from '../lib/types'

// ---------- ícones (traço simples, 24x24) ----------
const P = (d: ReactNode) => (p: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={p.className} aria-hidden="true">{d}</svg>
)
export const I = {
  casa: P(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>),
  mapa: P(<><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z" /><path d="M9 4v13.5M15 6.5V20" /></>),
  pedidos: P(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>),
  chat: P(<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4A8 8 0 1 1 20 12z" />),
  perfil: P(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
  sino: P(<><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></>),
  busca: P(<><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>),
  coracao: P(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />),
  coracaoCheio: (p: { className?: string }) => <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true"><path fill="#F0384D" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>,
  voltar: P(<path d="M15 18 9 12l6-6" />),
  chev: P(<path d="m9 6 6 6-6 6" />),
  mais: P(<path d="M12 5v14M5 12h14" />),
  enviar: P(<><path d="M4 12 20 4l-6 16-3-7z" /></>),
  filhos: P(<><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9.5" r="2.5" /><path d="M3 20c.8-3.4 3.2-5 6-5s5.2 1.6 6 5M15 15.3c2.5-.3 4.6 1.1 5.6 3.9" /></>),
  turmas: P(<><rect x="3" y="4" width="18" height="14" rx="2" /><path d="M7 21h10M8 9h8M8 13h5" /></>),
  telefone: P(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />),
  local: P(<><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  lixo: P(<><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
  sair: P(<><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></>),
  check: P(<path d="m5 12 5 5 9-10" />),
  alvo: P(<><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>),
  editar: P(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>),
  google: () => <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
}

// ---------- ilustração da fachada (no lugar de foto real) ----------
export function FotoCreche({ cor = '#4A5CF4', nome, url }: { cor?: string | null; nome: string; url?: string | null }) {
  if (url) return <img src={url} alt={nome} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
  const c = cor || '#4A5CF4'
  const v = nome.length % 3
  return (
    <svg viewBox="0 0 120 120" width="100%" height="100%" role="img" aria-label={`Ilustração da ${nome}`} preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="120" fill="#BFE9F7" />
      <circle cx={v === 0 ? 96 : 24} cy="22" r="11" fill="#FFD45C" />
      <ellipse cx="30" cy="30" rx="16" ry="6" fill="#fff" opacity=".9" />
      <rect y="92" width="120" height="28" fill="#8FD18A" />
      <rect x="18" y="52" width="84" height="44" rx="3" fill="#fff" />
      <path d="M12 56 60 26l48 30z" fill={c} />
      <rect x="18" y="56" width="84" height="6" fill={c} opacity=".35" />
      <rect x="52" y="70" width="16" height="26" rx="2" fill={c} />
      {[26, 78].map(x => <g key={x}><rect x={x} y="68" width="16" height="13" rx="2" fill="#7CC6F2" /><path d={`M${x + 8} 68v13M${x} 74.5h16`} stroke="#fff" strokeWidth="1.5" /></g>)}
      {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={20 + i * 14} y="96" width="8" height="10" rx="1" fill={['#F2A93B', '#E8574A', '#7B5CE6', '#2FA37A', '#3E8DE0', '#D9477E'][(i + v) % 6]} />)}
      <circle cx="60" cy="44" r="6" fill="#fff" /><path d="M57 44h6M60 41v6" stroke={c} strokeWidth="2" />
    </svg>
  )
}

const CORES = ['#4A5CF4', '#7B5CE6', '#2FA37A', '#E8574A', '#F2A93B', '#3E8DE0', '#D9477E']
export function Avatar({ nome, tamanho }: { nome: string; tamanho?: number }) {
  const ini = nome.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?'
  const cor = CORES[[...nome].reduce((s, ch) => s + ch.charCodeAt(0), 0) % CORES.length]
  return <span className="avatar" style={{ background: cor, ...(tamanho ? { width: tamanho, height: tamanho } : {}) }}>{ini}</span>
}

export function StatusTag({ status }: { status: Status }) {
  const s = STATUS[status]
  return <span className="status" style={{ color: s.cor, background: s.fundo }}>{s.rotulo}</span>
}

export function Trilha({ status }: { status: Status }) {
  if (status === 'recusada' || status === 'cancelada') return null
  const pos = status === 'lista_espera' ? 1 : ETAPAS.indexOf(status)
  return (
    <div>
      <div className={'trilha' + (status === 'matriculada' ? ' fim' : '')}>
        {ETAPAS.map((_, i) => <i key={i} className={i <= pos ? 'on' : ''} />)}
      </div>
      <div className="trilha-rotulos"><span>Enviado</span><span>Análise</span><span>Vaga</span><span>Matrícula</span></div>
    </div>
  )
}

export function Topo({ titulo, sub, voltar, direita, children, alto }: {
  titulo?: string; sub?: string; voltar?: boolean; direita?: ReactNode; children?: ReactNode; alto?: boolean
}) {
  const nav = useNavigate()
  return (
    <header className={'topo' + (alto ? ' alto' : '')}>
      <div className="linha">
        {voltar && <button className="icone-btn" onClick={() => nav(-1)} aria-label="Voltar"><I.voltar /></button>}
        <div style={{ flex: 1, minWidth: 0 }}>
          {titulo && <h1>{titulo}</h1>}
          {sub && <p className="sub">{sub}</p>}
        </div>
        {direita}
      </div>
      {children}
    </header>
  )
}

export function BotaoAvisos() {
  const { naoLidas } = useSessao()
  const nav = useNavigate()
  return (
    <button className="icone-btn" onClick={() => nav('/avisos')} aria-label={`Avisos${naoLidas.avisos ? `, ${naoLidas.avisos} novos` : ''}`}>
      <I.sino />{naoLidas.avisos > 0 && <span className="bolinha">{naoLidas.avisos}</span>}
    </button>
  )
}

export function Nav() {
  const { perfil, naoLidas } = useSessao()
  const itens = perfil?.papel === 'diretor'
    ? [['/creche', 'Pedidos', I.pedidos], ['/creche/turmas', 'Turmas', I.turmas], ['/mensagens', 'Mensagens', I.chat], ['/avisos', 'Avisos', I.sino], ['/creche/perfil', 'Creche', I.casa]] as const
    : [['/', 'Início', I.casa], ['/mapa', 'Mapa', I.mapa], ['/pedidos', 'Pedidos', I.pedidos], ['/mensagens', 'Mensagens', I.chat], ['/perfil', 'Perfil', I.perfil]] as const
  return (
    <nav className="nav" aria-label="Navegação principal">
      {itens.map(([to, rotulo, Ic]) => (
        <NavLink key={to} to={to} end>
          <Ic />{rotulo}
          {to === '/mensagens' && naoLidas.mensagens > 0 && <span className="bolinha">{naoLidas.mensagens}</span>}
          {to === '/avisos' && naoLidas.avisos > 0 && <span className="bolinha">{naoLidas.avisos}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

export function Folha({ aberta, fechar, titulo, children }: { aberta: boolean; fechar: () => void; titulo: string; children: ReactNode }) {
  if (!aberta) return null
  return (
    <div className="fundo-folha" onClick={fechar} role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="folha" onClick={e => e.stopPropagation()}>
        <h2>{titulo}</h2>
        {children}
      </div>
    </div>
  )
}

export function Carregando() {
  return <div className="carregando"><div className="giro" role="status" aria-label="Carregando" /></div>
}

export function Vazio({ texto, children }: { texto: string; children?: ReactNode }) {
  return <div className="cartao vazio"><img src={import.meta.env.BASE_URL + 'mascote.png'} alt="" /><p>{texto}</p>{children}</div>
}

// ---------- toast ----------
const ToastCtx = createContext<(m: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const mostrar = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout((mostrar as unknown as { t?: number }).t)
    ;(mostrar as unknown as { t?: number }).t = window.setTimeout(() => setMsg(null), 2800)
  }, [])
  return <ToastCtx.Provider value={mostrar}>{children}{msg && <div className="toast" role="status">{msg}</div>}</ToastCtx.Provider>
}
