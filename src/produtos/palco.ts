import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CHAO } from './modelos.ts'

/* Luz, câmera e sombra usadas tanto na vitrine do catálogo quanto no visualizador da página do produto,
   para o mesmo produto ter a mesma cara nos dois lugares. */

export const ALVO_DO_PALCO = new THREE.Vector3(0, -0.02, 0)

export function criarCameraDoPalco(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50)
  camera.position.set(0, 0.75, 4.7)
  return camera
}

export function montarPalco(cena: THREE.Scene, renderizador: THREE.WebGLRenderer): void {
  // Um estúdio em volta do produto: é o que o metal e o plástico liso refletem
  const gerador = new THREE.PMREMGenerator(renderizador)
  const estudio = new RoomEnvironment()
  cena.environment = gerador.fromScene(estudio, 0.04).texture
  cena.environmentIntensity = 0.32
  estudio.dispose()
  gerador.dispose()

  cena.add(new THREE.HemisphereLight(0xffffff, 0xb9c6d4, 0.7))
  const principal = new THREE.DirectionalLight(0xffffff, 2.1)
  principal.position.set(3, 5, 4)
  const contra = new THREE.DirectionalLight(0xffffff, 0.7)
  contra.position.set(-4, 2, -3)
  cena.add(principal, contra)

  // Sombra de contato: uma mancha suave sob o produto
  const tela = document.createElement('canvas')
  tela.width = tela.height = 128
  const ctx = tela.getContext('2d')
  if (ctx) {
    const degrade = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
    degrade.addColorStop(0, 'rgba(20, 35, 59, 0.34)')
    degrade.addColorStop(1, 'rgba(20, 35, 59, 0)')
    ctx.fillStyle = degrade
    ctx.fillRect(0, 0, 128, 128)
  }
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tela), transparent: true, depthWrite: false }),
  )
  sombra.rotation.x = -Math.PI / 2
  sombra.position.y = CHAO - 0.01
  cena.add(sombra)
}
