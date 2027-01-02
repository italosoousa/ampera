import * as THREE from 'three'
import { aplicarFacetado, cadaMaterial, carregarGlb } from '../glb.ts'
import type { Cenario } from './cenario.ts'
import { ALTURA_PAREDE, type TipoPonto } from './circuitos.ts'

const TINTA = 0x0e1b4d
const TIPOS: TipoPonto[] = ['lampada', 'interruptor', 'tomada', 'chuveiro', 'ar', 'abajur']
/** Materiais que não fazem sombra: o que é chão, vidro, água ou nuvem. */
const SEM_SOMBRA = /(_chao$|^vidro$|^agua$|^f_nuvem$|^grama$)/

/** Monta o cenário com o modelo feito no Blender. Os nomes dos nós vêm de scripts/modelos/casa.py. */
export async function criarCenarioDoModelo(casa: THREE.Group, menosMovimento: boolean): Promise<Cenario> {
  const raiz = (await carregarGlb('casa')).scene
  const pegar = (nome: string) => {
    const objeto = raiz.getObjectByName(nome)
    if (!objeto) throw new Error(`O modelo da casa veio sem "${nome}"`)
    return objeto
  }

  aplicarFacetado(raiz)
  cadaMaterial(raiz, (material, malha) => {
    malha.castShadow = !SEM_SOMBRA.test(material.name)
    malha.receiveShadow = material.name !== 'f_nuvem' && material.name !== 'vidro'
  })

  // Moldes dos pontos elétricos e do quadro: saem da cena e são copiados para cada lugar
  const moldes = new Map<TipoPonto, THREE.Object3D>()
  for (const tipo of TIPOS) moldes.set(tipo, pegar(`ponto_${tipo}`))
  const moldeDoQuadro = pegar('quadro')
  for (const molde of [...moldes.values(), moldeDoQuadro]) {
    molde.removeFromParent()
    molde.position.set(0, 0, 0)
    molde.traverse((objeto) => {
      objeto.castShadow = false
      objeto.receiveShadow = false
    })
  }
  let branco: THREE.Material | undefined
  cadaMaterial(moldes.get('lampada')!, (material) => {
    if (material.name === 'branco') branco = material
  })

  // Paredes translúcidas, com as arestas riscadas, para a instalação aparecer por dentro
  const paredes = pegar('paredes')
  const materialDaParede = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  })
  const materialDaAresta = new THREE.LineBasicMaterial({ color: TINTA, transparent: true, opacity: 0.62 })
  paredes.traverse((objeto) => {
    if (!(objeto instanceof THREE.Mesh)) return
    objeto.material = materialDaParede
    objeto.castShadow = false
    objeto.receiveShadow = false
    objeto.add(new THREE.LineSegments(new THREE.EdgesGeometry(objeto.geometry, 20), materialDaAresta))
  })

  // Telhado: os materiais são só dele, para poderem sumir sem apagar o resto da casa
  const objetoDoTelhado = pegar('telhado')
  let telhado: Cenario['telhado'] = null
  if (menosMovimento) {
    objetoDoTelhado.removeFromParent()
  } else {
    const copias = new Map<THREE.Material, THREE.Material>()
    objetoDoTelhado.traverse((objeto) => {
      if (!(objeto instanceof THREE.Mesh)) return
      const original = objeto.material as THREE.Material
      let copia = copias.get(original)
      if (!copia) {
        copia = original.clone()
        copia.transparent = true
        copias.set(original, copia)
      }
      objeto.material = copia
      objeto.receiveShadow = false
    })
    telhado = { objeto: objetoDoTelhado, materiais: [...copias.values()] }
  }

  const nuvens: { objeto: THREE.Object3D; x: number; passo: number }[] = []
  ;[0.16, 0.11, 0.2].forEach((passo, i) => {
    const objeto = pegar(`nuvem_${i}`)
    nuvens.push({ objeto, x: objeto.position.x, passo })
  })
  const copas: { objeto: THREE.Object3D; fase: number }[] = []
  for (let i = 0; i < 4; i++) {
    const objeto = pegar(`copa_${i}`)
    copas.push({ objeto, fase: objeto.position.x * 1.7 + objeto.position.z })
  }

  casa.add(raiz)

  return {
    telhado,

    animar(tempo) {
      if (menosMovimento) return
      for (const n of nuvens) n.objeto.position.x = n.x + Math.sin(tempo * n.passo) * 1.1
      for (const c of copas) {
        c.objeto.rotation.z = Math.sin(tempo * 0.9 + c.fase) * 0.035
        c.objeto.rotation.x = Math.cos(tempo * 0.7 + c.fase) * 0.025
      }
    },

    vestirPonto(grupo, ponto, indicador) {
      const peca = moldes.get(ponto.tipo)!.clone()
      peca.traverse((objeto) => {
        if (objeto instanceof THREE.Mesh && (objeto.material as THREE.Material).name === 'indicador') {
          objeto.material = indicador
        }
      })
      grupo.add(peca)
      if (ponto.tipo === 'lampada' && branco) {
        // O fio da lâmpada vai do bocal até a altura do teto
        const fio = ALTURA_PAREDE - ponto.pos[1]
        const malha = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, fio, 6), branco)
        malha.position.y = fio / 2
        grupo.add(malha)
      }
    },

    vestirQuadro(quadro, chaves) {
      const peca = moldeDoQuadro.clone()
      peca.traverse((objeto) => {
        if (!(objeto instanceof THREE.Mesh)) return
        const indice = /^chave_(\d)$/.exec((objeto.material as THREE.Material).name)
        if (indice && chaves[Number(indice[1])]) objeto.material = chaves[Number(indice[1])]
      })
      quadro.add(peca)
    },
  }
}
