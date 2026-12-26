import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { distanciaKm } from '../lib/format'
import type { Creche } from '../lib/types'

export const CENTRO_PADRAO = { lat: -19.5933, lng: -46.9405 } // Araxá/MG (usado até a pessoa permitir a localização)
export const RAIO_PERTO_KM = 30

export type StatusLocal = 'ocioso' | 'buscando' | 'ok' | 'negado' | 'indisponivel'
export interface Posicao { lat: number; lng: number; real: boolean; precisao?: number }

const CHAVE_POS = 'crecheplus-pos'

/**
 * Localização da pessoa. Se ela já deu permissão antes, pega sozinha;
 * senão espera o `pedir()` (botão "Usar minha localização") ou o pedido automático do mapa.
 */
export function useLocalizacao(pedirAoAbrir = false) {
  const [pos, setPos] = useState<Posicao>(() => {
    try { const s = sessionStorage.getItem(CHAVE_POS); if (s) return JSON.parse(s) } catch { /* sem storage */ }
    return { ...CENTRO_PADRAO, real: false }
  })
  const [status, setStatus] = useState<StatusLocal>(pos.real ? 'ok' : 'ocioso')

  const pedir = useCallback(() => {
    if (!('geolocation' in navigator)) { setStatus('indisponivel'); return }
    setStatus('buscando')
    navigator.geolocation.getCurrentPosition(
      p => {
        const n = { lat: p.coords.latitude, lng: p.coords.longitude, real: true, precisao: p.coords.accuracy }
        try { sessionStorage.setItem(CHAVE_POS, JSON.stringify(n)) } catch { /* sem storage */ }
        setPos(n); setStatus('ok')
      },
      e => setStatus(e.code === e.PERMISSION_DENIED ? 'negado' : 'indisponivel'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }
    )
  }, [])

  useEffect(() => {
    if (pos.real) return
    const perm = (navigator as Navigator & { permissions?: Permissions }).permissions
    if (perm?.query) {
      perm.query({ name: 'geolocation' as PermissionName }).then(r => {
        if (r.state === 'granted' || (r.state === 'prompt' && pedirAoAbrir)) pedir()
        else if (r.state === 'denied') setStatus('negado')
      }).catch(() => { if (pedirAoAbrir) pedir() })
    } else if (pedirAoAbrir) pedir()
  }, [pos.real, pedirAoAbrir, pedir])

  return { pos, status, pedir }
}

/** Creches a até `raio` km da pessoa, da mais perto para a mais longe. */
export function crechesPerto(creches: Creche[], pos: Posicao, raio = RAIO_PERTO_KM) {
  return creches
    .filter(c => c.lat != null && c.lng != null && distanciaKm(pos, { lat: c.lat, lng: c.lng! }) <= raio)
    .sort((a, b) => (a.distancia_km ?? 0) - (b.distancia_km ?? 0))
}

