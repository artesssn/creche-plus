export type Papel = 'responsavel' | 'diretor'
export type Turno = 'manha' | 'tarde' | 'integral'
export type Status =
  | 'enviada' | 'em_analise' | 'lista_espera' | 'vaga_ofertada'
  | 'matriculada' | 'recusada' | 'cancelada'

export interface Perfil {
  id: string
  email?: string
  papel: Papel
  nome: string
  telefone?: string | null
  endereco?: string | null
  bairro?: string | null
  cpf?: string | null
  creche_id?: string | null
}

export interface Creche {
  id: string
  nome: string
  bairro: string
  endereco?: string | null
  cidade: string
  uf: string
  telefone?: string | null
  email?: string | null
  lat?: number | null
  lng?: number | null
  horario_manha?: string | null
  horario_tarde?: string | null
  sobre?: string | null
  foto_url?: string | null
  cor?: string | null
  vagas?: number
  distancia_km?: number | null
}

export interface TurmaVagas {
  turma_id: string
  creche_id: string
  nome: string
  turno: Turno
  idade_min_meses: number
  idade_max_meses: number
  capacidade: number
  matriculadas: number
  vagas: number
}

export interface CrecheDetalhe extends Creche {
  turmas: TurmaVagas[]
  diretores: string[]
}

export interface Crianca {
  id: string
  nome: string
  data_nascimento: string
  cpf?: string | null
  cuidados?: string | null
}

export interface Evento { status: Status; nota?: string | null; criado_em: string }

export interface Solicitacao {
  id: string
  status: Status
  turno_preferido: Turno
  observacao?: string | null
  ultima_nota?: string | null
  criado_em: string
  atualizado_em: string
  crianca: Crianca & { idade_meses?: number }
  creche?: Pick<Creche, 'id' | 'nome' | 'bairro' | 'cor' | 'foto_url'>
  responsavel?: { id: string; nome: string; telefone?: string | null; bairro?: string | null }
  turma?: { id: string; nome: string; turno: Turno } | null
  posicao_fila?: number | null
  eventos: Evento[]
}

export interface Conversa {
  id: string
  creche_id: string
  responsavel_id: string
  titulo: string
  subtitulo: string
  ultima_texto?: string | null
  ultima_em: string
  nao_lidas: number
}

export interface Mensagem {
  id: number | string
  conversa_id: string
  autor_id: string
  texto: string
  criado_em: string
  lida_em?: string | null
}

export interface Notificacao {
  id: number | string
  titulo: string
  texto?: string | null
  link?: string | null
  lida: boolean
  criado_em: string
}

export interface NovaTurma {
  id?: string
  nome: string
  turno: Turno
  idade_min_meses: number
  idade_max_meses: number
  capacidade: number
}

export interface Api {
  modo: 'supabase' | 'demo'
  // conta
  perfilAtual(): Promise<Perfil | null>
  aoMudarSessao(cb: () => void): () => void
  entrar(email: string, senha: string): Promise<void>
  cadastrar(email: string, senha: string, nome: string): Promise<{ precisaConfirmar: boolean }>
  entrarComGoogle(): Promise<void>
  recuperarSenha(email: string): Promise<void>
  sair(): Promise<void>
  atualizarPerfil(dados: Partial<Perfil>): Promise<void>
  // creches
  listarCreches(): Promise<Creche[]>
  creche(id: string): Promise<CrecheDetalhe>
  favoritos(): Promise<string[]>
  alternarFavorito(crecheId: string, favorito: boolean): Promise<void>
  // crianças
  listarCriancas(): Promise<Crianca[]>
  salvarCrianca(c: Partial<Crianca> & { nome: string; data_nascimento: string }): Promise<void>
  removerCrianca(id: string): Promise<void>
  // pedidos (família)
  solicitarVaga(p: { crianca_id: string; creche_id: string; turno_preferido: Turno; observacao?: string }): Promise<void>
  minhasSolicitacoes(): Promise<Solicitacao[]>
  cancelarSolicitacao(id: string): Promise<void>
  // creche (diretor)
  pedidosDaCreche(): Promise<Solicitacao[]>
  atualizarSolicitacao(id: string, status: Status, nota?: string, turmaId?: string | null): Promise<void>
  salvarTurma(t: NovaTurma): Promise<void>
  removerTurma(id: string): Promise<void>
  atualizarCreche(dados: Partial<Creche>): Promise<void>
  /** Envia a foto da fachada da creche do diretor logado e devolve a URL. */
  enviarFotoCreche(foto: Blob): Promise<string>
  // conversas
  conversas(): Promise<Conversa[]>
  abrirConversa(alvo: { crecheId?: string; responsavelId?: string }): Promise<string>
  mensagens(conversaId: string): Promise<Mensagem[]>
  enviarMensagem(conversaId: string, texto: string): Promise<void>
  marcarLidas(conversaId: string): Promise<void>
  // notificações
  notificacoes(): Promise<Notificacao[]>
  marcarNotificacoesLidas(): Promise<void>
  // tempo real: chama cb quando algo relevante muda
  assinar(cb: () => void): () => void
}
