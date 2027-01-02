import * as THREE from 'three'
import type { Cenario } from './cenario.ts'
import { ALTURA_PAREDE } from './circuitos.ts'
import { criarJardim, decorarCasa } from './jardim.ts'

/* O cenário antigo, montado por código com formas simples. Só entra em cena quando o modelo feito no
   Blender (public/modelos/casa.glb) não carrega: a casa fica mais simples, mas tudo continua funcionando. */

const TINTA = 0x0e1b4d

export function criarCenarioPorCodigo(casa: THREE.Group, menosMovimento: boolean): Cenario {
  const jardim = criarJardim(casa, menosMovimento)

  const laje = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.2, 7.5),
    new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.9 }),
  )
  laje.position.y = -0.1
  laje.receiveShadow = true
  laje.castShadow = true
  casa.add(laje)
  decorarCasa(casa, ALTURA_PAREDE)

  const materialDaParede = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  })
  const materialDaAresta = new THREE.LineBasicMaterial({ color: TINTA, transparent: true, opacity: 0.62 })
  const ESPESSURA = 0.14

  /** Uma parede reta entre dois pontos do chão. */
  const parede = (x1: number, z1: number, x2: number, z2: number) => {
    const aoLongoDeX = z1 === z2
    const comprimento = (aoLongoDeX ? Math.abs(x2 - x1) : Math.abs(z2 - z1)) + ESPESSURA
    const geometria = new THREE.BoxGeometry(
      aoLongoDeX ? comprimento : ESPESSURA,
      ALTURA_PAREDE,
      aoLongoDeX ? ESPESSURA : comprimento,
    )
    const malha = new THREE.Mesh(geometria, materialDaParede)
    malha.position.set((x1 + x2) / 2, ALTURA_PAREDE / 2, (z1 + z2) / 2)
    malha.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometria), materialDaAresta))
    casa.add(malha)
  }

  // Contorno
  parede(-5, -3.5, 5, -3.5)
  parede(-5, 3.5, 0.3, 3.5)
  parede(1.4, 3.5, 5, 3.5)
  parede(-5, -3.5, -5, 3.5)
  parede(5, -3.5, 5, 3.5)
  // Divisórias, com os vãos das portas
  parede(-5, -0.5, -1.9, -0.5)
  parede(-1.1, -0.5, 0.5, -0.5)
  parede(1.4, -0.5, 2.4, -0.5)
  parede(4.3, -0.5, 5, -0.5)
  parede(0, -3.5, 0, -0.5)
  parede(2.2, -3.5, 2.2, -0.5)

  const materiaisDosMoveis = new Map<number, THREE.MeshStandardMaterial>()
  const movel = (cor: number, largura: number, altura: number, fundo: number, x: number, z: number, y = 0) => {
    let material = materiaisDosMoveis.get(cor)
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8 })
      materiaisDosMoveis.set(cor, material)
    }
    const malha = new THREE.Mesh(new THREE.BoxGeometry(largura, altura, fundo), material)
    malha.position.set(x, y + altura / 2, z)
    malha.castShadow = true
    malha.receiveShadow = true
    casa.add(malha)
  }
  const MADEIRA = 0xb9773f
  const CORAL = 0xff5a3c
  const CLARO = 0xfdfdfd
  const AZUL = 0x1f6bff

  // Sala: rack com TV, sofá com almofadas e mesa de jantar com cadeiras
  movel(MADEIRA, 0.4, 0.5, 1.7, -4.7, 1.8)
  movel(0x0e1b4d, 0.06, 0.62, 1.15, -4.72, 1.8, 0.56)
  movel(CORAL, 0.9, 0.42, 2.1, -2.3, 1.8)
  movel(CORAL, 0.25, 0.75, 2.1, -1.95, 1.8)
  movel(0xffc81a, 0.14, 0.3, 0.42, -2.12, 1.15, 0.42)
  movel(CLARO, 0.14, 0.3, 0.42, -2.12, 2.45, 0.42)
  movel(MADEIRA, 0.7, 0.3, 0.7, -3.5, 1.8)
  movel(MADEIRA, 1.3, 0.08, 0.8, 0.9, 2.3, 0.66)
  for (const [x, z] of [
    [0.4, 2.55],
    [1.4, 2.55],
    [0.4, 2.05],
    [1.4, 2.05],
  ]) {
    movel(0x0e1b4d, 0.05, 0.66, 0.05, x, z)
  }
  movel(AZUL, 0.36, 0.42, 0.36, 0.5, 1.75)
  movel(AZUL, 0.36, 0.42, 0.36, 1.3, 1.75)
  // Cozinha: bancada com tampo, fogão e geladeira
  movel(CLARO, 0.6, 0.86, 2.6, 4.63, 1.1)
  movel(0x0e1b4d, 0.66, 0.05, 2.66, 4.61, 1.1, 0.86)
  movel(0x39435f, 0.5, 0.03, 0.55, 4.6, 0.45, 0.91)
  movel(0xd9e2ee, 0.7, 1.8, 0.7, 4.58, 3.05)
  movel(0x8f9bb3, 0.03, 0.5, 0.04, 4.22, 2.85, 0.9)
  // Quarto: cama com colcha e travesseiros, cabeceira e criado-mudo
  movel(CLARO, 2.0, 0.42, 1.5, -3.9, -1.6)
  movel(AZUL, 1.35, 0.06, 1.54, -3.55, -1.6, 0.42)
  movel(CLARO, 0.4, 0.12, 0.55, -4.55, -1.95, 0.42)
  movel(CLARO, 0.4, 0.12, 0.55, -4.55, -1.25, 0.42)
  movel(MADEIRA, 0.12, 0.9, 1.5, -4.87, -1.6)
  movel(MADEIRA, 0.5, 0.5, 0.5, -4.68, -2.75)
  movel(MADEIRA, 0.55, 1.9, 1.3, -0.4, -1.5)
  // Banheiro: box, pia e vaso
  movel(0x8fd9f0, 0.9, 0.05, 0.9, 0.55, -2.95)
  movel(CLARO, 0.55, 0.8, 0.4, 1.8, -3.2)
  movel(CLARO, 0.4, 0.42, 0.55, 1.85, -1.3)

  // Telhado: duas águas que sobem e somem quando a casa abre
  let telhado: Cenario['telhado'] = null
  if (!menosMovimento) {
    const objeto = new THREE.Group()
    const material = new THREE.MeshStandardMaterial({ color: 0xff5a3c, roughness: 0.75, transparent: true })
    const inclinacao = Math.atan2(1.5, 3.95)
    const agua = Math.hypot(1.5, 3.95)
    for (const lado of [-1, 1]) {
      const placa = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.14, agua + 0.3), material)
      placa.position.set(0, 0.75, lado * 1.975)
      placa.rotation.x = lado * inclinacao
      placa.castShadow = true
      objeto.add(placa)
    }
    objeto.position.y = ALTURA_PAREDE + 0.05
    casa.add(objeto)
    telhado = { objeto, materiais: [material] }
  }

  const branco = new THREE.MeshStandardMaterial({ color: 0xfcfdfe, roughness: 0.55 })

  return {
    telhado,
    animar: jardim.animar,

    vestirPonto(grupo, ponto, m) {
      const peca = (geometria: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
        const malha = new THREE.Mesh(geometria, material)
        malha.position.set(x, y, z)
        grupo.add(malha)
        return malha
      }

      switch (ponto.tipo) {
      case 'lampada': {
        const fio = ALTURA_PAREDE - ponto.pos[1]
        peca(new THREE.CylinderGeometry(0.012, 0.012, fio, 6), branco, 0, fio / 2)
        peca(new THREE.CylinderGeometry(0.06, 0.09, 0.1, 16), branco, 0, -0.05)
        peca(new THREE.SphereGeometry(0.17, 20, 14), m, 0, -0.22)
        break
      }
      case 'interruptor':
        peca(new THREE.BoxGeometry(0.24, 0.36, 0.04), branco, 0, 0, 0.02)
        peca(new THREE.BoxGeometry(0.1, 0.18, 0.03), m, 0, 0, 0.05)
        break
      case 'tomada': {
        peca(new THREE.BoxGeometry(0.24, 0.36, 0.04), branco, 0, 0, 0.02)
        const miolo = peca(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 6), m, 0, 0, 0.05)
        miolo.rotation.x = Math.PI / 2
        break
      }
      case 'chuveiro': {
        const braco = peca(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), branco, 0, 0, 0.2)
        braco.rotation.x = Math.PI / 2
        peca(new THREE.CylinderGeometry(0.17, 0.12, 0.08, 20), m, 0, -0.06, 0.4)
        break
      }
      case 'ar':
        peca(new THREE.BoxGeometry(1.05, 0.34, 0.24), branco, 0, 0, 0.12)
        peca(new THREE.BoxGeometry(0.85, 0.045, 0.02), m, 0, -0.1, 0.25)
        break
      case 'abajur':
        peca(new THREE.CylinderGeometry(0.05, 0.09, 0.26, 12), branco, 0, 0.13)
        peca(new THREE.CylinderGeometry(0.1, 0.2, 0.22, 20, 1, true), m, 0, 0.36)
        break
      }
    },

    vestirQuadro(quadro, chaves) {
      const caixa = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.96, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.6 }),
      )
      caixa.position.z = 0.07
      const porta = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.82, 0.03),
        new THREE.MeshStandardMaterial({ color: TINTA, roughness: 0.5 }),
      )
      porta.position.z = 0.155
      quadro.add(caixa, porta)
      chaves.forEach((material, indice) => {
        const chave = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.03), material)
        chave.position.set((indice - 2) * 0.1, 0.12, 0.18)
        quadro.add(chave)
      })
    },
  }
}
