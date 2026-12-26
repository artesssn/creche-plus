import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Api, Creche, CrecheDetalhe, Perfil, Solicitacao, TurmaVagas } from './types'

function erro(e: { message: string } | null) {
  if (e) throw new Error(traduzir(e.message))
}

function traduzir(msg: string) {
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/User already registered/i.test(msg)) return 'Este e-mail já tem cadastro. Entre com sua senha.'
  if (/Password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/Email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/solicitacao_ativa_unica/.test(msg)) return 'Esta criança já tem um pedido ativo nesta creche.'
  return msg
}

export function criarApiSupabase(url: string, chave: string): Api {
  const sb: SupabaseClient = createClient(url, chave)

  async function uid() {
    const { data } = await sb.auth.getSession()
    return data.session?.user.id ?? null
  }

  return {
    modo: 'supabase',

    async perfilAtual() {
      const { data } = await sb.auth.getSession()
      const user = data.session?.user
      if (!user) return null
      const { data: p, error } = await sb.from('perfis').select('*').eq('id', user.id).maybeSingle()
      erro(error)
      if (!p) return null
      return { ...(p as Perfil), email: user.email }
    },

    aoMudarSessao(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb())
      return () => data.subscription.unsubscribe()
    },

    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha })
      erro(error)
    },

    async cadastrar(email, senha, nome) {
      const { data, error } = await sb.auth.signUp({
        email, password: senha,
        options: { data: { nome }, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL }
      })
      erro(error)
      return { precisaConfirmar: !data.session }
    },

    async entrarComGoogle() {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: window.location.origin + import.meta.env.BASE_URL }
      })
      erro(error)
    },

    async recuperarSenha(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + import.meta.env.BASE_URL + 'perfil' })
      erro(error)
    },

    async sair() {
      await sb.auth.signOut()
    },

    async atualizarPerfil(d) {
      const id = await uid()
      const { error } = await sb.from('perfis').update({
        nome: d.nome, telefone: d.telefone, endereco: d.endereco, bairro: d.bairro, cpf: d.cpf
      }).eq('id', id!)
      erro(error)
    },

    async listarCreches() {
      const [{ data: cs, error: e1 }, { data: vs, error: e2 }] = await Promise.all([
        sb.from('creches').select('*').order('nome'),
        sb.rpc('creches_com_vagas')
      ])
      erro(e1); erro(e2)
      const vagas = new Map((vs as { id: string; vagas: number }[]).map(v => [v.id, v.vagas]))
      return (cs as Creche[]).map(c => ({ ...c, vagas: vagas.get(c.id) ?? 0 }))
    },

    async creche(id) {
      const [{ data: c, error: e1 }, { data: t, error: e2 }, { data: d, error: e3 }] = await Promise.all([
        sb.from('creches').select('*').eq('id', id).single(),
        sb.rpc('vagas_turmas', { p_creche: id }),
        sb.rpc('diretores_da_creche', { p_creche: id })
      ])
      erro(e1); erro(e2); erro(e3)
      const turmas = t as TurmaVagas[]
      return {
        ...(c as Creche),
        vagas: turmas.reduce((s, x) => s + x.vagas, 0),
        turmas,
        diretores: (d as { nome: string }[]).map(x => x.nome)
      } as CrecheDetalhe
    },

    async favoritos() {
      const { data, error } = await sb.from('favoritos').select('creche_id')
      erro(error)
      return (data ?? []).map(f => f.creche_id as string)
    },

    async alternarFavorito(crecheId, favorito) {
      if (favorito) {
        const { error } = await sb.from('favoritos').upsert({ creche_id: crecheId })
        erro(error)
      } else {
        const { error } = await sb.from('favoritos').delete().eq('creche_id', crecheId)
        erro(error)
      }
    },

    async listarCriancas() {
      const { data, error } = await sb.from('criancas').select('*').order('criado_em')
      erro(error)
      return data ?? []
    },

    async salvarCrianca(c) {
      const linha = { nome: c.nome, data_nascimento: c.data_nascimento, cpf: c.cpf || null, cuidados: c.cuidados || null }
      const { error } = c.id
        ? await sb.from('criancas').update(linha).eq('id', c.id)
        : await sb.from('criancas').insert(linha)
      erro(error)
    },

    async removerCrianca(id) {
      const { error } = await sb.from('criancas').delete().eq('id', id)
      erro(error)
    },

    async solicitarVaga(p) {
      const { error } = await sb.from('solicitacoes').insert({ ...p, observacao: p.observacao || null })
      erro(error)
    },

    async minhasSolicitacoes() {
      const { data, error } = await sb.rpc('minhas_solicitacoes')
      erro(error)
      return data as Solicitacao[]
    },

    async cancelarSolicitacao(id) {
      const { error } = await sb.rpc('cancelar_solicitacao', { p_id: id })
      erro(error)
    },

    async pedidosDaCreche() {
      const { data, error } = await sb.rpc('pedidos_da_creche')
      erro(error)
      return data as Solicitacao[]
    },

    async atualizarSolicitacao(id, status, nota, turmaId) {
      const { error } = await sb.rpc('atualizar_solicitacao', {
        p_id: id, p_status: status, p_nota: nota || null, p_turma: turmaId || null
      })
      erro(error)
    },

    async salvarTurma(t) {
      const p = await this.perfilAtual()
      const linha = { ...t, creche_id: p?.creche_id }
      const { error } = t.id
        ? await sb.from('turmas').update(linha).eq('id', t.id)
        : await sb.from('turmas').insert(linha)
      erro(error)
    },

    async removerTurma(id) {
      const { error } = await sb.from('turmas').delete().eq('id', id)
      erro(error)
    },

    async atualizarCreche(d) {
      const p = await this.perfilAtual()
      const { error } = await sb.from('creches').update({
        telefone: d.telefone, email: d.email, horario_manha: d.horario_manha,
        horario_tarde: d.horario_tarde, sobre: d.sobre, endereco: d.endereco
      }).eq('id', p!.creche_id!)
      erro(error)
    },

    async enviarFotoCreche(foto) {
      const p = await this.perfilAtual()
      if (!p?.creche_id) throw new Error('Apenas a direção pode trocar a foto')
      const caminho = `${p.creche_id}/fachada-${Date.now()}.jpg`
      const { error } = await sb.storage.from('fotos').upload(caminho, foto, { contentType: 'image/jpeg', upsert: true })
      erro(error)
      const url = sb.storage.from('fotos').getPublicUrl(caminho).data.publicUrl
      const { error: e2 } = await sb.from('creches').update({ foto_url: url }).eq('id', p.creche_id)
      erro(e2)
      return url
    },

    async conversas() {
      const { data, error } = await sb.rpc('minhas_conversas')
      erro(error)
      return data ?? []
    },

    async abrirConversa({ crecheId, responsavelId }) {
      const { data, error } = await sb.rpc('abrir_conversa', {
        p_creche: crecheId ?? null, p_responsavel: responsavelId ?? null
      })
      erro(error)
      return data as string
    },

    async mensagens(conversaId) {
      const { data, error } = await sb.from('mensagens').select('*')
        .eq('conversa_id', conversaId).order('criado_em').limit(500)
      erro(error)
      return data ?? []
    },

    async enviarMensagem(conversaId, texto) {
      const { error } = await sb.from('mensagens').insert({ conversa_id: conversaId, texto })
      erro(error)
    },

    async marcarLidas(conversaId) {
      const { error } = await sb.rpc('marcar_lidas', { p_conversa: conversaId })
      erro(error)
    },

    async notificacoes() {
      const { data, error } = await sb.from('notificacoes').select('*')
        .order('criado_em', { ascending: false }).limit(50)
      erro(error)
      return data ?? []
    },

    async marcarNotificacoesLidas() {
      const { error } = await sb.from('notificacoes').update({ lida: true }).eq('lida', false)
      erro(error)
    },

    assinar(cb) {
      // RLS filtra os eventos: cada pessoa só recebe o que pode ver.
      const canal = sb.channel('creche-plus-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensagens' }, () => cb())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificacoes' }, () => cb())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitacoes' }, () => cb())
        .subscribe()
      return () => { sb.removeChannel(canal) }
    }
  }
}
