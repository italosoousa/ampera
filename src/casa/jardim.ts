import * as THREE from 'three'

/* O terreno da casa: uma ilha de gramado com jardim, árvores, cerca, lago e nuvens.
   É só cenário. Nada aqui é clicável nem interfere nos circuitos. */

export interface Jardim {
  /** Move o que tem vida própria (nuvens, copas das árvores). */
  animar: (tempo: number) => void
}

const fosco = (cor: number, aspereza = 0.9) =>
  new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza, flatShading: true })

export function criarJardim(casa: THREE.Group, menosMovimento: boolean): Jardim {
  const grupo = new THREE.Group()
  casa.add(grupo)

  const por = (geometria: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const malha = new THREE.Mesh(geometria, material)
    malha.position.set(x, y, z)
    malha.castShadow = true
    malha.receiveShadow = true
    grupo.add(malha)
    return malha
  }

  // ---------- Ilha ----------
  const RAIO_X = 8.6
  const RAIO_Z = 7.1
  const grama = fosco(0x62cf5e)
  const terra = fosco(0x9a6238)

  const gramado = por(new THREE.CylinderGeometry(1, 1, 0.24, 72), grama, 0, -0.32, 0)
  gramado.scale.set(RAIO_X, 1, RAIO_Z)
  gramado.castShadow = false
  const torrao = por(new THREE.CylinderGeometry(0.985, 0.8, 0.9, 72), terra, 0, -0.89, 0)
  torrao.scale.set(RAIO_X, 1, RAIO_Z)
  torrao.receiveShadow = false

  // Manchas de grama mais clara e mais escura, para o gramado não ficar chapado
  const manchaClara = new THREE.MeshStandardMaterial({ color: 0x86e070, roughness: 1 })
  const manchaEscura = new THREE.MeshStandardMaterial({ color: 0x4fbb55, roughness: 1 })
  const manchas: [number, number, number, boolean][] = [
    [-6.4, 2.6, 1.3, true],
    [6.5, 1.2, 1.1, false],
    [3.4, 5.3, 1.2, true],
    [-3.2, 5.4, 0.9, false],
    [-2.5, -5.4, 1.2, true],
    [4.8, -5.2, 1, false],
    [7.1, -1.8, 0.8, true],
  ]
  for (const [x, z, raio, clara] of manchas) {
    const mancha = por(new THREE.CircleGeometry(raio, 24), clara ? manchaClara : manchaEscura, x, -0.195, z)
    mancha.rotation.x = -Math.PI / 2
    mancha.scale.y = 0.7
    mancha.castShadow = false
  }

  // ---------- Caminho de pedras até a porta ----------
  const pedra = fosco(0xe4e0d6, 0.95)
  ;[3.95, 4.55, 5.15, 5.75, 6.3].forEach((z, i) => {
    const laje = por(new THREE.CylinderGeometry(0.34, 0.36, 0.06, 7), pedra, 0.85 + (i % 2 ? 0.12 : -0.1), -0.17, z)
    laje.rotation.y = i * 0.9
    laje.scale.x = 1.25
  })
  // Capacho na porta
  por(new THREE.BoxGeometry(0.9, 0.03, 0.5), fosco(0xff5a3c), 0.85, -0.185, 3.9).castShadow = false

  // ---------- Árvores ----------
  const tronco = fosco(0x8a5a36)
  const copas = [fosco(0x2fae5e), fosco(0x3fc46a), fosco(0x239a52)]
  const balancam: { objeto: THREE.Object3D; fase: number }[] = []

  const arvore = (x: number, z: number, escala: number) => {
    const pe = new THREE.Group()
    pe.position.set(x, -0.2, z)
    pe.scale.setScalar(escala)
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.5, 7), tronco)
    haste.position.y = 0.75
    haste.castShadow = true
    pe.add(haste)
    const copa = new THREE.Group()
    copa.position.y = 1.5
    const bolas: [number, number, number, number][] = [
      [0, 0.55, 0, 0.95],
      [0.55, 0.25, 0.15, 0.62],
      [-0.5, 0.3, -0.2, 0.66],
      [0.05, 1.15, -0.05, 0.6],
    ]
    bolas.forEach(([bx, by, bz, raio], i) => {
      const bola = new THREE.Mesh(new THREE.IcosahedronGeometry(raio, 1), copas[i % copas.length])
      bola.position.set(bx, by, bz)
      bola.castShadow = true
      copa.add(bola)
    })
    pe.add(copa)
    grupo.add(pe)
    balancam.push({ objeto: copa, fase: x * 1.7 + z })
  }
  arvore(-7.1, 3.1, 1.15)
  arvore(7.2, -2.9, 1.25)
  arvore(-6.9, -3.4, 0.95)
  arvore(6.6, 3.6, 0.85)

  // ---------- Arbustos e canteiro de flores na frente da casa ----------
  const arbusto = (x: number, z: number, raio: number) => {
    const bola = por(new THREE.IcosahedronGeometry(raio, 1), copas[Math.round(Math.abs(x * 3)) % 3], x, raio * 0.55 - 0.2, z)
    bola.scale.y = 0.78
  }
  arbusto(-4.4, 4.05, 0.42)
  arbusto(-3.6, 4.15, 0.34)
  arbusto(3.2, 4.05, 0.4)
  arbusto(4.1, 4.15, 0.46)
  arbusto(5.7, 0.4, 0.4)
  arbusto(-5.75, -2.2, 0.38)

  const caule = fosco(0x2a9a4e)
  const petalas = [fosco(0xff4b3a), fosco(0xffc81a), fosco(0xff7ac0), fosco(0xffffff), fosco(0x8b5cf6)]
  const miolo = new THREE.SphereGeometry(0.075, 8, 6)
  const haste = new THREE.CylinderGeometry(0.014, 0.014, 0.26, 5)
  let semente = 7
  const sorteio = () => {
    semente = (semente * 16807) % 2147483647
    return semente / 2147483647
  }
  const canteiro = (x1: number, x2: number, z: number, quantas: number) => {
    por(new THREE.BoxGeometry(x2 - x1 + 0.3, 0.06, 0.62), fosco(0x7a4a2b), (x1 + x2) / 2, -0.18, z).castShadow = false
    for (let i = 0; i < quantas; i++) {
      const x = x1 + ((x2 - x1) * (i + 0.5)) / quantas + (sorteio() - 0.5) * 0.12
      const fz = z + (sorteio() - 0.5) * 0.36
      const altura = 0.2 + sorteio() * 0.12
      por(haste, caule, x, -0.15 + altura / 2, fz).scale.y = altura / 0.26
      por(miolo, petalas[i % petalas.length], x, -0.13 + altura, fz)
    }
  }
  canteiro(-3.1, -0.4, 4.05, 11)
  canteiro(2.1, 2.7, 4.05, 3)

  // ---------- Cerca branca no fundo e nas laterais ----------
  const madeira = fosco(0xffffff, 0.7)
  const ripa = new THREE.BoxGeometry(0.09, 0.62, 0.05)
  const cerca = (x1: number, z1: number, x2: number, z2: number) => {
    const comprimento = Math.hypot(x2 - x1, z2 - z1)
    const angulo = Math.atan2(z2 - z1, x2 - x1)
    const quantas = Math.round(comprimento / 0.3)
    for (let i = 0; i <= quantas; i++) {
      const t = i / quantas
      por(ripa, madeira, x1 + (x2 - x1) * t, 0.11, z1 + (z2 - z1) * t).rotation.y = -angulo
    }
    for (const y of [0.0, 0.26]) {
      const travessa = por(new THREE.BoxGeometry(comprimento, 0.05, 0.03), madeira, (x1 + x2) / 2, y, (z1 + z2) / 2)
      travessa.rotation.y = -angulo
    }
  }
  cerca(-5.6, -5.2, 5.6, -5.2)
  cerca(-5.6, -5.2, -7.3, -3.0)
  cerca(5.6, -5.2, 7.3, -3.0)

  // ---------- Lago ----------
  const agua = por(
    new THREE.CircleGeometry(1, 28),
    new THREE.MeshStandardMaterial({ color: 0x3aa8ff, roughness: 0.15, metalness: 0.1 }),
    -6.6,
    -0.19,
    0.1,
  )
  agua.rotation.x = -Math.PI / 2
  agua.scale.set(0.95, 1.35, 1)
  agua.castShadow = false
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    por(new THREE.IcosahedronGeometry(0.16 + (i % 3) * 0.04, 0), pedra, -6.6 + Math.cos(a) * 1.02, -0.16, 0.1 + Math.sin(a) * 1.42)
  }

  // ---------- Caixa de correio e poste do jardim ----------
  por(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), madeira, 2.0, 0.25, 6.0)
  por(new THREE.BoxGeometry(0.42, 0.26, 0.26), fosco(0xff4b3a, 0.5), 2.0, 0.8, 6.0)
  por(new THREE.CylinderGeometry(0.045, 0.06, 1.7, 8), fosco(0x0e1b4d, 0.5), -0.5, 0.65, 5.6)
  por(
    new THREE.SphereGeometry(0.17, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc81a, emissiveIntensity: 0.6, roughness: 0.4 }),
    -0.5,
    1.6,
    5.6,
  ).castShadow = false

  // ---------- Nuvens ----------
  const materialDaNuvem = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true })
  const nuvens: { objeto: THREE.Group; x: number; passo: number }[] = []
  const nuvem = (x: number, y: number, z: number, escala: number, passo: number) => {
    const objeto = new THREE.Group()
    const gomos: [number, number, number, number][] = [
      [0, 0, 0, 0.7],
      [0.8, -0.1, 0.1, 0.52],
      [-0.8, -0.12, -0.05, 0.5],
      [0.3, 0.35, -0.1, 0.5],
    ]
    for (const [gx, gy, gz, raio] of gomos) {
      const gomo = new THREE.Mesh(new THREE.IcosahedronGeometry(raio, 1), materialDaNuvem)
      gomo.position.set(gx, gy, gz)
      objeto.add(gomo)
    }
    objeto.position.set(x, y, z)
    objeto.scale.set(escala, escala * 0.7, escala)
    grupo.add(objeto)
    nuvens.push({ objeto, x, passo })
  }
  // As nuvens ficam dentro da esfera que a câmera enquadra, já contando o vaivém
  nuvem(-3.6, 6.3, -4.2, 1.0, 0.16)
  nuvem(3.2, 7.2, -3.6, 1.2, 0.11)
  nuvem(-5.2, 5.4, 2.6, 0.8, 0.2)

  return {
    animar(tempo) {
      if (menosMovimento) return
      for (const n of nuvens) n.objeto.position.x = n.x + Math.sin(tempo * n.passo) * 1.1
      for (const b of balancam) {
        b.objeto.rotation.z = Math.sin(tempo * 0.9 + b.fase) * 0.035
        b.objeto.rotation.x = Math.cos(tempo * 0.7 + b.fase) * 0.025
      }
    },
  }
}

