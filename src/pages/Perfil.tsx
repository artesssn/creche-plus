import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, I, Topo, useToast } from '../components/ui'
import { api } from '../lib/api'
import { reiniciarDemo } from '../lib/demoApi'
import { cpfValido, mascaraCpf, mascaraTelefone } from '../lib/format'
import { useSessao } from '../lib/sessao'

export default function Perfil() {
  const { perfil, recarregar } = useSessao()
  const toast = useToast()
  const [f, setF] = useState({ nome: '', telefone: '', bairro: '', endereco: '', cpf: '' })
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (perfil) setF({ nome: perfil.nome, telefone: perfil.telefone ?? '', bairro: perfil.bairro ?? '', endereco: perfil.endereco ?? '', cpf: perfil.cpf ?? '' })
  }, [perfil])

  async function salvar() {
    setErro(null)
    if (!f.nome.trim()) return setErro('Informe seu nome.')
    if (f.cpf && !cpfValido(f.cpf)) return setErro('CPF inválido. Corrija ou deixe em branco.')
    try { await api.atualizarPerfil({ ...f, cpf: f.cpf || null }); await recarregar(); toast('Perfil atualizado') }
    catch (e) { setErro((e as Error).message) }
  }

  if (!perfil) return null
  return (
    <div className="tela">
      <Topo titulo="Meu perfil" sub={perfil.email ?? undefined} direita={<Avatar nome={perfil.nome || perfil.email || '?'} />} />
      <div className="conteudo">
        <div className="lista">
          <Link to="/filhos" className="item"><I.filhos className="chev" /><div className="meio"><strong>Meus filhos</strong></div><I.chev className="chev" /></Link>
          <Link to="/pedidos" className="item"><I.pedidos className="chev" /><div className="meio"><strong>Meus pedidos de vaga</strong></div><I.chev className="chev" /></Link>
          <Link to="/avisos" className="item"><I.sino className="chev" /><div className="meio"><strong>Avisos</strong></div><I.chev className="chev" /></Link>
        </div>

        <div className="cartao form">
          <h2>Dados do responsável</h2>
          <label className="campo"><span>Nome</span><input className="input" value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} /></label>
          <label className="campo"><span>Telefone (WhatsApp)</span><input className="input" inputMode="tel" value={f.telefone} onChange={e => setF({ ...f, telefone: mascaraTelefone(e.target.value) })} /></label>
          <label className="campo"><span>Bairro</span><input className="input" value={f.bairro} onChange={e => setF({ ...f, bairro: e.target.value })} /></label>
          <label className="campo"><span>Endereço</span><input className="input" value={f.endereco} onChange={e => setF({ ...f, endereco: e.target.value })} /></label>
          <label className="campo"><span>CPF (opcional)</span><input className="input" inputMode="numeric" placeholder="000.000.000-00" value={f.cpf} onChange={e => setF({ ...f, cpf: mascaraCpf(e.target.value) })} />
            <small>Algumas creches pedem na hora da matrícula.</small></label>
          {erro && <div className="erro">{erro}</div>}
          <button className="btn" onClick={salvar}>Salvar</button>
        </div>

        <BotaoSair />
      </div>
    </div>
  )
}

export function BotaoSair() {
  return <>
    <button className="btn claro" onClick={() => api.sair()}><I.sair />Sair da conta</button>
    {api.modo === 'demo' && <button className="link" style={{ justifySelf: 'center', color: 'var(--navy)' }} onClick={() => confirm('Apagar todos os dados da demonstração e começar de novo?') && reiniciarDemo()}>Reiniciar demonstração</button>}
  </>
}
