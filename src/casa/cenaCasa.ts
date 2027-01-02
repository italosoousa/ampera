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
import { carregarCenario, type Cenario } from './cenario.ts'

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

  // ---------- Cenário ----------

  // A ilha, as paredes, os móveis e o telhado chegam depois, com o modelo. Até lá a casa fica escondida.
  let cenario: Cenario | null = null
  let destruida = false
  casa.visible = false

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
    plano.position.set(x, 0.03, z)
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

  /** Os pontos já têm lugar e área de clique; o desenho de cada um vem com o cenário. */
  const pontosParaVestir: { grupo: THREE.Group; ponto: Ponto; visual: PontoVisual }[] = []

  const criarPonto = (ponto: Ponto, cor: THREE.Color): { grupo: THREE.Group; visual: PontoVisual } => {
    const grupo = new THREE.Group()
    const visual = criarIndicador(cor)
    grupo.position.set(...ponto.pos)
    if (ponto.face) grupo.rotation.y = ROTACAO_DA_FACE[ponto.face]
    casa.add(grupo)
    pontosParaVestir.push({ grupo, ponto, visual })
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

  let aberta = false
  let abertura: gsap.core.Timeline | undefined

  /** Levanta o telhado. Só roda com o cenário pronto; se pedirem antes, espera por ele. */
  const levantarTelhado = () => {
    const telhado = cenario?.telhado
    if (menosMovimento || !telhado) {
      opcoes.aoAbrir()
      chamarAtencao()
      return
    }
    animados.push(telhado.objeto.position, ...telhado.materiais)
    abertura = gsap
      .timeline({
        onComplete: () => {
          telhado.objeto.visible = false
          chamarAtencao()
        },
      })
      .to(telhado.objeto.position, { y: '+=5.5', duration: 1.5, ease: 'power3.inOut' }, 0)
      .to(telhado.materiais, { opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.7)
      .call(() => opcoes.aoAbrir(), undefined, 1.0)
  }

  const abrir = () => {
    if (aberta) return
    aberta = true
    if (cenario) levantarTelhado()
  }

  void carregarCenario(casa, menosMovimento).then((pronto) => {
    if (destruida) return
    cenario = pronto
    for (const { grupo, ponto, visual } of pontosParaVestir) pronto.vestirPonto(grupo, ponto, visual.material)
    pronto.vestirQuadro(
      quadro,
      [...circuitos.values()].map((c) => c.chave.material),
    )
    casa.visible = true
    if (aberta) levantarTelhado()
  }, () => {
    // Sem cenário nenhum, ao menos os fios e os pontos de clique aparecem
    casa.visible = true
  })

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
    cenario?.animar(tempo)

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
      destruida = true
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
