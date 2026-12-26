// Modo demonstração: mesma interface da API real, com os dados guardados no navegador.
// Usado quando o .env do Supabase não está configurado (ex.: link de vitrine).
// As regras (transições, capacidade, quem vê o quê) espelham o schema.sql.
import type {
  Api, Conversa, Creche, CrecheDetalhe, Crianca, Evento, Mensagem, Notificacao, Perfil,
  Solicitacao, Status, Turno, TurmaVagas
} from './types'
import { CRECHES_ARAXA } from './crechesAraxa'

const CHAVE = 'crecheplus-demo-v4'
export const EMAIL_CRECHE_DEMO = 'creche@demo.com'
export const EMAIL_FAMILIA_DEMO = 'familia@demo.com'

type Usuario = Perfil & { email: string; senha: string }
interface Turma { id: string; creche_id: string; nome: string; turno: Turno; idade_min_meses: number; idade_max_meses: number; capacidade: number; ocupadas?: number }
interface CriancaDb extends Crianca { responsavel_id: string }
interface SolDb {
  id: string; crianca_id: string; creche_id: string; turma_id: string | null; turno_preferido: Turno
  observacao: string | null; status: Status; ultima_nota: string | null; criado_em: string; atualizado_em: string
}
interface Db {
  usuarios: Usuario[]; sessao: string | null
  creches: Creche[]; turmas: Turma[]; criancas: CriancaDb[]; solicitacoes: SolDb[]
  eventos: (Evento & { solicitacao_id: string })[]
  conversas: { id: string; creche_id: string; responsavel_id: string; ultima_em: string }[]
  mensagens: Mensagem[]; favoritos: { responsavel_id: string; creche_id: string }[]
  notificacoes: (Notificacao & { usuario_id: string })[]
}

const id = () => crypto.randomUUID()
const agora = () => new Date().toISOString()
const atras = (dias: number, horas = 0) => new Date(Date.now() - (dias * 24 + horas) * 3600e3).toISOString()
const nascMeses = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() - m); return d.toISOString().slice(0, 10) }
export function idadeMeses(nasc: string) {
  const n = new Date(nasc + 'T12:00:00'), h = new Date()
  let m = (h.getFullYear() - n.getFullYear()) * 12 + h.getMonth() - n.getMonth()
  if (h.getDate() < n.getDate()) m--
  return Math.max(m, 0)
}

