import { useEffect, useState } from 'react'
import { BotaoSair } from '../Perfil'
import { Carregando, Folha, FotoCreche, I, Topo, useToast } from '../../components/ui'
import { api } from '../../lib/api'
import { faixaIdade, reduzirFoto, TURNO } from '../../lib/format'
import { useDados, useSessao } from '../../lib/sessao'
import type { NovaTurma, Turno, TurmaVagas } from '../../lib/types'

export function Turmas() {
  const { perfil } = useSessao()
  const { dados: c } = useDados(() => api.creche(perfil!.creche_id!), [perfil?.creche_id])
  const [editando, setEditando] = useState<NovaTurma | null>(null)
  if (!c) return <Carregando />
  const total = c.turmas.reduce((s, t) => s + t.capacidade, 0)
  const ocup = c.turmas.reduce((s, t) => s + t.matriculadas, 0)

  return (
    <div className="tela">
      <Topo titulo="Turmas e vagas" sub={`${ocup} de ${total} lugares ocupados · ${c.vagas} vagas livres`} />
      <div className="conteudo">
        <p className="muted pequeno" style={{ color: 'var(--navy)' }}>As vagas são calculadas sozinhas: capacidade da turma menos as matrículas confirmadas.</p>
        <div className="cartao">
          {c.turmas.length === 0 && <p className="muted">Nenhuma turma cadastrada.</p>}
          {c.turmas.map(t => (
            <button key={t.turma_id} className="turma" style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--linha)', textAlign: 'left', cursor: 'pointer' }}
              onClick={() => setEditando({ id: t.turma_id, nome: t.nome, turno: t.turno, idade_min_meses: t.idade_min_meses, idade_max_meses: t.idade_max_meses, capacidade: t.capacidade })}>
              <b>{t.nome} · {TURNO[t.turno]}</b>
              <span className={'vagas-tag' + (t.vagas ? '' : ' zero')}>{t.vagas ? `${t.vagas} vagas` : 'Cheia'}</span>
              <span className="muted pequeno">{faixaIdade(t.idade_min_meses, t.idade_max_meses)} · {t.matriculadas}/{t.capacidade} · toque para editar</span>
              <div className="barra"><i className={t.vagas ? '' : 'cheia'} style={{ width: `${Math.min(100, (t.matriculadas / Math.max(t.capacidade, 1)) * 100)}%` }} /></div>
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => setEditando({ nome: '', turno: 'manha', idade_min_meses: 18, idade_max_meses: 35, capacidade: 15 })}><I.mais />Nova turma</button>
      </div>
      <Folha aberta={!!editando} fechar={() => setEditando(null)} titulo={editando?.id ? 'Editar turma' : 'Nova turma'}>
        {editando && <FormTurma inicial={editando} atual={c.turmas.find(t => t.turma_id === editando.id)} fechar={() => setEditando(null)} />}
      </Folha>
    </div>
  )
}

function FormTurma({ inicial, atual, fechar }: { inicial: NovaTurma; atual?: TurmaVagas; fechar: () => void }) {
  const toast = useToast()
  const [t, setT] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  async function salvar() {
    setErro(null)
    if (!t.nome.trim()) return setErro('Dê um nome à turma.')
    if (t.idade_max_meses < t.idade_min_meses) return setErro('A idade máxima precisa ser maior que a mínima.')
    if (atual && t.capacidade < atual.matriculadas) return setErro(`Já há ${atual.matriculadas} crianças matriculadas; a capacidade não pode ser menor.`)
    try { await api.salvarTurma({ ...t, nome: t.nome.trim() }); toast('Turma salva'); fechar() } catch (e) { setErro((e as Error).message) }
  }
  async function remover() {
    if (atual?.matriculadas) return setErro('Esta turma tem crianças matriculadas e não pode ser removida.')
    if (!confirm('Remover esta turma?')) return
    await api.removerTurma(t.id!); toast('Turma removida'); fechar()
  }
  const num = (v: string) => Math.max(0, parseInt(v || '0', 10))
  return (
    <div className="form">
      <label className="campo"><span>Nome</span><input className="input" placeholder="Ex.: Maternal I" value={t.nome} onChange={e => setT({ ...t, nome: e.target.value })} /></label>
      <div className="campo"><span>Turno</span>
        <div className="escolhas">{(['manha', 'tarde', 'integral'] as Turno[]).map(x => <button key={x} type="button" className="escolha" aria-pressed={t.turno === x} onClick={() => setT({ ...t, turno: x })}>{TURNO[x]}</button>)}</div>
      </div>
      <div className="botoes">
        <label className="campo"><span>Idade mín. (meses)</span><input className="input" type="number" min={0} value={t.idade_min_meses} onChange={e => setT({ ...t, idade_min_meses: num(e.target.value) })} /></label>
        <label className="campo"><span>Idade máx. (meses)</span><input className="input" type="number" min={0} value={t.idade_max_meses} onChange={e => setT({ ...t, idade_max_meses: num(e.target.value) })} /></label>
      </div>
      <label className="campo"><span>Capacidade (crianças)</span><input className="input" type="number" min={0} value={t.capacidade} onChange={e => setT({ ...t, capacidade: num(e.target.value) })} />
        {atual && <small>{atual.matriculadas} matriculadas hoje → {Math.max(t.capacidade - atual.matriculadas, 0)} vagas livres</small>}</label>
      {erro && <div className="erro">{erro}</div>}
      <button className="btn" onClick={salvar}>Salvar</button>
      {t.id && <button className="btn perigo" onClick={remover}><I.lixo />Remover turma</button>}
    </div>
  )
}

export function PerfilCreche() {
  const { perfil } = useSessao()
  const toast = useToast()
  const { dados: c } = useDados(() => api.creche(perfil!.creche_id!), [perfil?.creche_id])
  const [f, setF] = useState({ telefone: '', email: '', endereco: '', horario_manha: '', horario_tarde: '', sobre: '' })
  useEffect(() => {
    if (c) setF({ telefone: c.telefone ?? '', email: c.email ?? '', endereco: c.endereco ?? '', horario_manha: c.horario_manha ?? '', horario_tarde: c.horario_tarde ?? '', sobre: c.sobre ?? '' })
  }, [c?.id])
  if (!c) return <Carregando />
  const campo = (k: keyof typeof f, rot: string) => <label className="campo"><span>{rot}</span><input className="input" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>
  return (
    <div className="tela">
      <Topo titulo={c.nome} sub={`${c.bairro} · ${perfil?.nome}`} />
      <div className="conteudo">
        <FotoDaCreche nome={c.nome} cor={c.cor} url={c.foto_url} />

        <div className="cartao form">
          <h2>Informações que as famílias veem</h2>
          {campo('telefone', 'Telefone')}
          {campo('email', 'E-mail')}
          {campo('endereco', 'Endereço')}
          <div className="botoes">{campo('horario_manha', 'Horário manhã')}{campo('horario_tarde', 'Horário tarde')}</div>
          <label className="campo"><span>Sobre a creche</span><textarea className="input" maxLength={400} value={f.sobre} onChange={e => setF({ ...f, sobre: e.target.value })} /></label>
          <button className="btn" onClick={async () => { await api.atualizarCreche(f); toast('Informações atualizadas') }}>Salvar</button>
        </div>
        <BotaoSair />
      </div>
    </div>
  )
}

function FotoDaCreche({ nome, cor, url }: { nome: string; cor?: string | null; url?: string | null }) {
  const toast = useToast()
  const [enviando, setEnviando] = useState(false)
  async function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0]; e.target.value = ''
    if (!arq) return
    if (!arq.type.startsWith('image/')) return toast('Escolha um arquivo de imagem (foto).')
    setEnviando(true)
    try { await api.enviarFotoCreche(await reduzirFoto(arq)); toast('Foto atualizada! As famílias já veem a nova foto.') }
    catch (err) { toast((err as Error).message) } finally { setEnviando(false) }
  }
  return (
    <div className="cartao form">
      <h2>Foto da creche</h2>
      <div className="foto-envio"><FotoCreche nome={nome} cor={cor} url={url} /></div>
      <p className="muted pequeno">Use uma foto da fachada ou de um espaço da creche tirada por vocês. Evite fotos em que crianças apareçam.</p>
      <label className="btn" style={{ cursor: 'pointer' }} aria-disabled={enviando}>
        {enviando ? 'Enviando…' : url ? 'Trocar foto' : 'Enviar foto'}
        <input type="file" accept="image/*" onChange={escolher} disabled={enviando} style={{ display: 'none' }} />
      </label>
    </div>
  )
}
