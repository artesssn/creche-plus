import { useState, type FormEvent } from 'react'
import { I } from '../components/ui'
import { api } from '../lib/api'
import { EMAIL_CRECHE_DEMO, EMAIL_FAMILIA_DEMO } from '../lib/demoApi'
import { mascaraTelefone } from '../lib/format'
import { guardarPerfilPendente, useSessao } from '../lib/sessao'

type Etapa = 'email' | 'cadastro' | 'login' | 'recuperar' | 'confirme'

export default function Entrar() {
  const { recarregar } = useSessao()
  const [etapa, setEtapa] = useState<Etapa>('email')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [d, setD] = useState({ nome: '', telefone: '', bairro: '', endereco: '' })
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function rodar(fn: () => Promise<void>) {
    setErro(null); setOcupado(true)
    try { await fn() } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  function continuar(e: FormEvent) {
    e.preventDefault()
    if (!emailOk) return setErro('Digite um e-mail válido.')
    setErro(null); setEtapa('cadastro')
  }

  function cadastrar(e: FormEvent) {
    e.preventDefault()
    rodar(async () => {
      if (!d.nome.trim() || d.telefone.replace(/\D/g, '').length < 10 || !d.bairro.trim())
        throw new Error('Preencha nome, telefone com DDD e bairro.')
      const dados = { nome: d.nome.trim(), telefone: d.telefone, bairro: d.bairro.trim(), endereco: d.endereco.trim() || null }
      guardarPerfilPendente(dados)
      const r = await api.cadastrar(email.trim(), senha, dados.nome)
      if (r.precisaConfirmar) setEtapa('confirme')
      else await recarregar()
    })
  }

  function entrarDemo(conta: string) {
    setEmail(conta); setSenha('')
    rodar(async () => { await api.entrar(conta, ''); await recarregar() })
  }

  function entrar(e: FormEvent) {
    e.preventDefault()
    rodar(async () => { await api.entrar(email.trim(), senha); await recarregar() })
  }

  const titulos: Record<Etapa, [string, string]> = {
    email: ['Criar uma conta', 'Insira seu e-mail para se cadastrar no Creche+'],
    cadastro: ['Cadastro dos responsáveis', 'Preencha suas informações para continuar'],
    login: ['Entrar', 'Que bom ver você de novo'],
    recuperar: ['Recuperar senha', 'Enviaremos um link para o seu e-mail'],
    confirme: ['Confirme seu e-mail', `Enviamos um link para ${email}. Abra o e-mail e depois volte para entrar.`]
  }

  return (
    <div className="entrar">
      <header className="topo alto">
        <div className="topo-logo"><img src={import.meta.env.BASE_URL + 'logo.png'} alt="Creche+" style={{ height: 110 }} /></div>
      </header>
      <div className="form-area">
        <h1>{titulos[etapa][0]}</h1>
        <p className="sub">{titulos[etapa][1]}</p>

        {api.modo === 'demo' && etapa !== 'confirme' && (
          <div className="aviso azul pequeno" style={{ display: 'grid', gap: 10 }}>
            <span><b>Modo demonstração.</b> Entre direto com uma conta pronta (sem senha) ou crie a sua com qualquer e-mail.</span>
            <div className="botoes">
              <button className="btn mini" disabled={ocupado} onClick={() => entrarDemo(EMAIL_FAMILIA_DEMO)}><I.filhos />Família</button>
              <button className="btn mini azul" disabled={ocupado} onClick={() => entrarDemo(EMAIL_CRECHE_DEMO)}><I.casa />Creche</button>
            </div>
            <span className="muted pequeno">Família: {EMAIL_FAMILIA_DEMO} · Creche: {EMAIL_CRECHE_DEMO}</span>
          </div>
        )}
        {erro && <div className="erro" role="alert">{erro}</div>}

        {etapa === 'email' && <>
          <form className="form" onSubmit={continuar}>
            <input className="input" type="email" placeholder="email@dominio.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} aria-label="E-mail" />
            <button className="btn" disabled={!email}>Continuar</button>
          </form>
          <div className="ou">ou</div>
          <button className="btn claro google" disabled={ocupado} onClick={() => rodar(() => api.entrarComGoogle())}><I.google /> Continuar com o Google</button>
          <p className="muted" style={{ textAlign: 'center', color: 'var(--navy)' }}>Já tem conta? <button className="link" onClick={() => { setErro(null); setEtapa('login') }}>Entrar</button></p>
          <p className="legal">Ao continuar, você concorda com os Termos de Serviço e com a Política de Privacidade do Creche+.</p>
        </>}

        {etapa === 'cadastro' && (
          <form className="form" onSubmit={cadastrar}>
            <input className="input" placeholder="Nome completo*" autoComplete="name" value={d.nome} onChange={e => setD({ ...d, nome: e.target.value })} aria-label="Nome completo" />
            <input className="input" placeholder="Telefone (WhatsApp)*" inputMode="tel" autoComplete="tel" value={d.telefone} onChange={e => setD({ ...d, telefone: mascaraTelefone(e.target.value) })} aria-label="Telefone" />
            <input className="input" placeholder="Bairro*" value={d.bairro} onChange={e => setD({ ...d, bairro: e.target.value })} aria-label="Bairro" />
            <input className="input" placeholder="Endereço (opcional)" autoComplete="street-address" value={d.endereco} onChange={e => setD({ ...d, endereco: e.target.value })} aria-label="Endereço" />
            <input className="input" type="password" placeholder="Crie uma senha (mín. 6)*" autoComplete="new-password" value={senha} onChange={e => setSenha(e.target.value)} aria-label="Senha" />
            <button className="btn" disabled={ocupado}>{ocupado ? 'Criando conta…' : 'Continuar'}</button>
            <button type="button" className="link" onClick={() => setEtapa('email')}>Usar outro e-mail ({email})</button>
          </form>
        )}

        {etapa === 'login' && (
          <form className="form" onSubmit={entrar}>
            <input className="input" type="email" placeholder="email@dominio.com" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} aria-label="E-mail" />
            <input className="input" type="password" placeholder="Senha" autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} aria-label="Senha" />
            <button className="btn" disabled={ocupado || !email}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
            <div className="botoes">
              <button type="button" className="link" onClick={() => { setErro(null); setEtapa('recuperar') }}>Esqueci a senha</button>
              <button type="button" className="link" onClick={() => { setErro(null); setEtapa('email') }}>Criar conta</button>
            </div>
          </form>
        )}

        {etapa === 'recuperar' && (
          <form className="form" onSubmit={e => { e.preventDefault(); rodar(async () => { await api.recuperarSenha(email.trim()); setErro(null); setEtapa('confirme') }) }}>
            <input className="input" type="email" placeholder="email@dominio.com" value={email} onChange={e => setEmail(e.target.value)} aria-label="E-mail" />
            <button className="btn" disabled={ocupado || !emailOk}>Enviar link</button>
            <button type="button" className="link" onClick={() => setEtapa('login')}>Voltar</button>
          </form>
        )}

        {etapa === 'confirme' && <button className="btn" onClick={() => setEtapa('login')}>Já confirmei, entrar</button>}
      </div>
    </div>
  )
}
