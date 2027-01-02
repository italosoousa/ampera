import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { descartarModelo } from './modelos.ts'
import { ALVO_DO_PALCO, criarCameraDoPalco, montarPalco } from './palco.ts'

export interface Visualizador {
  /** Troca o modelo em cena. O anterior é descartado. */
  mostrar: (modelo: THREE.Group) => void
  destruir: () => void
}

/** O modelo grande da página do produto: a pessoa arrasta para girar e ver de todos os lados. */
export function criarVisualizador(canvas: HTMLCanvasElement, menosMovimento: boolean): Visualizador {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  const cena = new THREE.Scene()
  montarPalco(cena, renderizador)
  const camera = criarCameraDoPalco()

  const controles = new OrbitControls(camera, canvas)
  controles.target.copy(ALVO_DO_PALCO)
  controles.enableZoom = false
  controles.enablePan = false
  controles.enableDamping = true
  controles.dampingFactor = 0.08
  controles.rotateSpeed = 0.8
  controles.minPolarAngle = 0.5
  controles.maxPolarAngle = 1.75
  // Gira sozinho, devagar, até a pessoa pegar o produto
  controles.autoRotate = !menosMovimento
  controles.autoRotateSpeed = 1.4
  const pararDeGirar = () => {
    controles.autoRotate = false
  }
  controles.addEventListener('start', pararDeGirar)
  // No celular, arrastar para o lado gira e arrastar na vertical rola a página
  canvas.style.touchAction = 'pan-y'
  canvas.style.cursor = 'grab'

  let atual: THREE.Group | null = null

  const ajustarTamanho = () => {
    const largura = canvas.clientWidth
    const altura = canvas.clientHeight
    if (largura === 0 || altura === 0) return
    renderizador.setSize(largura, altura, false)
    camera.aspect = largura / altura
    // Em área estreita, afasta a câmera para o produto não cortar nas laterais
    const distancia = 4.76 / Math.min(1, camera.aspect)
    const desvio = camera.position.clone().sub(controles.target).setLength(distancia)
    camera.position.copy(controles.target).add(desvio)
    camera.updateProjectionMatrix()
  }
  const observadorDeTamanho = new ResizeObserver(ajustarTamanho)
  observadorDeTamanho.observe(canvas)
  ajustarTamanho()

  let naTela = true
  const observadorDeTela = new IntersectionObserver(([entrada]) => {
    naTela = entrada.isIntersecting
  })
  observadorDeTela.observe(canvas)

  renderizador.setAnimationLoop(() => {
    if (!naTela || document.hidden) return
    controles.update()
    renderizador.render(cena, camera)
  })

  return {
    mostrar(modelo) {
      if (atual) {
        cena.remove(atual)
        descartarModelo(atual)
        // Ao trocar de modelo, a câmera volta para a frente: o novo aparece do lado pensado para ele,
        // e não do ângulo em que o giro automático tinha deixado o anterior
        const distancia = camera.position.distanceTo(controles.target)
        const frente = criarCameraDoPalco().position.sub(controles.target).setLength(distancia)
        camera.position.copy(controles.target).add(frente)
      }
      atual = modelo
      modelo.rotation.y = -0.45
      cena.add(modelo)
    },

    destruir() {
      renderizador.setAnimationLoop(null)
      observadorDeTamanho.disconnect()
      observadorDeTela.disconnect()
      controles.removeEventListener('start', pararDeGirar)
      controles.dispose()
      if (atual) descartarModelo(atual)
      cena.environment?.dispose()
      renderizador.dispose()
    },
  }
}