function semente(): Db {
  // Creche fictícia só para testar o lado da direção (não é uma escola real)
  const EX = '11111111-0000-4000-8000-000000000001'
  const creches: Creche[] = [
    { id: EX, nome: 'Creche Exemplo (demonstração)', bairro: 'Centro', endereco: 'Endereço fictício', cidade: 'Araxá', uf: 'MG', telefone: null, lat: -19.5968, lng: -46.9452, horario_manha: '7:00 às 11:30', horario_tarde: '13:00 às 17:30', sobre: 'Creche fictícia para testar o lado da direção. Entre com creche@demo.com para responder os pedidos dela.', cor: '#4A5CF4' },
    ...CRECHES_ARAXA.map(c => ({
      id: c.id, nome: c.nome, bairro: c.bairro, endereco: c.endereco, cidade: 'Araxá', uf: 'MG', telefone: c.telefone, email: c.email,
      lat: c.lat, lng: c.lng, horario_manha: null, horario_tarde: null, sobre: c.sobre, cor: c.cor
    }))
  ]
  // turmas pelas etapas de cada escola; capacidade e ocupação são ilustrativas (o INEP não informa)
  const turmas: Turma[] = []
  const etapas = (creche: boolean, pre: boolean, integral: boolean): [string, number, number, Turno][] => [
    ...(creche ? [['Berçário', 0, 17, integral ? 'integral' : 'manha'], ['Maternal I', 18, 35, 'manha'], ['Maternal I', 18, 35, 'tarde'], ['Maternal II', 36, 47, 'manha'], ['Maternal II', 36, 47, 'tarde']] as [string, number, number, Turno][] : []),
    ...(pre ? [['Pré I', 48, 59, 'manha'], ['Pré I', 48, 59, 'tarde'], ['Pré II', 60, 71, 'manha'], ['Pré II', 60, 71, 'tarde']] as [string, number, number, Turno][] : [])
  ]
  const lista: { id: string; creche: boolean; pre: boolean; integral: boolean }[] = [{ id: EX, creche: true, pre: true, integral: true }, ...CRECHES_ARAXA]
  lista.forEach((c, i) => etapas(c.creche, c.pre, c.integral).forEach(([nome, mi, ma, turno], j) => {
    const capacidade = nome === 'Berçário' ? 12 : nome.startsWith('Maternal') ? 18 : 22
    const ocupadas = c.id === EX ? [9, 15, 11, 18, 20, 16, 20, 14, 22][j] ?? 10 : Math.max(0, capacidade - ((i * 7 + j * 3) % 6))
    turmas.push({ id: id(), creche_id: c.id, nome, idade_min_meses: mi, idade_max_meses: ma, turno, capacidade, ocupadas })
  }))
  const diretora: Usuario = { id: id(), email: EMAIL_CRECHE_DEMO, senha: '', papel: 'diretor', nome: 'Direção (demonstração)', telefone: null, creche_id: EX }
  const familias: Usuario[] = [
    { id: id(), email: EMAIL_FAMILIA_DEMO, senha: '', papel: 'responsavel', nome: 'Marina Costa', telefone: '(34) 99111-2233', bairro: 'Centro', endereco: 'Endereço fictício' },
    { id: id(), email: 'paulo@exemplo.com', senha: '', papel: 'responsavel', nome: 'Paulo Henrique', telefone: '(34) 99222-3344', bairro: 'São Geraldo' },
    { id: id(), email: 'julia@exemplo.com', senha: '', papel: 'responsavel', nome: 'Júlia Ramos', telefone: '(34) 99333-4455', bairro: 'Santa Terezinha' }
  ]
  const criancas: CriancaDb[] = [
    { id: id(), responsavel_id: familias[0].id, nome: 'Davi Costa', data_nascimento: nascMeses(22), cuidados: 'Alergia a leite de vaca — usar fórmula própria.' },
    { id: id(), responsavel_id: familias[1].id, nome: 'Lívia Henrique', data_nascimento: nascMeses(9) },
    { id: id(), responsavel_id: familias[2].id, nome: 'Theo Ramos', data_nascimento: nascMeses(39), cuidados: 'Precisa de rotina de sono após o almoço.' },
    { id: id(), responsavel_id: familias[0].id, nome: 'Alice Costa', data_nascimento: nascMeses(50) } // sem pedido: para testar
  ]
  const tSol = (nome: string, turno: Turno) => turmas.find(t => t.creche_id === EX && t.nome === nome && t.turno === turno)!
  const sol = (i: number, status: Status, dias: number, turno: Turno, turma: Turma | null, obs?: string): SolDb =>
    ({ id: id(), crianca_id: criancas[i].id, creche_id: EX, turma_id: turma?.id ?? null, turno_preferido: turno, observacao: obs ?? null, status, ultima_nota: null, criado_em: atras(dias), atualizado_em: atras(dias) })
  const solicitacoes = [
    sol(0, 'enviada', 1, 'manha', null, 'Trabalho à tarde, a manhã seria ideal.'),
    sol(1, 'em_analise', 3, 'integral', null),
    sol(2, 'lista_espera', 6, 'tarde', tSol('Maternal II', 'tarde'))
  ]
  const eventos: Db['eventos'] = []
  for (const s of solicitacoes) {
    eventos.push({ solicitacao_id: s.id, status: 'enviada', nota: s.observacao, criado_em: s.criado_em })
    if (s.status !== 'enviada') eventos.push({ solicitacao_id: s.id, status: s.status, nota: s.status === 'lista_espera' ? 'Turma da tarde completa no momento.' : null, criado_em: atras(0, 20) })
  }
  const conversas = [{ id: id(), creche_id: EX, responsavel_id: familias[0].id, ultima_em: atras(0, 5) }]
  const mensagens: Mensagem[] = [
    { id: id(), conversa_id: conversas[0].id, autor_id: familias[0].id, texto: 'Bom dia! Ainda tem vaga no Maternal I de manhã?', criado_em: atras(0, 6), lida_em: atras(0, 5) },
    { id: id(), conversa_id: conversas[0].id, autor_id: diretora.id, texto: 'Bom dia, Marina! Temos sim, já estou olhando o pedido do Davi.', criado_em: atras(0, 5), lida_em: atras(0, 5) }
  ]
  return {
    usuarios: [diretora, ...familias], sessao: null, creches, turmas, criancas, solicitacoes, eventos,
    conversas, mensagens, favoritos: [{ responsavel_id: familias[0].id, creche_id: EX }], notificacoes: [
      { id: id(), usuario_id: familias[0].id, titulo: 'Nova mensagem de Creche Exemplo (demonstração)', texto: 'Bom dia, Marina! Temos sim, já estou olhando o pedido do Davi.', link: '/mensagens/' + conversas[0].id, lida: false, criado_em: atras(0, 5) },
      { id: id(), usuario_id: diretora.id, titulo: 'Novo pedido de vaga', texto: 'Davi Costa · turno manhã', link: '/creche/pedidos/' + solicitacoes[0].id, lida: false, criado_em: solicitacoes[0].criado_em }
    ]
  }
}

