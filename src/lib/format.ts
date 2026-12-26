import type { Status, Turno } from './types'

export const STATUS: Record<Status, { rotulo: string; cor: string; fundo: string; explica: string }> = {
  enviada:       { rotulo: 'Enviado',          cor: '#3346C8', fundo: '#E4E8FF', explica: 'A creche recebeu o pedido.' },
  em_analise:    { rotulo: 'Em análise',       cor: '#7A4BD0', fundo: '#EEE5FF', explica: 'A direção está conferindo turma, turno e vagas.' },
  lista_espera:  { rotulo: 'Lista de espera',  cor: '#A2620A', fundo: '#FFF1D9', explica: 'Sem vaga agora. A criança está na fila e você será avisado.' },
  vaga_ofertada: { rotulo: 'Vaga disponível',  cor: '#0B7A55', fundo: '#DBF6EA', explica: 'Tem vaga! Veja os próximos passos e leve os documentos.' },
  matriculada:   { rotulo: 'Matriculado',      cor: '#FFFFFF', fundo: '#0B7A55', explica: 'Matrícula confirmada pela creche.' },
  recusada:      { rotulo: 'Não atendido',     cor: '#B42318', fundo: '#FDE4E1', explica: 'A creche não pôde atender este pedido.' },
  cancelada:     { rotulo: 'Cancelado',        cor: '#555B66', fundo: '#ECEDEF', explica: 'O pedido foi cancelado pela família.' }
}

export const ETAPAS: Status[] = ['enviada', 'em_analise', 'vaga_ofertada', 'matriculada']

export const TURNO: Record<Turno, string> = { manha: 'Manhã', tarde: 'Tarde', integral: 'Integral' }

export function idadeTexto(nasc: string) {
  const n = new Date(nasc + 'T12:00:00'), h = new Date()
  let m = (h.getFullYear() - n.getFullYear()) * 12 + h.getMonth() - n.getMonth()
  if (h.getDate() < n.getDate()) m--
  m = Math.max(m, 0)
  if (m < 1) return 'recém-nascido(a)'
  if (m < 24) return `${m} ${m === 1 ? 'mês' : 'meses'}`
  const a = Math.floor(m / 12), r = m % 12
  return `${a} anos${r ? ` e ${r} ${r === 1 ? 'mês' : 'meses'}` : ''}`
}

export function faixaIdade(min: number, max: number) {
  const f = (m: number) => m < 24 ? `${m}m` : `${Math.floor(m / 12)}a${m % 12 ? ` ${m % 12}m` : ''}`
  return `${f(min)} a ${f(max)}`
}

export function quando(iso: string) {
  const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60) return 'agora'
  if (diff < 3600) return `${Math.floor(diff / 60)} min`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} d`
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export function dataHora(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, r = (x: number) => x * Math.PI / 180
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function km(d?: number | null) {
  if (d == null) return ''
  return d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1).replace('.', ',')} km`
}

export function mascaraTelefone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`
}

export function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function cpfValido(v: string) {
  const d = v.replace(/\D/g, '')
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false
  const dig = (n: number) => {
    let s = 0
    for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i)
    const r = (s * 10) % 11
    return r === 10 ? 0 : r
  }
  return dig(9) === +d[9] && dig(10) === +d[10]
}

/** Links do Google Maps (abrem fora do app; não precisam de chave). */
export const linkStreetView = (lat: number, lng: number) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`
export const linkComoChegar = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
/** Abre a escola no Google Maps pelo nome e endereço: lá aparecem as fotos publicadas no Google. */
export const linkFotosMaps = (c: { nome: string; endereco?: string | null; bairro?: string; cidade?: string; uf?: string }) => {
  const rua = (c.endereco ?? '').split('·')[0].trim()
  const q = [c.nome, rua && !/fictício/i.test(rua) ? rua : c.bairro, `${c.cidade ?? 'Araxá'} - ${c.uf ?? 'MG'}`].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

/** Reduz uma foto para no máximo `max` px no maior lado e devolve um JPEG. */
export async function reduzirFoto(arquivo: File, max = 1200): Promise<Blob> {
  const img = await createImageBitmap(arquivo)
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const cv = document.createElement('canvas')
  cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k)
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
  return new Promise((ok, falha) => cv.toBlob(b => b ? ok(b) : falha(new Error('Não foi possível ler a foto')), 'image/jpeg', 0.85))
}
