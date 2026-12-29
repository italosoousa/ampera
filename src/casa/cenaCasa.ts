import gsap from 'gsap'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  ALTURA_PAREDE,
  CIRCUITOS,
  QUADRO,
  type Circuito,
  type CircuitoId,
  type Face,
  type Ponto,
} from './circuitos.ts'
import { criarJardim, decorarCasa } from './jardim.ts'

export interface OpcoesCasa {
  menosMovimento: boolean
  aoClicarPonto: (id: CircuitoId) => void
  aoClicarQuadro: () => void
  /** Chamado quando o telhado já saiu da frente e a casa pode ser energizada. */
  aoAbrir: () => void
}

export interface CasaApi {
  /** Levanta o telhado e mostra a casa por dentro. */
  abrir: () => void
  definirLigados: (ids: readonly CircuitoId[]) => void
  definirFoco: (id: CircuitoId | null) => void
  /** Para de chamar a atenção para o quadro: a pessoa já começou a mexer. */
  silenciar: () => void
  destruir: () => void
}

const TINTA = 0x0e1b4d
const APAGADO = new THREE.Color(0xcfd6de)
const LADOS_DO_TUBO = 6
/** Raio da esfera, em torno do centro da casa, que contém todo o cenário. */
const RAIO_DA_CENA = 9.7
const VELOCIDADE_DO_PULSO = 3.2 // metros por segundo
const INTERVALO_DOS_PULSOS = 4.5 // metros entre um pulso e o próximo

interface PontoVisual {
  material: THREE.MeshStandardMaterial
  cor: THREE.Color
  ligado: boolean
  mistura: { t: number }
}

interface Ramo {
  tubo: THREE.Mesh
  curva: THREE.CurvePath<THREE.Vector3>
  comprimento: number
  trechos: number
  ponto: PontoVisual
  pulsos: THREE.Mesh[]
}

interface CircuitoVisual {
  dados: Circuito
  material: THREE.MeshStandardMaterial
  ramos: Ramo[]
  /** Pontos sem fio próprio (o abajur, ligado na tomada). Acendem quando o circuito chega ao fim. */
  soltos: PontoVisual[]
  chave: PontoVisual
  /** Até onde a energia já chegou, em metros a partir do quadro. */
  estado: { dist: number }
  alcance: number
  ligado: boolean
  animacao?: gsap.core.Tween
}

const ROTACAO_DA_FACE: Record<Face, number> = {
  'z+': 0,
  'x+': Math.PI / 2,
  'z-': Math.PI,
  'x-': -Math.PI / 2,
}

