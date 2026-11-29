import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Avatar, Carregando, I, Topo, useToast, Vazio } from '../components/ui'
import { api } from '../lib/api'
import { cpfValido, idadeTexto, mascaraCpf } from '../lib/format'
import { useDados } from '../lib/sessao'

export function Filhos() {
  const { dados } = useDados(() => api.listarCriancas())
  const nav = useNavigate()
  return (
    <div className="tela">
      <Topo voltar titulo="Meus filhos" sub="Cadastre as crianças para pedir vagas" />
      <div className="conteudo">
        {!dados ? <Carregando /> : dados.length === 0
          ? <Vazio texto="Nenhuma criança cadastrada ainda."><button className="btn auto" onClick={() => nav('/filhos/novo')}>Cadastrar filho(a)</button></Vazio>
          : <div className="lista">
              {dados.map(c => (
                <Link key={c.id} to={`/filhos/${c.id}`} className="item">
                  <Avatar nome={c.nome} />
                  <div className="meio"><strong>{c.nome}</strong><span className="muted">{idadeTexto(c.data_nascimento)}</span></div>
                  <I.chev className="chev" />
                </Link>
              ))}
            </div>}
        {dados && dados.length > 0 && <button className="btn" onClick={() => nav('/filhos/novo')}><I.mais />Cadastrar outro filho(a)</button>}
      </div>
    </div>
  )
}

export function FilhoForm() {
  const { id } = useParams()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const novo = !id
  const { dados: filhos } = useDados(() => api.listarCriancas())
  const [f, setF] = useState({ nome: '', data_nascimento: '', cpf: '', temCuidados: false, cuidados: '' })
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    const c = filhos?.find(x => x.id === id)
    if (c) setF({ nome: c.nome, data_nascimento: c.data_nascimento, cpf: c.cpf ?? '', temCuidados: !!c.cuidados, cuidados: c.cuidados ?? '' })
  }, [filhos, id])

  async function salvar(e: FormEvent) {
    e.preventDefault(); setErro(null)
    if (!f.nome.trim() || !f.data_nascimento) return setErro('Informe o nome e a data de nascimento.')
    if (f.data_nascimento > new Date().toISOString().slice(0, 10)) return setErro('A data de nascimento não pode estar no futuro.')
    if (f.cpf && !cpfValido(f.cpf)) return setErro('O CPF digitado não é válido. Corrija ou deixe em branco.')
    if (f.temCuidados && !f.cuidados.trim()) return setErro('Descreva os cuidados ou marque "Não".')
    setOcupado(true)
    try {
      await api.salvarCrianca({ id, nome: f.nome.trim(), data_nascimento: f.data_nascimento, cpf: f.cpf || null, cuidados: f.temCuidados ? f.cuidados.trim() : null })
      toast(novo ? 'Criança cadastrada!' : 'Dados atualizados')
      nav(qs.get('volta') || '/filhos', { replace: true })
    } catch (e) { setErro((e as Error).message) } finally { setOcupado(false) }
  }

  async function remover() {
    if (!id || !confirm(`Remover ${f.nome}? Os pedidos de vaga desta criança também serão apagados.`)) return
    await api.removerCrianca(id); toast('Cadastro removido'); nav('/filhos', { replace: true })
  }

  if (!novo && !filhos) return <Carregando />

  return (
    <div className="tela">
      <Topo voltar titulo={novo ? 'Cadastro de filho(a)' : 'Dados da criança'} sub="Registro da criança" />
      <form className="conteudo form" onSubmit={salvar}>
        <div className="cartao form">
          <label className="campo"><span>Nome da criança*</span>
            <input className="input" value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} autoComplete="off" />
          </label>
          <label className="campo"><span>Data de nascimento*</span>
            <input className="input" type="date" max={new Date().toISOString().slice(0, 10)} value={f.data_nascimento} onChange={e => setF({ ...f, data_nascimento: e.target.value })} />
            {f.data_nascimento && <small>{idadeTexto(f.data_nascimento)} — usamos a data para indicar a turma certa.</small>}
          </label>
          <label className="campo"><span>CPF da criança (opcional)</span>
            <input className="input" inputMode="numeric" placeholder="000.000.000-00" value={f.cpf} onChange={e => setF({ ...f, cpf: mascaraCpf(e.target.value) })} />
            <small>A creche só vê o CPF quando oferecer a vaga, para fazer a matrícula.</small>
          </label>
        </div>

        <div className="cartao form">
          <div className="campo"><span>Há algum cuidado importante que a creche precisa saber?</span>
            <small>Alergias, alimentação, medicação ou algum apoio no dia a dia. Não é preciso informar diagnóstico.</small>
            <div className="escolhas">
              <button type="button" className="escolha" aria-pressed={!f.temCuidados} onClick={() => setF({ ...f, temCuidados: false })}>Não</button>
              <button type="button" className="escolha" aria-pressed={f.temCuidados} onClick={() => setF({ ...f, temCuidados: true })}>Sim</button>
            </div>
          </div>
          {f.temCuidados && (
            <label className="campo"><span>Descreva os cuidados</span>
              <textarea className="input" maxLength={800} placeholder="Ex.: alergia a amendoim; usa fórmula própria; precisa de ajuda na hora de comer." value={f.cuidados} onChange={e => setF({ ...f, cuidados: e.target.value })} />
              <small>Só a creche onde você pedir vaga vê esta informação.</small>
            </label>
          )}
        </div>

        {erro && <div className="erro" role="alert">{erro}</div>}
        <button className="btn" disabled={ocupado}>{ocupado ? 'Salvando…' : novo ? 'Cadastrar' : 'Salvar alterações'}</button>
        {!novo && <button type="button" className="btn perigo" onClick={remover}><I.lixo />Remover cadastro</button>}
      </form>
    </div>
  )
}
