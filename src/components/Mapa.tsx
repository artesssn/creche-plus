import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import type { Creche } from '../lib/types'

export const CENTRO_PADRAO = { lat: 2.8235, lng: -60.6758 } // Boa Vista/RR

/** Localização do usuário (se ele permitir); senão, o centro da cidade. */
export function useLocalizacao() {
  const [pos, setPos] = useState<{ lat: number; lng: number; real: boolean }>(() => {
    const s = sessionStorage.getItem('crecheplus-pos')
    return s ? JSON.parse(s) : { ...CENTRO_PADRAO, real: false }
  })
  useEffect(() => {
    if (pos.real || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      p => {
        const n = { lat: p.coords.latitude, lng: p.coords.longitude, real: true }
        sessionStorage.setItem('crecheplus-pos', JSON.stringify(n)); setPos(n)
      },
      () => {}, { timeout: 8000, maximumAge: 600000 }
    )
  }, [pos.real])
  return pos
}

export function Mapa({ creches, selecionada, aoSelecionar, voce, className }: {
  creches: Creche[]; selecionada?: string | null; aoSelecionar?: (id: string) => void
  voce?: { lat: number; lng: number; real: boolean }; className?: string
}) {
  const div = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    if (!div.current || mapa.current) return
    mapa.current = L.map(div.current, { zoomControl: false, attributionControl: true })
      .setView([CENTRO_PADRAO.lat, CENTRO_PADRAO.lng], 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap'
    }).addTo(mapa.current)
    camada.current = L.layerGroup().addTo(mapa.current)
    return () => { mapa.current?.remove(); mapa.current = null }
  }, [])

  useEffect(() => {
    const m = mapa.current, g = camada.current
    if (!m || !g) return
    g.clearLayers()
    const pontos: L.LatLngExpression[] = []
    for (const c of creches) {
      if (c.lat == null || c.lng == null) continue
      const ativo = c.id === selecionada
      const html = `<div class="pino${ativo ? ' ativo' : ''}">🏠 ${ativo ? c.nome : c.nome.replace(/^Creche /, '')}</div>`
      L.marker([c.lat, c.lng], { icon: L.divIcon({ html, className: '', iconSize: [0, 0] }), zIndexOffset: ativo ? 1000 : 0, title: c.nome, keyboard: true })
        .on('click', () => aoSelecionar?.(c.id)).addTo(g)
      pontos.push([c.lat, c.lng])
    }
    if (voce?.real) {
      L.marker([voce.lat, voce.lng], { icon: L.divIcon({ html: '<div class="pino-voce"></div>', className: '', iconSize: [0, 0] }), title: 'Você está aqui' }).addTo(g)
      pontos.push([voce.lat, voce.lng])
    }
    const sel = creches.find(c => c.id === selecionada)
    if (sel?.lat != null && sel.lng != null) m.setView([sel.lat, sel.lng], Math.max(m.getZoom(), 14), { animate: true })
    else if (pontos.length) m.fitBounds(L.latLngBounds(pontos), { padding: [40, 40], maxZoom: 15 })
  }, [creches, selecionada, voce?.lat, voce?.lng, voce?.real, aoSelecionar])

  return <div ref={div} className={'mapa ' + (className ?? '')} />
}