export function criarCasa(canvas: HTMLCanvasElement, opcoes: OpcoesCasa): CasaApi {
  const { menosMovimento } = opcoes
  const animados: object[] = []

  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderizador.shadowMap.enabled = true

  const cena = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200)
  const direcaoDaCamera = new THREE.Vector3(0.52, 0.56, 0.64).normalize()
  const alvo = new THREE.Vector3(0, 0.9, 0)
  camera.position.copy(alvo).addScaledVector(direcaoDaCamera, 26)

  const controles = new OrbitControls(camera, canvas)
  controles.target.copy(alvo)
  controles.enableZoom = false
  controles.enablePan = false
  controles.enableDamping = true
  controles.dampingFactor = 0.08
  controles.rotateSpeed = 0.6
  controles.minPolarAngle = 0.45
  controles.maxPolarAngle = 1.3
  // No celular, arrastar para o lado gira a casa e arrastar para cima ou para baixo rola a página.
  canvas.style.touchAction = 'pan-y'

  cena.add(new THREE.HemisphereLight(0xffffff, 0x9fd68f, 1.2))
  const sol = new THREE.DirectionalLight(0xfff4dc, 2.1)
  sol.position.set(7, 13, 6)
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  sol.shadow.camera.left = -12
  sol.shadow.camera.right = 12
  sol.shadow.camera.top = 12
  sol.shadow.camera.bottom = -12
  sol.shadow.camera.far = 40
  sol.shadow.bias = -0.0015
  cena.add(sol)

  const casa = new THREE.Group()
  cena.add(casa)

  // ---------- Piso, paredes e móveis ----------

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

  // Nomes dos cômodos escritos no piso
  const rotulos: THREE.CanvasTexture[] = []
  const nomeNoPiso = (texto: string, x: number, z: number) => {
    const tela = document.createElement('canvas')
    tela.width = 512
    tela.height = 128
    const textura = new THREE.CanvasTexture(tela)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = 4
    const desenhar = () => {
      const ctx = tela.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, tela.width, tela.height)
      ctx.font = '600 68px "Archivo Variable", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(14, 27, 77, 0.5)'
      ctx.fillText(texto, tela.width / 2, tela.height / 2)
      textura.needsUpdate = true
    }
    desenhar()
    void document.fonts.ready.then(desenhar)
    const plano = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 0.5),
      new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false }),
    )
    plano.rotation.x = -Math.PI / 2
    plano.position.set(x, 0.012, z)
    casa.add(plano)
    rotulos.push(textura)
  }
  nomeNoPiso('Sala', -3.3, 3)
  nomeNoPiso('Cozinha', 2.6, 3)
  nomeNoPiso('Quarto', -2.2, -0.95)
  nomeNoPiso('Banho', 1.1, -0.95)

  // ---------- Quadro de distribuição ----------

  const alvosDeClique: THREE.Object3D[] = []
  const esferaDeClique = (raio: number) =>
    new THREE.Mesh(new THREE.SphereGeometry(raio, 8, 8), new THREE.MeshBasicMaterial({ visible: false }))

  const quadro = new THREE.Group()
  quadro.position.set(...QUADRO.pos)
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
  const cliqueDoQuadro = esferaDeClique(0.75)
  cliqueDoQuadro.userData.quadro = true
  quadro.add(cliqueDoQuadro)
  alvosDeClique.push(cliqueDoQuadro)
  casa.add(quadro)

  // Anel que chama a atenção para o quadro até a pessoa interagir
  const anel = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.8, 48),
    new THREE.MeshBasicMaterial({ color: TINTA, transparent: true, opacity: 0, depthWrite: false }),
  )
  anel.position.set(QUADRO.pos[0], QUADRO.pos[1], QUADRO.pos[2] + 0.2)
  casa.add(anel)
  let chamada: gsap.core.Timeline | undefined

  const chamarAtencao = () => {
    const material = anel.material as THREE.MeshBasicMaterial
    if (menosMovimento) {
      material.opacity = 0.7
      return
    }
    chamada = gsap
      .timeline({ repeat: -1, repeatDelay: 1.6, delay: 0.4 })
      .fromTo(anel.scale, { x: 0.85, y: 0.85 }, { x: 1.6, y: 1.6, duration: 1.3, ease: 'power2.out' }, 0)
      .fromTo(material, { opacity: 0.8 }, { opacity: 0, duration: 1.3, ease: 'power2.out' }, 0)
  }

  const pararDeChamar = () => {
    chamada?.kill()
    chamada = undefined
    ;(anel.material as THREE.MeshBasicMaterial).opacity = 0
  }

  // ---------- Pontos elétricos ----------

  const branco = new THREE.MeshStandardMaterial({ color: 0xfcfdfe, roughness: 0.55 })

  const criarIndicador = (cor: THREE.Color): PontoVisual => ({
    material: new THREE.MeshStandardMaterial({
      color: APAGADO.clone(),
      emissive: cor,
      emissiveIntensity: 0,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
    cor,
    ligado: false,
    mistura: { t: 0 },
  })

  const criarPonto = (ponto: Ponto, cor: THREE.Color): { grupo: THREE.Group; visual: PontoVisual } => {
    const grupo = new THREE.Group()
    const visual = criarIndicador(cor)
    const m = visual.material
    grupo.position.set(...ponto.pos)
    if (ponto.face) grupo.rotation.y = ROTACAO_DA_FACE[ponto.face]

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

    casa.add(grupo)
    return { grupo, visual }
  }

  const acender = (visual: PontoVisual, ligar: boolean) => {
    if (visual.ligado === ligar) return
    visual.ligado = ligar
    const aplicar = () => {
      visual.material.color.lerpColors(APAGADO, visual.cor, visual.mistura.t)
      visual.material.emissiveIntensity = 0.5 * visual.mistura.t
    }
    gsap.killTweensOf(visual.mistura)
    if (menosMovimento) {
      visual.mistura.t = ligar ? 1 : 0
      aplicar()
      return
    }
    gsap.to(visual.mistura, { t: ligar ? 1 : 0, duration: ligar ? 0.3 : 0.2, ease: 'power2.out', onUpdate: aplicar })
  }

  // ---------- Fios ----------

  /** Caminho do quadro até o ponto: sobe, anda pelo teto e desce. */
  const pontosDaRota = (ponto: Ponto, indice: number): THREE.Vector3[] => {
    const desvio = (indice - 2) * 0.075
    const altura = ALTURA_PAREDE + 0.1 + indice * 0.075
    const [qx, qy, qz] = QUADRO.pos
    const pontos = [
      new THREE.Vector3(qx + desvio, qy + 0.45, qz + 0.07),
      new THREE.Vector3(qx + desvio, altura, qz + 0.07),
      ...(ponto.rota ?? []).map(([x, z]) => new THREE.Vector3(x + desvio, altura, z + desvio)),
      new THREE.Vector3(ponto.pos[0], altura, ponto.pos[2]),
      new THREE.Vector3(...ponto.pos),
    ]
    return pontos.filter((p, i) => i === 0 || p.distanceTo(pontos[i - 1]) > 0.06)
  }

  /** Liga os pontos por retas, com as quinas arredondadas. */
  const curvaComQuinas = (pontos: THREE.Vector3[], raio = 0.12): THREE.CurvePath<THREE.Vector3> => {
    const caminho = new THREE.CurvePath<THREE.Vector3>()
    let atual = pontos[0].clone()
    for (let i = 1; i < pontos.length; i++) {
      const quina = pontos[i]
      if (i === pontos.length - 1) {
        caminho.add(new THREE.LineCurve3(atual, quina.clone()))
        break
      }
      const entrada = quina.clone().sub(atual)
      const saida = pontos[i + 1].clone().sub(quina)
      const r = Math.min(raio, entrada.length() / 2, saida.length() / 2)
      const antes = quina.clone().addScaledVector(entrada.normalize(), -r)
      const depois = quina.clone().addScaledVector(saida.normalize(), r)
      if (antes.distanceTo(atual) > 1e-4) caminho.add(new THREE.LineCurve3(atual, antes))
      caminho.add(new THREE.QuadraticBezierCurve3(antes, quina.clone(), depois))
      atual = depois
    }
    return caminho
  }

  const materialDoConduite = new THREE.LineBasicMaterial({ color: 0x7f91a6, transparent: true, opacity: 0.42 })
  const geometriaDoPulso = new THREE.SphereGeometry(1, 10, 8)
  const materialDoPulso = new THREE.MeshBasicMaterial({ color: 0xffffff })

  const circuitos = new Map<CircuitoId, CircuitoVisual>()

  CIRCUITOS.forEach((dados, indice) => {
    const cor = new THREE.Color(dados.cor)
    const material = new THREE.MeshStandardMaterial({
      color: cor,
      emissive: cor,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      transparent: true,
    })
    const raio = 0.028 + Math.sqrt(dados.bitola) * 0.016

    // Cada circuito tem a sua chave dentro do quadro
    const chave = criarIndicador(cor)
    const chaveNoQuadro = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.03), chave.material)
    chaveNoQuadro.position.set((indice - 2) * 0.1, 0.12, 0.18)
    quadro.add(chaveNoQuadro)

    const visual: CircuitoVisual = {
      dados,
      material,
      ramos: [],
      soltos: [],
      chave,
      estado: { dist: 0 },
      alcance: 0,
      ligado: false,
    }

    for (const ponto of dados.pontos) {
      const { grupo, visual: pontoVisual } = criarPonto(ponto, cor)
      const clique = esferaDeClique(ponto.tipo === 'ar' ? 0.6 : 0.36)
      clique.userData.circuito = dados.id
      grupo.add(clique)
      alvosDeClique.push(clique)

      if (!ponto.rota) {
        visual.soltos.push(pontoVisual)
        continue
      }

      const curva = curvaComQuinas(pontosDaRota(ponto, indice))
      const comprimento = curva.getLength()
      const trechos = Math.ceil(comprimento * 8)

      casa.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(curva.getSpacedPoints(trechos)), materialDoConduite),
      )

      const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, trechos, raio, LADOS_DO_TUBO, false), material)
      tubo.geometry.setDrawRange(0, 0)
      tubo.visible = false
      casa.add(tubo)

      const pulsos: THREE.Mesh[] = []
      if (!menosMovimento) {
        for (let i = 0; i < Math.ceil(comprimento / INTERVALO_DOS_PULSOS); i++) {
          const pulso = new THREE.Mesh(geometriaDoPulso, materialDoPulso)
          pulso.scale.setScalar(raio * 1.9)
          pulso.visible = false
          casa.add(pulso)
          pulsos.push(pulso)
        }
      }

      visual.ramos.push({ tubo, curva, comprimento, trechos, ponto: pontoVisual, pulsos })
      visual.alcance = Math.max(visual.alcance, comprimento)
    }

    circuitos.set(dados.id, visual)
    animados.push(visual.estado, material)
  })

  /** Desenha o circuito até onde a energia chegou e acende os pontos já alcançados. */
  const atualizarCircuito = (c: CircuitoVisual) => {
    const { dist } = c.estado
    for (const ramo of c.ramos) {
      const fracao = Math.min(dist / ramo.comprimento, 1)
      ramo.tubo.geometry.setDrawRange(0, Math.round(fracao * ramo.trechos) * LADOS_DO_TUBO * 6)
      ramo.tubo.visible = fracao > 0
      acender(ramo.ponto, dist >= ramo.comprimento - 0.01)
    }
    const noFim = dist >= c.alcance - 0.01
    for (const solto of c.soltos) acender(solto, noFim)
    acender(c.chave, dist > 0.01)
  }

  const energizar = (c: CircuitoVisual, ligar: boolean, atraso: number) => {
    c.ligado = ligar
    c.animacao?.kill()
    const destino = ligar ? c.alcance : 0
    if (menosMovimento) {
      c.estado.dist = destino
      atualizarCircuito(c)
      return
    }
    const percurso = Math.abs(destino - c.estado.dist)
    c.animacao = gsap.to(c.estado, {
      dist: destino,
      duration: ligar ? gsap.utils.clamp(0.5, 1.5, percurso / 10) : 0.35,
      delay: atraso,
      ease: ligar ? 'power1.out' : 'power2.out',
      onUpdate: () => atualizarCircuito(c),
    })
  }

  // ---------- Telhado ----------

  const telhado = new THREE.Group()
  const materialDoTelhado = new THREE.MeshStandardMaterial({ color: 0xff5a3c, roughness: 0.75, transparent: true })
  if (!menosMovimento) {
    const inclinacao = Math.atan2(1.5, 3.95)
    const agua = Math.hypot(1.5, 3.95)
    for (const lado of [-1, 1]) {
      const placa = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.14, agua + 0.3), materialDoTelhado)
      placa.position.set(0, 0.75, lado * 1.975)
      placa.rotation.x = lado * inclinacao
      placa.castShadow = true
      telhado.add(placa)
    }
    telhado.position.y = ALTURA_PAREDE + 0.05
    casa.add(telhado)
    animados.push(telhado.position, materialDoTelhado)
  }

  let aberta = false
  let abertura: gsap.core.Timeline | undefined
  const abrir = () => {
    if (aberta) return
    aberta = true
    if (menosMovimento) {
      opcoes.aoAbrir()
      chamarAtencao()
      return
    }
    abertura = gsap
      .timeline({
        onComplete: () => {
          telhado.visible = false
          chamarAtencao()
        },
      })
      .to(telhado.position, { y: '+=5.5', duration: 1.5, ease: 'power3.inOut' }, 0)
      .to(materialDoTelhado, { opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.7)
      .call(() => opcoes.aoAbrir(), undefined, 1.0)
  }

  // ---------- Interação ----------

  const raio = new THREE.Raycaster()
  const ponteiro = new THREE.Vector2()
  let inicioDoToque: { x: number; y: number } | null = null

  const oQueEstaSob = (evento: PointerEvent) => {
    const area = canvas.getBoundingClientRect()
    ponteiro.set(
      ((evento.clientX - area.left) / area.width) * 2 - 1,
      -((evento.clientY - area.top) / area.height) * 2 + 1,
    )
    raio.setFromCamera(ponteiro, camera)
    return raio.intersectObjects(alvosDeClique, false)[0]?.object.userData as
      | { quadro?: boolean; circuito?: CircuitoId }
      | undefined
  }

  const aoPressionar = (evento: PointerEvent) => {
    inicioDoToque = { x: evento.clientX, y: evento.clientY }
  }

  const aoSoltar = (evento: PointerEvent) => {
    if (!inicioDoToque) return
    const arrastou = Math.hypot(evento.clientX - inicioDoToque.x, evento.clientY - inicioDoToque.y) > 6
    inicioDoToque = null
    if (arrastou || !aberta) return
    const sob = oQueEstaSob(evento)
    if (!sob) return
    pararDeChamar()
    if (sob.quadro) opcoes.aoClicarQuadro()
    else if (sob.circuito) opcoes.aoClicarPonto(sob.circuito)
  }

  const aoMover = (evento: PointerEvent) => {
    if (evento.pointerType !== 'mouse' || evento.buttons !== 0) return
    canvas.style.cursor = aberta && oQueEstaSob(evento) ? 'pointer' : 'grab'
  }

  canvas.addEventListener('pointerdown', aoPressionar)
  canvas.addEventListener('pointerup', aoSoltar)
  canvas.addEventListener('pointermove', aoMover)
  canvas.style.cursor = 'grab'

  // ---------- Tamanho e laço de desenho ----------

  const ajustarTamanho = () => {
    const largura = canvas.clientWidth
    const altura = canvas.clientHeight
    if (largura === 0 || altura === 0) return
    renderizador.setSize(largura, altura, false)
    camera.aspect = largura / altura
    // Afasta a câmera até a esfera que envolve a ilha inteira (árvores e nuvens incluídas) caber na tela.
    // Assim nada é cortado nas bordas, em nenhum ângulo de giro.
    const vertical = THREE.MathUtils.degToRad(camera.fov)
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect)
    const distancia = RAIO_DA_CENA / Math.sin(Math.min(vertical, horizontal) / 2)
    const desvio = camera.position.clone().sub(controles.target).setLength(distancia)
    camera.position.copy(controles.target).add(desvio)
    camera.updateProjectionMatrix()
  }

  const observadorDeTamanho = new ResizeObserver(ajustarTamanho)
  observadorDeTamanho.observe(canvas)
  ajustarTamanho()

  let naTela = true
  const observadorDeVisibilidade = new IntersectionObserver(([entrada]) => {
    naTela = entrada.isIntersecting
  })
  observadorDeVisibilidade.observe(canvas)

  const desenhar = () => {
    if (!naTela || document.hidden) return
    const tempo = performance.now() / 1000
    controles.update()
    jardim.animar(tempo)

    for (const c of circuitos.values()) {
      for (const ramo of c.ramos) {
        ramo.pulsos.forEach((pulso, i) => {
          const s = ((tempo * VELOCIDADE_DO_PULSO) % INTERVALO_DOS_PULSOS) + i * INTERVALO_DOS_PULSOS
          const visivel = c.ligado && s < ramo.comprimento && s < c.estado.dist
          pulso.visible = visivel
          if (visivel) ramo.curva.getPointAt(s / ramo.comprimento, pulso.position)
        })
      }
    }

    renderizador.render(cena, camera)
  }
  renderizador.setAnimationLoop(desenhar)

  return {
    abrir,
    silenciar: () => pararDeChamar(),

    definirLigados(ids) {
      let ordem = 0
      for (const c of circuitos.values()) {
        const ligar = ids.includes(c.dados.id)
        if (ligar === c.ligado) continue
        // Quando vários ligam juntos, saem do quadro um logo depois do outro
        energizar(c, ligar, ligar ? ordem++ * 0.12 : 0)
      }
    },

    definirFoco(id) {
      for (const c of circuitos.values()) {
        const opacidade = id === null || c.dados.id === id ? 1 : 0.28
        if (menosMovimento) c.material.opacity = opacidade
        else gsap.to(c.material, { opacity: opacidade, duration: 0.25, ease: 'power2.out', overwrite: true })
      }
    },

    destruir() {
      renderizador.setAnimationLoop(null)
      observadorDeTamanho.disconnect()
      observadorDeVisibilidade.disconnect()
      canvas.removeEventListener('pointerdown', aoPressionar)
      canvas.removeEventListener('pointerup', aoSoltar)
      canvas.removeEventListener('pointermove', aoMover)
      chamada?.kill()
      abertura?.kill()
      gsap.killTweensOf(animados)
      for (const c of circuitos.values()) {
        c.animacao?.kill()
        gsap.killTweensOf([c.chave.mistura, ...c.soltos.map((p) => p.mistura), ...c.ramos.map((r) => r.ponto.mistura)])
      }
      controles.dispose()
      rotulos.forEach((textura) => textura.dispose())
      cena.traverse((objeto) => {
        if (objeto instanceof THREE.Mesh || objeto instanceof THREE.Line) {
          objeto.geometry.dispose()
          const materiais = Array.isArray(objeto.material) ? objeto.material : [objeto.material]
          materiais.forEach((material: THREE.Material) => material.dispose())
        }
      })
      renderizador.dispose()
    },
  }
}
