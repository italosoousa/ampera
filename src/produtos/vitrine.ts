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
    montarPalco(cena)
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

export function colocarNaVitrine(canvas: HTMLCanvasElement, modelo: Modelo, anguloInicial = 0): ItemDaVitrine {
  if (palco === undefined) palco = criarPalco()
  const ctx = canvas.getContext('2d')
  if (!palco || !ctx) return { girarPara: () => {}, remover: () => {} }

  const item: Item = {
    canvas,
    ctx,
    modelo: criarModelo(modelo),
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