export function Mapa({ creches, selecionada, aoSelecionar, voce, centralizar = 0, className }: {
  creches: Creche[]; selecionada?: string | null; aoSelecionar?: (id: string) => void
  voce?: Posicao
  /** Mude este número para o mapa voltar a enquadrar (ex.: botão "minha localização"). */
  centralizar?: number
  className?: string
}) {
  const div = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.LayerGroup | null>(null)
  const ultimoEnquadre = useRef('')

  useEffect(() => {
    if (!div.current || mapa.current) return
    mapa.current = L.map(div.current, { zoomControl: false, attributionControl: true })
      .setView([CENTRO_PADRAO.lat, CENTRO_PADRAO.lng], 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap'
    }).addTo(mapa.current)
    camada.current = L.layerGroup().addTo(mapa.current)
    const marcarZoom = () => { const m = mapa.current; if (m) m.getContainer().classList.toggle('zoom-longe', m.getZoom() < 16) }
    mapa.current.on('zoomend', marcarZoom); marcarZoom()
    const ro = new ResizeObserver(() => mapa.current?.invalidateSize())
    ro.observe(div.current)
    return () => { ro.disconnect(); mapa.current?.remove(); mapa.current = null }
  }, [])

  // desenha os pinos (sem mexer no enquadramento)
  useEffect(() => {
    const g = camada.current
    if (!g) return
    g.clearLayers()
    for (const c of creches) {
      if (c.lat == null || c.lng == null) continue
      const ativo = c.id === selecionada
      const curto = c.nome.replace(/^(Creche|CEMEI|CMEI|Escola Municipal( Infantil| de Educação Infantil)?|Escola Infantil|Colégio) /, '')
      const nome = (ativo ? c.nome : curto).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`)
      const html = `<div class="pino${ativo ? ' ativo' : ''}"><span class="pino-ic">🏠</span><span class="pino-nome">${nome}</span></div>`
      L.marker([c.lat, c.lng], { icon: L.divIcon({ html, className: '', iconSize: [0, 0] }), zIndexOffset: ativo ? 1000 : 0, title: c.nome, keyboard: true })
        .on('click', () => aoSelecionar?.(c.id)).addTo(g)
    }
    if (voce?.real) {
      if (voce.precisao && voce.precisao < 2000)
        L.circle([voce.lat, voce.lng], { radius: voce.precisao, color: '#1A73E8', weight: 1, fillOpacity: 0.08, interactive: false }).addTo(g)
      L.marker([voce.lat, voce.lng], { icon: L.divIcon({ html: '<div class="pino-voce"></div>', className: '', iconSize: [0, 0] }), title: 'Você está aqui', zIndexOffset: 500 }).addTo(g)
    }
  }, [creches, selecionada, voce?.lat, voce?.lng, voce?.real, voce?.precisao, aoSelecionar])

  // vai até a creche escolhida
  useEffect(() => {
    const m = mapa.current
    const sel = creches.find(c => c.id === selecionada)
    if (m && sel?.lat != null && sel.lng != null) m.setView([sel.lat, sel.lng], Math.max(m.getZoom(), 15), { animate: true })
  }, [selecionada, creches])

  // enquadra só quando muda o motivo: chegou a localização, mudou a lista ou pediram para centralizar.
  // Assim o mapa não "puxa" de volta enquanto a pessoa arrasta.
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    const chave = `${voce?.real ? `${voce.lat.toFixed(3)},${voce.lng.toFixed(3)}` : 'sem-local'}|${creches.map(c => c.id).join(',')}|${centralizar}`
    if (chave === ultimoEnquadre.current) return
    ultimoEnquadre.current = chave

    if (voce?.real) {
      // ao redor da pessoa: ela + as creches até ~8 km; sem nenhuma perto, só o bairro dela
      const perto = creches.filter(c => c.lat != null && c.lng != null && distanciaKm(voce, { lat: c.lat, lng: c.lng! }) <= 8)
      if (perto.length) {
        m.fitBounds(L.latLngBounds([[voce.lat, voce.lng], ...perto.map(c => [c.lat!, c.lng!] as L.LatLngTuple)]), { padding: [50, 50], maxZoom: 15 })
      } else m.setView([voce.lat, voce.lng], 14)
      return
    }
    // sem localização: abre na cidade padrão (as creches dela); se ela não tiver nenhuma, mostra todas
    const comCoord = creches.filter(c => c.lat != null && c.lng != null)
    const naCidade = comCoord.filter(c => distanciaKm(CENTRO_PADRAO, { lat: c.lat!, lng: c.lng! }) <= RAIO_PERTO_KM)
    const alvo = naCidade.length ? naCidade : comCoord
    if (alvo.length) m.fitBounds(L.latLngBounds(alvo.map(c => [c.lat!, c.lng!] as L.LatLngTuple)), { padding: [50, 50], maxZoom: 15 })
    else m.setView([CENTRO_PADRAO.lat, CENTRO_PADRAO.lng], 13)
  }, [creches, voce?.real, voce?.lat, voce?.lng, centralizar])

  return <div ref={div} className={'mapa ' + (className ?? '')} />
}
