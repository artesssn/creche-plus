import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'
import type { Perfil } from './types'

interface Sessao {
  perfil: Perfil | null
  carregando: boolean
  naoLidas: { mensagens: number; avisos: number }
  recarregar: () => Promise<void>
  versao: number // muda sempre que algo relevante acontece (tempo real)
}

const Ctx = createContext<Sessao>(null!)
export const useSessao = () => useContext(Ctx)

const PENDENTE = 'crecheplus-perfil-pendente'
export function guardarPerfilPendente(d: object) { localStorage.setItem(PENDENTE, JSON.stringify(d)) }

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [versao, setVersao] = useState(0)
  const [naoLidas, setNaoLidas] = useState({ mensagens: 0, avisos: 0 })

  const recarregar = useCallback(async () => {
    try {
      let p = await api.perfilAtual()
      // dados do cadastro guardados enquanto o e-mail era confirmado
      const pend = localStorage.getItem(PENDENTE)
      if (p && pend) {
        localStorage.removeItem(PENDENTE)
        await api.atualizarPerfil(JSON.parse(pend))
        p = await api.perfilAtual()
      }
      setPerfil(p)
      if (p) {
        const [cs, ns] = await Promise.all([api.conversas(), api.notificacoes()])
        setNaoLidas({ mensagens: cs.reduce((s, c) => s + c.nao_lidas, 0), avisos: ns.filter(n => !n.lida).length })
      }
    } catch (e) {
      console.error(e)
    } finally {
      setCarregando(false)
      setVersao(v => v + 1)
    }
  }, [])

  useEffect(() => {
    recarregar()
    const a = api.aoMudarSessao(() => recarregar())
    return a
  }, [recarregar])

  useEffect(() => {
    if (!perfil) return
    return api.assinar(() => recarregar())
  }, [perfil?.id, recarregar])

  return <Ctx.Provider value={{ perfil, carregando, naoLidas, recarregar, versao }}>{children}</Ctx.Provider>
}

/** Carrega dados e recarrega quando algo muda em tempo real. */
export function useDados<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const { versao } = useSessao()
  const [dados, setDados] = useState<T | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    let vivo = true
    fn().then(d => { if (vivo) { setDados(d); setErro(null) } })
      .catch(e => { if (vivo) setErro(e.message) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao, ...deps])
  return { dados, erro, setDados }
}