/** Pisos, tapetes, janelas e a porta: o que dá cara de casa ao interior. */
export function decorarCasa(casa: THREE.Group, alturaDaParede: number): void {
  const piso = (cor: number, x1: number, z1: number, x2: number, z2: number) => {
    const malha = new THREE.Mesh(
      new THREE.BoxGeometry(x2 - x1 - 0.14, 0.02, z2 - z1 - 0.14),
      new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85 }),
    )
    malha.position.set((x1 + x2) / 2, 0.005, (z1 + z2) / 2)
    malha.receiveShadow = true
    casa.add(malha)
  }
  piso(0xf0cf9f, -5, -0.5, 0.95, 3.5) // sala: madeira clara
  piso(0xe4f0fb, 0.95, -0.5, 5, 3.5) // cozinha: cerâmica
  piso(0xf6dcc0, -5, -3.5, 0, -0.5) // quarto
  piso(0xc9f0ea, 0, -3.5, 2.2, -0.5) // banheiro
  piso(0xe9ecf5, 2.2, -3.5, 5, -0.5) // corredor

  const tapete = (cor: number, x: number, z: number, largura: number, fundo: number) => {
    const malha = new THREE.Mesh(
      new THREE.BoxGeometry(largura, 0.02, fundo),
      new THREE.MeshStandardMaterial({ color: cor, roughness: 1 }),
    )
    malha.position.set(x, 0.025, z)
    malha.receiveShadow = true
    casa.add(malha)
  }
  tapete(0x1f6bff, -3.4, 1.8, 1.5, 2.4)
  tapete(0xffc81a, -2.6, -2.2, 1.2, 0.8)

  // Janelas: vidro azulado com moldura branca, nas paredes de fora
  const vidro = new THREE.MeshStandardMaterial({
    color: 0x7fd0ff,
    roughness: 0.1,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  })
  const moldura = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
  const janela = (x: number, z: number, largura: number, aoLongoDeX: boolean) => {
    const grupo = new THREE.Group()
    grupo.position.set(x, 1.55, z)
    if (!aoLongoDeX) grupo.rotation.y = Math.PI / 2
    grupo.add(new THREE.Mesh(new THREE.BoxGeometry(largura, 1, 0.05), vidro))
    const barra = (w: number, h: number, bx: number, by: number) => {
      const peca = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.17), moldura)
      peca.position.set(bx, by, 0)
      grupo.add(peca)
    }
    barra(largura + 0.12, 0.07, 0, 0.53)
    barra(largura + 0.12, 0.07, 0, -0.53)
    barra(0.07, 1.06, -largura / 2 - 0.03, 0)
    barra(0.07, 1.06, largura / 2 + 0.03, 0)
    barra(0.04, 1, 0, 0)
    casa.add(grupo)
  }
  janela(-3.2, 3.5, 1.6, true)
  janela(3.3, 3.5, 1.4, true)
  janela(-2.6, -3.5, 1.4, true)
  janela(5, -1.9, 1.2, false)

  // Porta da frente, aberta para dentro
  const porta = new THREE.Group()
  porta.position.set(0.37, 0, 3.5)
  porta.rotation.y = 1.25
  const folha = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 2.05, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xffc81a, roughness: 0.5 }),
  )
  folha.position.set(0.5, 1.025, 0)
  folha.castShadow = true
  const macaneta = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x0e1b4d, roughness: 0.3, metalness: 0.6 }),
  )
  macaneta.position.set(0.88, 1.0, 0.06)
  porta.add(folha, macaneta)
  casa.add(porta)

  // Plantas em vaso
  const vaso = new THREE.MeshStandardMaterial({ color: 0xff7a4d, roughness: 0.8 })
  const folhas = new THREE.MeshStandardMaterial({ color: 0x2fae5e, roughness: 0.9, flatShading: true })
  const planta = (x: number, z: number, escala = 1) => {
    const pote = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.28, 10), vaso)
    pote.position.set(x, 0.14 * escala, z)
    pote.scale.setScalar(escala)
    pote.castShadow = true
    const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), folhas)
    copa.position.set(x, (0.28 + 0.3) * escala, z)
    copa.scale.set(escala, escala * 1.35, escala)
    copa.castShadow = true
    casa.add(pote, copa)
  }
  planta(-0.5, 3.0, 1.2)
  planta(4.5, -0.95, 1)
  planta(-0.45, -3.0, 0.9)
  void alturaDaParede
}
