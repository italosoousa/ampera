import { useEffect, useRef, useState } from 'react'
import { criarCasa, type CasaApi } from './cenaCasa.ts'
import type { CircuitoId } from './circuitos.ts'
import './CasaCanvas.css'

interface Props {
  ligados: readonly CircuitoId[]
  foco: CircuitoId | null
  /** Quando vira verdadeiro, o telhado sobe e a casa aparece por dentro. */
  aberta: boolean
  /** A pessoa já mexeu nos disjuntores ou na casa. */
  interagiu: boolean
  aoClicarPonto: (id: CircuitoId) => void
  aoClicarQuadro: () => void
  aoAbrir: () => void
}

export function CasaCanvas({ ligados, foco, aberta, interagiu, aoClicarPonto, aoClicarQuadro, aoAbrir }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const casa = useRef<CasaApi | null>(null)
  const retornos = useRef({ aoClicarPonto, aoClicarQuadro, aoAbrir })
  const [semWebGL, setSemWebGL] = useState(false)

  useEffect(() => {
    retornos.current = { aoClicarPonto, aoClicarQuadro, aoAbrir }
  })

  useEffect(() => {
    if (!canvas.current) return
    try {
      casa.current = criarCasa(canvas.current, {
        menosMovimento: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        aoClicarPonto: (id) => retornos.current.aoClicarPonto(id),
        aoClicarQuadro: () => retornos.current.aoClicarQuadro(),
        aoAbrir: () => retornos.current.aoAbrir(),
      })
    } catch {
      setSemWebGL(true)
      return
    }
    return () => {
      casa.current?.destruir()
      casa.current = null
    }
  }, [])

  useEffect(() => {
    if (aberta) casa.current?.abrir()
  }, [aberta])

  useEffect(() => {
    if (interagiu) casa.current?.silenciar()
  }, [interagiu])

  useEffect(() => {
    casa.current?.definirLigados(ligados)
  }, [ligados])

  useEffect(() => {
    casa.current?.definirFoco(foco)
  }, [foco])

  if (semWebGL) {
    return (
      <p className="casa-aviso">
        Este navegador não conseguiu abrir a casa em 3D. Os disjuntores continuam mostrando os dados de cada
        circuito.
      </p>
    )
  }

  return (
    <canvas
      ref={canvas}
      className="casa-canvas"
      role="img"
      aria-label="Casa em 3D vista de cima, sem telhado, com os fios de cada circuito saindo do quadro de distribuição"
    />
  )
}
