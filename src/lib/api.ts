import { criarApiDemo } from './demoApi'
import { criarApiSupabase } from './supabaseApi'
import type { Api } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const api: Api = url && chave && !url.includes('SEU-PROJETO')
  ? criarApiSupabase(url, chave)
  : criarApiDemo()