const ouvintes = new Set<() => void>()
function ler(): Db {
  const raw = localStorage.getItem(CHAVE)
  if (raw) try { return JSON.parse(raw) } catch { /* recria */ }
  const db = semente(); localStorage.setItem(CHAVE, JSON.stringify(db)); return db
}
function gravar(db: Db) {
  localStorage.setItem(CHAVE, JSON.stringify(db))
  setTimeout(() => ouvintes.forEach(f => f()), 0)
}
window.addEventListener('storage', e => { if (e.key === CHAVE) ouvintes.forEach(f => f()) })

const espera = () => new Promise(r => setTimeout(r, 120))

export function criarApiDemo(): Api {
  function eu(db: Db) {
    const u = db.usuarios.find(x => x.id === db.sessao)
    if (!u) throw new Error('Entre na sua conta para continuar.')
    return u
  }
  const minhaCreche = (db: Db) => { const u = eu(db); return u.papel === 'diretor' ? u.creche_id! : null }
  function vagas(db: Db, crecheId?: string): TurmaVagas[] {
    return db.turmas.filter(t => !crecheId || t.creche_id === crecheId)
      .map(t => {
        const m = db.solicitacoes.filter(s => s.turma_id === t.id && s.status === 'matriculada').length + (t.ocupadas ?? 0)
        return { turma_id: t.id, creche_id: t.creche_id, nome: t.nome, turno: t.turno, idade_min_meses: t.idade_min_meses, idade_max_meses: t.idade_max_meses, capacidade: t.capacidade, matriculadas: m, vagas: Math.max(t.capacidade - m, 0) }
      })
      .sort((a, b) => a.idade_min_meses - b.idade_min_meses || a.turno.localeCompare(b.turno))
  }
  function notificar(db: Db, usuarioId: string, titulo: string, texto: string | null, link: string) {
    db.notificacoes.push({ id: id(), usuario_id: usuarioId, titulo, texto, link, lida: false, criado_em: agora() })
  }
  function notificarCreche(db: Db, crecheId: string, titulo: string, texto: string | null, link: string) {
    db.usuarios.filter(u => u.papel === 'diretor' && u.creche_id === crecheId).forEach(u => notificar(db, u.id, titulo, texto, link))
  }
  function posicao(db: Db, s: SolDb) {
    if (s.status !== 'lista_espera') return null
    return db.solicitacoes.filter(o => o.creche_id === s.creche_id && o.status === 'lista_espera' && o.criado_em < s.criado_em).length + 1
  }
  function montar(db: Db, s: SolDb, visao: 'familia' | 'creche'): Solicitacao {
    const c = db.criancas.find(x => x.id === s.crianca_id)!
    const cr = db.creches.find(x => x.id === s.creche_id)!
    const t = db.turmas.find(x => x.id === s.turma_id)
    const r = db.usuarios.find(u => u.id === c.responsavel_id)
    const ativo = !['recusada', 'cancelada'].includes(s.status)
    return {
      id: s.id, status: s.status, turno_preferido: s.turno_preferido, observacao: s.observacao, ultima_nota: s.ultima_nota,
      criado_em: s.criado_em, atualizado_em: s.atualizado_em,
      crianca: visao === 'familia'
        ? { id: c.id, nome: c.nome, data_nascimento: c.data_nascimento }
        : { id: c.id, nome: c.nome, data_nascimento: c.data_nascimento, idade_meses: idadeMeses(c.data_nascimento), cuidados: ativo ? c.cuidados : null, cpf: ['vaga_ofertada', 'matriculada'].includes(s.status) ? c.cpf : null },
      creche: { id: cr.id, nome: cr.nome, bairro: cr.bairro, cor: cr.cor, foto_url: cr.foto_url },
      responsavel: visao === 'creche' && r ? { id: r.id, nome: r.nome, telefone: r.telefone, bairro: r.bairro } : undefined,
      turma: t ? { id: t.id, nome: t.nome, turno: t.turno } : null,
      posicao_fila: posicao(db, s),
      eventos: db.eventos.filter(e => e.solicitacao_id === s.id).sort((a, b) => a.criado_em.localeCompare(b.criado_em))
        .map(({ status, nota, criado_em }) => ({ status, nota, criado_em }))
    }
  }
  const participa = (db: Db, conversaId: string) => {
    const u = eu(db); const cv = db.conversas.find(c => c.id === conversaId)
    return !!cv && (cv.responsavel_id === u.id || (u.papel === 'diretor' && cv.creche_id === u.creche_id))
  }

  return {
    modo: 'demo',

    async perfilAtual() {
      const db = ler(); const u = db.usuarios.find(x => x.id === db.sessao)
      if (!u) return null
      const { senha: _s, ...p } = u
      return p
    },
    aoMudarSessao(cb) { ouvintes.add(cb); return () => { ouvintes.delete(cb) } },

    async entrar(email, senha) {
      await espera(); const db = ler()
      const e = email.trim().toLowerCase()
      const u = db.usuarios.find(x => x.email === e)
      if (!u) throw new Error('Não encontramos esse e-mail. Crie uma conta.')
      if (u.senha && u.senha !== senha) throw new Error('E-mail ou senha incorretos.')
      db.sessao = u.id; gravar(db)
    },
    async cadastrar(email, senha, nome) {
      await espera(); const db = ler()
      const e = email.trim().toLowerCase()
      if (db.usuarios.some(x => x.email === e)) throw new Error('Este e-mail já tem cadastro. Entre com sua senha.')
      if (senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
      const u: Usuario = { id: id(), email: e, senha, papel: 'responsavel', nome }
      db.usuarios.push(u); db.sessao = u.id; gravar(db)
      return { precisaConfirmar: false }
    },
    async entrarComGoogle() {
      throw new Error('No modo demonstração o login com Google fica desligado. Use e-mail e senha.')
    },
    async recuperarSenha() { await espera() },
    async sair() { const db = ler(); db.sessao = null; gravar(db) },
    async atualizarPerfil(d) {
      const db = ler(); const u = eu(db)
      Object.assign(u, { nome: d.nome ?? u.nome, telefone: d.telefone, endereco: d.endereco, bairro: d.bairro, cpf: d.cpf })
      gravar(db)
    },

    async listarCreches() {
      await espera(); const db = ler(); const v = vagas(db)
      return db.creches.map(c => ({ ...c, vagas: v.filter(t => t.creche_id === c.id).reduce((s, t) => s + t.vagas, 0) }))
    },
    async creche(cid) {
      await espera(); const db = ler()
      const c = db.creches.find(x => x.id === cid)
      if (!c) throw new Error('Creche não encontrada')
      const turmas = vagas(db, cid)
      return { ...c, turmas, vagas: turmas.reduce((s, t) => s + t.vagas, 0), diretores: db.usuarios.filter(u => u.papel === 'diretor' && u.creche_id === cid).map(u => u.nome) } as CrecheDetalhe
    },
    async favoritos() { const db = ler(); const u = eu(db); return db.favoritos.filter(f => f.responsavel_id === u.id).map(f => f.creche_id) },
    async alternarFavorito(crecheId, fav) {
      const db = ler(); const u = eu(db)
      db.favoritos = db.favoritos.filter(f => !(f.responsavel_id === u.id && f.creche_id === crecheId))
      if (fav) db.favoritos.push({ responsavel_id: u.id, creche_id: crecheId })
      gravar(db)
    },

    async listarCriancas() {
      await espera(); const db = ler(); const u = eu(db)
      return db.criancas.filter(c => c.responsavel_id === u.id).map(({ responsavel_id: _r, ...c }) => c)
    },
    async salvarCrianca(c) {
      const db = ler(); const u = eu(db)
      if (!c.nome.trim()) throw new Error('Informe o nome da criança.')
      if (c.data_nascimento > new Date().toISOString().slice(0, 10)) throw new Error('A data de nascimento não pode estar no futuro.')
      if (c.id) {
        const x = db.criancas.find(k => k.id === c.id && k.responsavel_id === u.id)
        if (!x) throw new Error('Criança não encontrada')
        Object.assign(x, { nome: c.nome, data_nascimento: c.data_nascimento, cpf: c.cpf || null, cuidados: c.cuidados || null })
      } else db.criancas.push({ id: id(), responsavel_id: u.id, nome: c.nome, data_nascimento: c.data_nascimento, cpf: c.cpf || null, cuidados: c.cuidados || null })
      gravar(db)
    },
    async removerCrianca(cid) {
      const db = ler(); const u = eu(db)
      db.criancas = db.criancas.filter(c => !(c.id === cid && c.responsavel_id === u.id))
      db.solicitacoes = db.solicitacoes.filter(s => s.crianca_id !== cid || db.criancas.some(c => c.id === cid))
      gravar(db)
    },

    async solicitarVaga(p) {
      await espera(); const db = ler(); const u = eu(db)
      const c = db.criancas.find(x => x.id === p.crianca_id && x.responsavel_id === u.id)
      if (!c) throw new Error('Criança não encontrada')
      if (db.solicitacoes.some(s => s.crianca_id === c.id && s.creche_id === p.creche_id && !['recusada', 'cancelada'].includes(s.status)))
        throw new Error('Esta criança já tem um pedido ativo nesta creche.')
      const s: SolDb = { id: id(), crianca_id: c.id, creche_id: p.creche_id, turma_id: null, turno_preferido: p.turno_preferido, observacao: p.observacao || null, status: 'enviada', ultima_nota: null, criado_em: agora(), atualizado_em: agora() }
      db.solicitacoes.push(s)
      db.eventos.push({ solicitacao_id: s.id, status: 'enviada', nota: s.observacao, criado_em: s.criado_em })
      notificarCreche(db, p.creche_id, 'Novo pedido de vaga', `${c.nome} · turno ${p.turno_preferido === 'manha' ? 'manhã' : p.turno_preferido}`, '/creche/pedidos/' + s.id)
      gravar(db)
    },
    async minhasSolicitacoes() {
      await espera(); const db = ler(); const u = eu(db)
      const minhas = new Set(db.criancas.filter(c => c.responsavel_id === u.id).map(c => c.id))
      return db.solicitacoes.filter(s => minhas.has(s.crianca_id)).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em)).map(s => montar(db, s, 'familia'))
    },
    async cancelarSolicitacao(sid) {
      const db = ler(); const u = eu(db)
      const s = db.solicitacoes.find(x => x.id === sid && db.criancas.some(c => c.id === x.crianca_id && c.responsavel_id === u.id))
      if (!s) throw new Error('Pedido não encontrado')
      if (['matriculada', 'recusada', 'cancelada'].includes(s.status)) throw new Error('Este pedido não pode mais ser cancelado')
      Object.assign(s, { status: 'cancelada', atualizado_em: agora(), ultima_nota: 'Cancelado pela família' })
      db.eventos.push({ solicitacao_id: s.id, status: 'cancelada', nota: 'Cancelado pela família', criado_em: agora() })
      notificarCreche(db, s.creche_id, 'Pedido cancelado pela família', null, '/creche/pedidos/' + s.id)
      gravar(db)
    },

    async pedidosDaCreche() {
      await espera(); const db = ler(); const cid = minhaCreche(db)
      return db.solicitacoes.filter(s => s.creche_id === cid && db.criancas.find(c => c.id === s.crianca_id)?.responsavel_id !== 'matriculas-antigas')
        .sort((a, b) => a.criado_em.localeCompare(b.criado_em)).map(s => montar(db, s, 'creche'))
    },
    async atualizarSolicitacao(sid, status, nota, turmaId) {
      await espera(); const db = ler(); const cid = minhaCreche(db)
      const s = db.solicitacoes.find(x => x.id === sid && x.creche_id === cid)
      if (!s) throw new Error('Pedido não encontrado para a sua creche')
      const ok: Record<string, Status[]> = {
        enviada: ['em_analise', 'lista_espera', 'vaga_ofertada', 'recusada'],
        em_analise: ['lista_espera', 'vaga_ofertada', 'recusada'],
        lista_espera: ['vaga_ofertada', 'recusada'],
        vaga_ofertada: ['matriculada', 'lista_espera', 'recusada']
      }
      if (!ok[s.status]?.includes(status)) throw new Error('Essa mudança de etapa não é permitida.')
      const turma = db.turmas.find(t => t.id === (turmaId || s.turma_id) && t.creche_id === cid)
      if (turmaId && !turma) throw new Error('Turma inválida')
      if (status === 'matriculada') {
        if (!turma) throw new Error('Escolha a turma para confirmar a matrícula')
        const ocup = db.solicitacoes.filter(x => x.turma_id === turma.id && x.status === 'matriculada').length + (turma.ocupadas ?? 0)
        if (ocup >= turma.capacidade) throw new Error(`A turma ${turma.nome} está cheia (${ocup} de ${turma.capacidade} vagas ocupadas)`)
      }
      Object.assign(s, { status, turma_id: turmaId || s.turma_id, ultima_nota: nota || null, atualizado_em: agora() })
      db.eventos.push({ solicitacao_id: s.id, status, nota: nota || null, criado_em: agora() })
      const c = db.criancas.find(x => x.id === s.crianca_id)!
      const rot: Record<string, string> = { em_analise: 'está em análise', lista_espera: 'entrou na lista de espera', vaga_ofertada: 'tem vaga! Veja os próximos passos', matriculada: 'foi matriculado(a)', recusada: 'não pôde ser atendido' }
      notificar(db, c.responsavel_id, `Pedido de ${c.nome} ${rot[status]}`, nota || null, '/pedidos/' + s.id)
      gravar(db)
    },
    async salvarTurma(t) {
      const db = ler(); const cid = minhaCreche(db)
      if (!cid) throw new Error('Apenas a direção gerencia turmas')
      if (t.idade_max_meses < t.idade_min_meses) throw new Error('A idade máxima precisa ser maior que a mínima.')
      if (t.id) {
        const x = db.turmas.find(k => k.id === t.id && k.creche_id === cid)
        if (!x) throw new Error('Turma não encontrada')
        Object.assign(x, t)
      } else db.turmas.push({ ...t, id: id(), creche_id: cid })
      gravar(db)
    },
    async removerTurma(tid) {
      const db = ler(); const cid = minhaCreche(db)
      db.turmas = db.turmas.filter(t => !(t.id === tid && t.creche_id === cid))
      db.solicitacoes.forEach(s => { if (s.turma_id === tid) s.turma_id = null })
      gravar(db)
    },
    async atualizarCreche(d) {
      const db = ler(); const cid = minhaCreche(db)
      const c = db.creches.find(x => x.id === cid)!
      Object.assign(c, { telefone: d.telefone, email: d.email, horario_manha: d.horario_manha, horario_tarde: d.horario_tarde, sobre: d.sobre, endereco: d.endereco })
      gravar(db)
    },

    async enviarFotoCreche(foto) {
      const db = ler(); const cid = minhaCreche(db)
      if (!cid) throw new Error('Apenas a direção pode trocar a foto')
      const url = await new Promise<string>((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = falha; r.readAsDataURL(foto) })
      db.creches.find(c => c.id === cid)!.foto_url = url
      gravar(db)
      return url
    },

    async conversas() {
      await espera(); const db = ler(); const u = eu(db)
      return db.conversas.filter(cv => cv.responsavel_id === u.id || (u.papel === 'diretor' && cv.creche_id === u.creche_id))
        .map((cv): Conversa => {
          const cr = db.creches.find(c => c.id === cv.creche_id)!
          const fam = db.usuarios.find(x => x.id === cv.responsavel_id)
          const msgs = db.mensagens.filter(m => m.conversa_id === cv.id)
          const souFamilia = cv.responsavel_id === u.id
          return {
            ...cv, titulo: souFamilia ? cr.nome : fam?.nome || 'Família', subtitulo: souFamilia ? cr.bairro : 'Família',
            ultima_texto: msgs.at(-1)?.texto, nao_lidas: msgs.filter(m => !m.lida_em && m.autor_id !== u.id).length
          }
        }).sort((a, b) => b.ultima_em.localeCompare(a.ultima_em))
    },
    async abrirConversa({ crecheId, responsavelId }) {
      const db = ler(); const u = eu(db)
      let creche = crecheId, resp: string | undefined = u.id
      if (u.papel === 'diretor') {
        creche = u.creche_id!; resp = responsavelId
        const temPedido = db.solicitacoes.some(s => s.creche_id === creche && db.criancas.find(c => c.id === s.crianca_id)?.responsavel_id === resp)
        if (!temPedido) throw new Error('Esta família não tem pedido na sua creche')
      }
      let cv = db.conversas.find(c => c.creche_id === creche && c.responsavel_id === resp)
      if (!cv) { cv = { id: id(), creche_id: creche!, responsavel_id: resp!, ultima_em: agora() }; db.conversas.push(cv); gravar(db) }
      return cv.id
    },
    async mensagens(cid) {
      const db = ler()
      if (!participa(db, cid)) throw new Error('Conversa não encontrada')
      return db.mensagens.filter(m => m.conversa_id === cid)
    },
    async enviarMensagem(cid, texto) {
      const db = ler(); const u = eu(db)
      if (!participa(db, cid)) throw new Error('Conversa não encontrada')
      const t = texto.trim(); if (!t) return
      const m: Mensagem = { id: id(), conversa_id: cid, autor_id: u.id, texto: t.slice(0, 2000), criado_em: agora() }
      db.mensagens.push(m)
      const cv = db.conversas.find(c => c.id === cid)!; cv.ultima_em = m.criado_em
      if (u.id === cv.responsavel_id) notificarCreche(db, cv.creche_id, 'Nova mensagem de ' + (u.nome || 'uma família'), t.slice(0, 120), '/mensagens/' + cid)
      else notificar(db, cv.responsavel_id, 'Nova mensagem de ' + db.creches.find(c => c.id === cv.creche_id)!.nome, t.slice(0, 120), '/mensagens/' + cid)
      gravar(db)
    },
    async marcarLidas(cid) {
      const db = ler(); const u = eu(db)
      if (!participa(db, cid)) return
      let mudou = false
      db.mensagens.forEach(m => { if (m.conversa_id === cid && !m.lida_em && m.autor_id !== u.id) { m.lida_em = agora(); mudou = true } })
      if (mudou) gravar(db)
    },

    async notificacoes() {
      const db = ler(); const u = eu(db)
      return db.notificacoes.filter(n => n.usuario_id === u.id).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, 50)
    },
    async marcarNotificacoesLidas() {
      const db = ler(); const u = eu(db); let mudou = false
      db.notificacoes.forEach(n => { if (n.usuario_id === u.id && !n.lida) { n.lida = true; mudou = true } })
      if (mudou) gravar(db)
    },
    assinar(cb) { ouvintes.add(cb); return () => { ouvintes.delete(cb) } }
  }
}

export function reiniciarDemo() { localStorage.removeItem(CHAVE); location.href = import.meta.env.BASE_URL }
