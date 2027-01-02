import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { carregarGlb } from '../glb.ts'
import type { Modelo } from './produtos.ts'

/* Os produtos vêm de um modelo feito no Blender (public/modelos/produtos.glb), que chega depois da
   página. Os rolos de cabo mudam de cor e de bitola e por isso são desenhados aqui, por código. As
   versões antigas dos outros produtos, de formas simples, ficam de reserva para quando o arquivo não
   carrega. De um jeito ou de outro, o modelo sai centralizado e com o maior lado medindo TAMANHO. */

const TAMANHO = 1.7

/** Altura do chão da vitrine, onde os produtos ficam apoiados. */
export const CHAO = -0.78

const plastico = (cor: THREE.ColorRepresentation, aspereza = 0.5) =>
  new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza })

const BRANCO = 0xfafbfc
const CINZA = 0xdde3ea
const ESCURO = 0x1c2638
const COBRE = new THREE.MeshStandardMaterial({ color: 0xc8793a, roughness: 0.35, metalness: 0.85 })
const METAL = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.3, metalness: 0.9 })

function malha(
  geometria: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geometria, material)
  m.position.set(x, y, z)
  return m
}

/** Texto impresso numa peça, como a inscrição de um disjuntor. */
function etiqueta(texto: string, largura: number, altura: number, cor = '#14233b'): THREE.Mesh {
  const tela = document.createElement('canvas')
  tela.width = 256
  tela.height = Math.round((256 * altura) / largura)
  const ctx = tela.getContext('2d')
  if (ctx) {
    ctx.font = `700 ${Math.round(tela.height * 0.62)}px "Archivo Variable", system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = cor
    ctx.fillText(texto, tela.width / 2, tela.height / 2, tela.width * 0.94)
  }
  const textura = new THREE.CanvasTexture(tela)
  textura.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(
    new THREE.PlaneGeometry(largura, altura),
    new THREE.MeshBasicMaterial({ map: textura, transparent: true }),
  )
}

/** Um rolo: voltas lado a lado, empilhadas em camadas. */
function rolo(opcoes: {
  raioDoFio: number
  raioInterno: number
  voltas: number
  camadas: number
  material: THREE.Material
  corrugado?: boolean
}): { grupo: THREE.Group; raioExterno: number; topo: number } {
  const { raioDoFio: r, raioInterno, voltas, camadas, material, corrugado } = opcoes
  const grupo = new THREE.Group()
  const passo = r * 1.96

  for (let c = 0; c < camadas; c++) {
    for (let v = 0; v < voltas; v++) {
      const raio = raioInterno + v * passo + (c % 2) * r
      const geometria = new THREE.TorusGeometry(raio, r, 10, corrugado ? 260 : 64)
      if (corrugado) {
        // Gomos do eletroduto: o tubo engrossa e afina ao longo da volta
        const pos = geometria.attributes.position
        const v3 = new THREE.Vector3()
        for (let i = 0; i < pos.count; i++) {
          v3.fromBufferAttribute(pos, i)
          const u = Math.atan2(v3.y, v3.x)
          const centro = new THREE.Vector3(Math.cos(u) * raio, Math.sin(u) * raio, 0)
          v3.sub(centro)
            .multiplyScalar(1 + 0.13 * Math.sin(u * 44))
            .add(centro)
          pos.setXYZ(i, v3.x, v3.y, v3.z)
        }
        geometria.computeVertexNormals()
      }
      const volta = malha(geometria, material, 0, (c - (camadas - 1) / 2) * passo, 0)
      volta.rotation.x = Math.PI / 2
      grupo.add(volta)
    }
  }

  // Abraçadeiras que seguram o rolo
  const meio = raioInterno + ((voltas - 1) * passo) / 2
  const largura = (voltas * passo) / 2 + r * 0.6
  const altura = (camadas * passo) / 2 + r * 0.25
  const fita = plastico(ESCURO, 0.6)
  for (let i = 0; i < 3; i++) {
    const suporte = new THREE.Group()
    suporte.rotation.y = (i * Math.PI * 2) / 3 + 0.5
    const laco = malha(new THREE.TorusGeometry(1, 0.035, 6, 28), fita, meio, 0, 0)
    laco.scale.set(largura, altura, 1.4)
    suporte.add(laco)
    grupo.add(suporte)
  }

  return { grupo, raioExterno: raioInterno + (voltas - 1) * passo + r, topo: ((camadas - 1) / 2) * passo }
}

/** O caminho do fio num rolo: sobe dando voltas, passa para a camada de fora e desce, como numa bobina. */
class Enrolado extends THREE.Curve<THREE.Vector3> {
  raioInterno: number
  passo: number
  voltas: number
  camadas: number

  constructor(raioInterno: number, passo: number, voltas: number, camadas: number) {
    super()
    this.raioInterno = raioInterno
    this.passo = passo
    this.voltas = voltas
    this.camadas = camadas
  }

  override getPoint(t: number, alvo = new THREE.Vector3()): THREE.Vector3 {
    const total = t * this.voltas * this.camadas
    const camada = Math.min(this.camadas - 1, Math.floor(total / this.voltas))
    const naCamada = total - camada * this.voltas
    // No último quarto de volta o fio escorrega para a camada seguinte
    const troca = camada < this.camadas - 1 ? THREE.MathUtils.smoothstep(naCamada, this.voltas - 0.25, this.voltas) : 0
    const raio = this.raioInterno + (camada + troca) * this.passo * 0.92
    const subida = camada % 2 === 1 ? naCamada : this.voltas - naCamada
    const angulo = total * Math.PI * 2
    return alvo.set(Math.cos(angulo) * raio, (subida - this.voltas / 2) * this.passo, Math.sin(angulo) * raio)
  }
}

function criarCabo(cor: string, bitola: number): THREE.Group {
  const r = 0.03 + Math.sqrt(bitola) * 0.02
  const material = plastico(cor, 0.38)
  const grupo = new THREE.Group()
  const passo = r * 2.02
  const voltas = 5
  const camadas = 4
  const raioInterno = 0.42

  const caminho = new Enrolado(raioInterno, passo, voltas, camadas)
  grupo.add(new THREE.Mesh(new THREE.TubeGeometry(caminho, voltas * camadas * 44, r, 9), material))
  const raioDeFora = raioInterno + (camadas - 1) * passo * 0.92
  const topo = (voltas / 2) * passo

  // A ponta solta sai do fim da última volta
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(raioDeFora, topo, 0),
    new THREE.Vector3(raioDeFora + 0.03, topo + 0.03, 0.22),
    new THREE.Vector3(raioDeFora + 0.2, topo + 0.03, 0.42),
    new THREE.Vector3(raioDeFora + 0.42, topo, 0.5),
  ])
  grupo.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 24, r, 9), material))

  // Desencapada, a ponta mostra os fios de cobre torcidos
  const fim = curva.getPoint(1)
  const direcao = curva.getTangent(1)
  const ponta = new THREE.Group()
  ponta.position.copy(fim)
  ponta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direcao)
  ponta.add(malha(new THREE.CylinderGeometry(r, r * 0.9, r * 0.5, 12), material, 0, r * 0.1, 0))
  const fio = new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.17, 6)
  ponta.add(malha(fio, COBRE, 0, 0.085, 0))
  for (let i = 0; i < 6; i++) {
    const angulo = (i * Math.PI) / 3
    const condutor = malha(fio, COBRE, Math.cos(angulo) * r * 0.4, 0.085, Math.sin(angulo) * r * 0.4)
    // Uma leve torção, como o cabo flexível de verdade
    condutor.rotation.set(Math.cos(angulo) * 0.12, 0, -Math.sin(angulo) * 0.12)
    ponta.add(condutor)
  }
  grupo.add(ponta)

  // Fitas que seguram o rolo
  const meio = (raioInterno + raioDeFora) / 2
  const meiaLargura = (raioDeFora - raioInterno) / 2 + r * 1.25
  const meiaAltura = topo + r * 1.25
  const canto = r * 1.1
  const contorno = new THREE.Shape()
    .moveTo(-meiaLargura + canto, -meiaAltura)
    .lineTo(meiaLargura - canto, -meiaAltura)
    .quadraticCurveTo(meiaLargura, -meiaAltura, meiaLargura, -meiaAltura + canto)
    .lineTo(meiaLargura, meiaAltura - canto)
    .quadraticCurveTo(meiaLargura, meiaAltura, meiaLargura - canto, meiaAltura)
    .lineTo(-meiaLargura + canto, meiaAltura)
    .quadraticCurveTo(-meiaLargura, meiaAltura, -meiaLargura, meiaAltura - canto)
    .lineTo(-meiaLargura, -meiaAltura + canto)
    .quadraticCurveTo(-meiaLargura, -meiaAltura, -meiaLargura + canto, -meiaAltura)
  const miolo = new THREE.Path(
    contorno.getPoints(6).map((ponto) => {
      const fator = 1 - 0.014 / Math.max(Math.abs(ponto.x), Math.abs(ponto.y))
      return new THREE.Vector2(ponto.x * fator, ponto.y * fator)
    }),
  )
  contorno.holes.push(miolo)
  const fita = new THREE.ExtrudeGeometry(contorno, { depth: 0.07, bevelEnabled: false, curveSegments: 6 })
  fita.translate(meio, 0, -0.035)
  const materialDaFita = plastico(0xf4f6f9, 0.6)
  for (let i = 0; i < 3; i++) {
    const laco = new THREE.Mesh(fita, materialDaFita)
    laco.rotation.y = (i * Math.PI * 2) / 3 + 1.3
    grupo.add(laco)
  }

  grupo.rotation.x = 0.5
  return grupo
}

function criarEletroduto(): THREE.Group {
  const { grupo } = rolo({
    raioDoFio: 0.085,
    raioInterno: 0.46,
    voltas: 2,
    camadas: 4,
    material: plastico(0xf2c21a, 0.55),
    corrugado: true,
  })
  grupo.rotation.x = 0.5
  return grupo
}

/** Placa 4×2 com a caixa do mecanismo atrás. */
function criarPlaca(): THREE.Group {
  const grupo = new THREE.Group()
  grupo.add(malha(new RoundedBoxGeometry(0.78, 1.2, 0.07, 4, 0.03), plastico(BRANCO, 0.4)))
  grupo.add(malha(new THREE.BoxGeometry(0.56, 0.86, 0.26), plastico(CINZA, 0.7), 0, 0, -0.16))
  return grupo
}

function criarTomada(modulos: 1 | 2, corrente: 10 | 20): THREE.Group {
  const grupo = criarPlaca()
  const furo = corrente === 20 ? 0.03 : 0.023
  const alturas = modulos === 2 ? [0.27, -0.27] : [0]
  for (const y of alturas) {
    grupo.add(malha(new RoundedBoxGeometry(0.5, 0.46, 0.03, 3, 0.012), plastico(0xeef1f5, 0.45), 0, y, 0.04))
    const rebaixo = malha(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 6), plastico(CINZA, 0.5), 0, y, 0.058)
    rebaixo.rotation.x = Math.PI / 2
    grupo.add(rebaixo)
    for (const [dx, dy] of [
      [-0.1, 0],
      [0.1, 0],
      [0, 0.04],
    ]) {
      const pino = malha(new THREE.CylinderGeometry(furo, furo, 0.02, 14), plastico(ESCURO, 0.8), dx, y + dy, 0.064)
      pino.rotation.x = Math.PI / 2
      grupo.add(pino)
    }
  }
  return grupo
}

function criarInterruptor(teclas: 1 | 2): THREE.Group {
  const grupo = criarPlaca()
  grupo.add(malha(new RoundedBoxGeometry(0.52, 0.62, 0.03, 3, 0.012), plastico(0xeef1f5, 0.45), 0, 0, 0.04))
  const largura = teclas === 2 ? 0.2 : 0.36
  const posicoes = teclas === 2 ? [-0.115, 0.115] : [0]
  for (const x of posicoes) {
    const tecla = malha(new RoundedBoxGeometry(largura, 0.5, 0.07, 3, 0.02), plastico(BRANCO, 0.35), x, 0, 0.07)
    tecla.rotation.x = -0.13
    tecla.add(malha(new THREE.BoxGeometry(largura * 0.4, 0.016, 0.01), plastico(0x2f7fd6, 0.4), 0, 0.17, 0.038))
    grupo.add(tecla)
  }
  return grupo
}

/** Um disjuntor de trilho DIN, com `polos` módulos lado a lado. */
function criarDisjuntor(polos: 1 | 2, rotulo: string, opcoes: { dr?: boolean } = {}): THREE.Group {
  const grupo = new THREE.Group()
  const modulo = 0.36
  const largura = modulo * polos
  const corpo = plastico(0xf3f5f8, 0.5)

  grupo.add(malha(new RoundedBoxGeometry(largura, 1.7, 0.9, 3, 0.025), corpo))
  grupo.add(malha(new RoundedBoxGeometry(largura, 0.9, 0.3, 3, 0.025), corpo, 0, 0, 0.58))
  grupo.add(malha(new THREE.BoxGeometry(largura * 0.96, 0.34, 0.12), plastico(0x8793a3, 0.6), 0, 0, -0.5))

  // Divisão entre os polos e os parafusos dos bornes
  for (let p = 0; p < polos; p++) {
    const x = (p - (polos - 1) / 2) * modulo
    for (const y of [0.66, -0.66]) {
      const parafuso = malha(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 16), METAL, x, y, 0.45)
      parafuso.rotation.x = Math.PI / 2
      grupo.add(parafuso)
      grupo.add(malha(new THREE.BoxGeometry(0.11, 0.02, 0.02), plastico(ESCURO), x, y, 0.475))
    }
    if (p > 0) grupo.add(malha(new THREE.BoxGeometry(0.008, 1.7, 0.905), plastico(0xc9d1da), x - modulo / 2, 0, 0))
  }

  // Alavanca, para cima: ligado
  const alavanca = malha(
    new RoundedBoxGeometry(largura * 0.72, 0.15, 0.36, 3, 0.02),
    plastico(opcoes.dr ? 0x2f7fd6 : ESCURO, 0.45),
    0,
    0.14,
    0.82,
  )
  alavanca.rotation.x = -0.55
  grupo.add(alavanca)

  const inscricao = etiqueta(rotulo, largura * 0.86, 0.17)
  inscricao.position.set(0, -0.2, 0.732)
  grupo.add(inscricao)

  if (opcoes.dr) {
    grupo.add(malha(new RoundedBoxGeometry(0.13, 0.13, 0.06, 2, 0.015), plastico(0xf2c21a, 0.4), largura * 0.24, 0.3, 0.74))
    const teste = etiqueta('T', 0.09, 0.09)
    teste.position.set(largura * 0.24, 0.3, 0.772)
    grupo.add(teste)
  } else {
    grupo.add(malha(new THREE.BoxGeometry(0.07, 0.04, 0.01), plastico(0x2e9e5b), 0, 0.33, 0.732))
  }

  return grupo
}

function criarQuadro(modulos: number): THREE.Group {
  const grupo = new THREE.Group()
  grupo.add(malha(new RoundedBoxGeometry(1.75, 1.25, 0.4, 4, 0.04), plastico(0xf4f6f9, 0.5)))
  grupo.add(malha(new THREE.BoxGeometry(1.5, 0.95, 0.02), plastico(0xe1e7ee, 0.6), 0, 0, 0.2))
  grupo.add(malha(new THREE.BoxGeometry(1.42, 0.5, 0.03), plastico(0xcbd4de, 0.6), 0, 0, 0.215))

  const passo = 1.34 / modulos
  const cores = [0xf2a900, 0x2f7fd6, 0x2e9e5b, 0xd8362b, 0x7a4fd6]
  for (let i = 0; i < modulos; i++) {
    const x = (i - (modulos - 1) / 2) * passo
    grupo.add(malha(new THREE.BoxGeometry(passo * 0.9, 0.42, 0.1), plastico(BRANCO, 0.45), x, 0, 0.27))
    const cor = i < cores.length ? cores[i] : ESCURO
    grupo.add(malha(new THREE.BoxGeometry(passo * 0.55, 0.11, 0.06), plastico(cor, 0.45), x, 0.05, 0.34))
  }

  // Porta fumê entreaberta, presa pela dobradiça da esquerda
  const dobradica = new THREE.Group()
  dobradica.position.set(-0.76, 0, 0.23)
  dobradica.rotation.y = -0.75
  dobradica.add(
    malha(
      new RoundedBoxGeometry(1.52, 1.0, 0.03, 3, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x3e5170, roughness: 0.2, transparent: true, opacity: 0.38 }),
      0.76,
      0,
      0,
    ),
  )
  grupo.add(dobradica)
  return grupo
}

function criarLampada(): THREE.Group {
  const grupo = new THREE.Group()
  const bulbo = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff1cf,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  })
  grupo.add(malha(new THREE.SphereGeometry(0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.63), bulbo, 0, 0.14, 0))
  grupo.add(malha(new THREE.CylinderGeometry(0.455, 0.22, 0.42, 40), plastico(0xf1f3f6, 0.55), 0, -0.25, 0))
  grupo.add(malha(new THREE.CylinderGeometry(0.2, 0.185, 0.3, 28), METAL, 0, -0.61, 0))
  for (let i = 0; i < 4; i++) {
    const rosca = malha(new THREE.TorusGeometry(0.195, 0.018, 8, 28), METAL, 0, -0.5 - i * 0.07, 0)
    rosca.rotation.x = Math.PI / 2
    rosca.rotation.y = 0.12
    grupo.add(rosca)
  }
  grupo.add(malha(new THREE.CylinderGeometry(0.1, 0.05, 0.07, 20), plastico(ESCURO, 0.6), 0, -0.795, 0))
  grupo.add(malha(new THREE.CylinderGeometry(0.05, 0.04, 0.03, 16), METAL, 0, -0.84, 0))
  return grupo
}

function criarPorCodigo(modelo: Modelo): THREE.Group {
  switch (modelo.tipo) {
    case 'cabo':
      return criarCabo(modelo.cor, modelo.bitola)
    case 'eletroduto':
      return criarEletroduto()
    case 'tomada':
      return criarTomada(modelo.modulos, modelo.corrente)
    case 'interruptor':
      return criarInterruptor(modelo.teclas)
    case 'disjuntor':
      return criarDisjuntor(modelo.polos, modelo.rotulo)
    case 'dr':
      return criarDisjuntor(2, modelo.rotulo, { dr: true })
    case 'quadro':
      return criarQuadro(modelo.modulos)
    case 'lampada':
      return criarLampada()
  }
}

// ---------- Modelos do arquivo ----------

/** Nome do nó deste produto em produtos.glb (ver scripts/modelos/produtos.py). Sem nome, é feito por código. */
function nomeNoArquivo(modelo: Modelo): string | null {
  switch (modelo.tipo) {
    case 'cabo':
      return null
    case 'eletroduto':
      return 'eletroduto'
    case 'tomada':
      return `tomada_${modelo.modulos}_${modelo.corrente}`
    case 'interruptor':
      return `interruptor_${modelo.teclas}`
    case 'disjuntor':
      return `disjuntor_${modelo.polos}`
    case 'dr':
      return 'dr'
    case 'quadro':
      return `quadro_${modelo.modulos}`
    case 'lampada':
      return 'lampada'
  }
}

/** O arquivo aberto; `null` se não carregou; `undefined` enquanto ainda não chegou. */
let arquivo: THREE.Object3D | null | undefined
let pedido: Promise<THREE.Object3D | null> | undefined

function pedirArquivo(): Promise<THREE.Object3D | null> {
  pedido ??= carregarGlb('produtos').then(
    (gltf) => {
      // A geometria e os materiais são os mesmos em todas as cópias: não saem da memória com elas
      gltf.scene.traverse((objeto) => {
        if (!(objeto instanceof THREE.Mesh)) return
        objeto.geometry.userData.compartilhado = true
        ;(objeto.material as THREE.Material).userData.compartilhado = true
      })
      arquivo = gltf.scene
      return arquivo
    },
    () => {
      arquivo = null
      return null
    },
  )
  return pedido
}

function criarDoArquivo(raiz: THREE.Object3D, modelo: Modelo): THREE.Group | null {
  const nome = nomeNoArquivo(modelo)
  const molde = nome ? raiz.getObjectByName(nome) : undefined
  if (!molde) return null
  const peca = new THREE.Group()
  const copia = molde.clone()
  copia.position.set(0, 0, 0)
  peca.add(copia)

  // A inscrição do disjuntor muda de um produto para outro: é escrita aqui, em cima do modelo
  if (modelo.tipo === 'disjuntor' || modelo.tipo === 'dr') {
    const largura = 0.36 * (modelo.tipo === 'dr' ? 2 : modelo.polos)
    const inscricao = etiqueta(modelo.rotulo, largura * 0.86, 0.17)
    inscricao.position.set(0, -0.25, 0.732)
    peca.add(inscricao)
    if (modelo.tipo === 'dr') {
      const teste = etiqueta('T', 0.09, 0.09)
      teste.position.set(largura * 0.24, 0.3, 0.777)
      peca.add(teste)
    }
  }
  return peca
}

/**
 * Monta o modelo de um produto. Se o arquivo dos modelos ainda não chegou, o grupo volta vazio e é
 * preenchido quando ele chegar; `aoTrocar` avisa quem desenha sob demanda.
 */
export function criarModelo(modelo: Modelo, aoTrocar?: () => void): THREE.Group {
  const casca = new THREE.Group()
  const preencher = (raiz: THREE.Object3D | null) => {
    if (casca.userData.descartado) return
    casca.add(finalizar((raiz && criarDoArquivo(raiz, modelo)) ?? criarPorCodigo(modelo)))
  }
  if (nomeNoArquivo(modelo) === null) {
    casca.add(finalizar(criarPorCodigo(modelo)))
  } else if (arquivo !== undefined) {
    preencher(arquivo)
  } else {
    void pedirArquivo().then((raiz) => {
      preencher(raiz)
      aoTrocar?.()
    })
  }
  return casca
}

/** Centraliza, ajusta a escala e apoia a peça no chão, para todas ocuparem o mesmo espaço. */
function finalizar(peca: THREE.Group): THREE.Group {
  const caixa = new THREE.Box3().setFromObject(peca)
  const tamanho = caixa.getSize(new THREE.Vector3())
  const centro = caixa.getCenter(new THREE.Vector3())
  const escala = TAMANHO / Math.max(tamanho.x, tamanho.y, tamanho.z)
  peca.position.sub(centro)

  const modeloPronto = new THREE.Group()
  const ajuste = new THREE.Group()
  ajuste.scale.setScalar(escala)
  ajuste.add(peca)
  modeloPronto.add(ajuste)
  ajuste.position.y = CHAO - new THREE.Box3().setFromObject(modeloPronto).min.y
  return modeloPronto
}

/** Um pedaço do cabo visto de perto, com a ponta desencapada: mostra a isolação e os fios de cobre. */
export function criarCorteDoCabo(cor: string, bitola: number): THREE.Group {
  const grupo = new THREE.Group()
  // Proporção entre o cobre e o diâmetro externo, que cresce com a seção do cabo
  const raioDoCobre = bitola >= 6 ? 0.63 : bitola >= 2.5 ? 0.57 : 0.55
  const aneis = bitola >= 6 ? 4 : bitola >= 2.5 ? 3 : 2
  const raioDoFio = raioDoCobre / (2 * aneis + 1)

  // Isolação: um tubo de verdade, com a borda do corte arredondada e o cobre saindo de dentro
  const miolo = raioDoCobre + 0.012
  const perfil = [
    [miolo, 0.58],
    [miolo, 0.7],
    [0.93, 0.7],
    [0.985, 0.675],
    [1, 0.62],
    [1, -2.5],
    [0, -2.5],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const isolacao = malha(new THREE.LatheGeometry(perfil, 56), plastico(cor, 0.38))
  isolacao.rotation.z = -Math.PI / 2
  grupo.add(isolacao)

  // Cada fio tem a ponta levemente chanfrada, como sai do alicate
  const rf = raioDoFio * 0.97
  const fio = new THREE.LatheGeometry(
    [
      [0, 0.75],
      [rf * 0.78, 0.75],
      [rf, 0.75 - rf * 0.3],
      [rf, -0.75],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    12,
  )
  for (let q = -aneis; q <= aneis; q++) {
    for (let r = -aneis; r <= aneis; r++) {
      if (Math.abs(q + r) > aneis) continue
      const y = (q + r / 2) * 2 * raioDoFio
      const z = r * Math.sqrt(3) * raioDoFio
      const condutor = malha(fio, COBRE, 1.4, y, z)
      condutor.rotation.z = -Math.PI / 2
      grupo.add(condutor)
    }
  }

  // Quase de lado, com a ponta de cobre um pouco virada para quem olha
  grupo.rotation.y = 0.1
  return finalizar(grupo)
}

/** Libera a memória de vídeo de um modelo que saiu de cena. */
export function descartarModelo(modelo: THREE.Object3D): void {
  modelo.userData.descartado = true
  modelo.traverse((objeto) => {
    if (!(objeto instanceof THREE.Mesh)) return
    if (!objeto.geometry.userData.compartilhado) objeto.geometry.dispose()
    const materiais: THREE.Material[] = Array.isArray(objeto.material) ? objeto.material : [objeto.material]
    for (const material of materiais) {
      // COBRE e METAL, e os materiais do arquivo, são compartilhados entre os modelos
      if (material === COBRE || material === METAL || material.userData.compartilhado) continue
      if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
      material.dispose()
    }
  })
}
