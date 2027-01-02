import * as THREE from 'three'
import { criarModelo, descartarModelo } from './modelos.ts'
import { ALVO_DO_PALCO, criarCameraDoPalco, montarPalco } from './palco.ts'
import type { Modelo } from './produtos.ts'

/* A vitrine desenha todos os produtos do catálogo com um único renderizador WebGL.
   Cada cartão tem um canvas 2D comum, que recebe a imagem pronta. Assim a página não
   esbarra no limite de contextos WebGL do navegador e só redesenha o que mudou. */

export interface ItemDaVitrine {
  /** Gira o produto até este ângulo, em radianos, com suavidade. */
  girarPara: (angulo: number) => void
  remover: () => void
}

interface Item {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  modelo: THREE.Group
  alvo: number
  atual: number
  naTela: boolean
  sujo: boolean
}

interface Palco {
  renderizador: THREE.WebGLRenderer
  cena: THREE.Scene
  camera: THREE.PerspectiveCamera
}

const itens = new Set<Item>()
const porCanvas = new Map<Element, Item>()
let palco: Palco | null | undefined
let quadroPedido = 0
let ultimoQuadro = 0

function criarPalco(): Palco | null {
  try {
    const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    const cena = new THREE.Scene()
    const camera = criarCameraDoPalco()
    camera.lookAt(ALVO_DO_PALCO)
    montarPalco(cena, renderizador)
    return { renderizador, cena, camera }
  } catch {
    return null
  }
}

function desenhar(item: Item, p: Palco) {
  const { width, height } = item.canvas
  if (width === 0 || height === 0) return
  const tamanho = p.renderizador.getSize(new THREE.Vector2())
  if (tamanho.x !== width || tamanho.y !== height) {
    p.renderizador.setPixelRatio(1)
    p.renderizador.setSize(width, height, false)
    p.camera.aspect = width / height
    p.camera.updateProjectionMatrix()
  }
  for (const outro of itens) outro.modelo.visible = outro === item
  item.modelo.rotation.y = item.atual
  p.renderizador.render(p.cena, p.camera)
  item.ctx.clearRect(0, 0, width, height)
  item.ctx.drawImage(p.renderizador.domElement, 0, 0, width, height)
  item.sujo = false
}

function quadro(agora: number) {
  quadroPedido = 0
  if (!palco) return
  const dt = Math.min((agora - ultimoQuadro) / 1000, 0.05)
  ultimoQuadro = agora
  const suavizacao = 1 - Math.exp(-dt * 9)
  let falta = false

  for (const item of itens) {
    if (!item.naTela) continue
    const diferenca = item.alvo - item.atual
    if (Math.abs(diferenca) > 0.002) {
      item.atual += diferenca * suavizacao
      item.sujo = true
      falta = true
    }
    if (item.sujo) desenhar(item, palco)
  }

  if (falta) pedirQuadro()
}

function pedirQuadro() {
  if (quadroPedido) return
  ultimoQuadro = performance.now()
  quadroPedido = requestAnimationFrame(quadro)
}

const observadorDeTela = new IntersectionObserver(
  (entradas) => {
    for (const entrada of entradas) {
      const item = porCanvas.get(entrada.target)
      if (!item) continue
      item.naTela = entrada.isIntersecting
      if (item.naTela) item.sujo = true
    }
    pedirQuadro()
  },
  { rootMargin: '120px' },
)

const observadorDeTamanho = new ResizeObserver((entradas) => {
  for (const entrada of entradas) {
    const item = porCanvas.get(entrada.target)
    if (!item) continue
    const densidade = Math.min(window.devicePixelRatio, 2)
    item.canvas.width = Math.round(entrada.contentRect.width * densidade)
    item.canvas.height = Math.round(entrada.contentRect.height * densidade)
    item.sujo = true
  }
  pedirQuadro()
})

/* Sem WebGL não há modelo 3D. Para o quadro do produto não ficar vazio, entra um desenho simples
   de traço, um por tipo de produto, numa grade de 24 por 24. */
const TRACOS: Record<Modelo['tipo'], string> = {
  cabo: 'M11 3a8 8 0 100 16 8 8 0 000-16zM11 6a5 5 0 100 10 5 5 0 000-10zM11 9a2 2 0 100 4 2 2 0 000-4zM19 11v10',
  eletroduto: 'M3 8h18v8H3zM7 8v8M11 8v8M15 8v8M19 8v8',
  tomada:
    'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zM12 6.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM9 11.5v1M15 11.5v1M12 13v1',
  interruptor: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zM9.5 7h5v10h-5zM9.5 12h5',
  disjuntor: 'M7 3h10v18H7zM10 10h4v5h-4zM10 6.5h4M10 18h4',
  dr: 'M4 3h16v18H4zM7 10h4v5H7zM7 6.5h4M16 7a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM14.5 15h3',
  quadro: 'M3 4h18v16H3zM6 9h12v6H6zM9 9v6M12 9v6M15 9v6',
  lampada: 'M12 3a6 6 0 00-3.5 10.9V16h7v-2.1A6 6 0 0012 3zM9.5 18.5h5M10.5 21h3',
}

function desenharTraco(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, tipo: Modelo['tipo']) {
  const { width, height } = canvas
  if (width === 0 || height === 0) return
  const lado = Math.min(width, height) * 0.42
  ctx.setTransform(lado / 24, 0, 0, lado / 24, (width - lado) / 2, (height - lado) / 2)
  ctx.clearRect(-24, -24, 72, 72)
  ctx.strokeStyle = 'rgba(14, 27, 77, 0.55)'
  ctx.lineWidth = 1.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(TRACOS[tipo]))
}

function colocarTraco(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, tipo: Modelo['tipo']): ItemDaVitrine {
  const observador = new ResizeObserver(([entrada]) => {
    const densidade = Math.min(window.devicePixelRatio, 2)
    canvas.width = Math.round(entrada.contentRect.width * densidade)
    canvas.height = Math.round(entrada.contentRect.height * densidade)
    desenharTraco(canvas, ctx, tipo)
  })
  observador.observe(canvas)
  return { girarPara: () => {}, remover: () => observador.disconnect() }
}

export function colocarNaVitrine(canvas: HTMLCanvasElement, modelo: Modelo, anguloInicial = 0): ItemDaVitrine {
  if (palco === undefined) palco = criarPalco()
  const ctx = canvas.getContext('2d')
  if (!ctx) return { girarPara: () => {}, remover: () => {} }
  if (!palco) return colocarTraco(canvas, ctx, modelo.tipo)

  const item: Item = {
    canvas,
    ctx,
    // O modelo pode chegar depois da página: quando chega, o cartão é desenhado de novo
    modelo: criarModelo(modelo, () => {
      item.sujo = true
      pedirQuadro()
    }),
    alvo: anguloInicial,
    atual: anguloInicial,
    naTela: false,
    sujo: true,
  }
  item.modelo.visible = false
  palco.cena.add(item.modelo)
  itens.add(item)
  porCanvas.set(canvas, item)
  observadorDeTela.observe(canvas)
  observadorDeTamanho.observe(canvas)

  return {
    girarPara(angulo) {
      item.alvo = angulo
      pedirQuadro()
    },
    remover() {
      observadorDeTela.unobserve(canvas)
      observadorDeTamanho.unobserve(canvas)
      itens.delete(item)
      porCanvas.delete(canvas)
      palco?.cena.remove(item.modelo)
      descartarModelo(item.modelo)
    },
  }
}
