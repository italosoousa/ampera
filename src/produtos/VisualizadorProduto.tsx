import { useEffect, useRef, useState } from 'react'
import { criarCorteDoCabo, criarModelo } from './modelos.ts'
import type { Modelo } from './produtos.ts'
import { criarVisualizador, type Visualizador } from './visualizador.ts'

export type Vista = 'produto' | 'corte'

interface Props {
  modelo: Modelo
  vista: Vista
  descricao: string
}

export function VisualizadorProduto({ modelo, vista, descricao }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const visualizador = useRef<Visualizador | null>(null)
  const [semWebGL, setSemWebGL] = useState(false)

  useEffect(() => {
    if (!canvas.current) return
    try {
      visualizador.current = criarVisualizador(
        canvas.current,
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      )
    } catch {
      setSemWebGL(true)
      return
    }
    return () => {
      visualizador.current?.destruir()
      visualizador.current = null
    }
  }, [])

  useEffect(() => {
    const peca =
      vista === 'corte' && modelo.tipo === 'cabo' ? criarCorteDoCabo(modelo.cor, modelo.bitola) : criarModelo(modelo)
    visualizador.current?.mostrar(peca)
  }, [modelo, vista])

  if (semWebGL) {
    return <p className="visualizador-aviso">Este navegador não conseguiu abrir o modelo em 3D.</p>
  }

  return <canvas ref={canvas} className="visualizador-canvas" role="img" aria-label={descricao} />
}
