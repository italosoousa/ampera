import type * as THREE from 'three'
import type { Ponto } from './circuitos.ts'

/* O cenário é tudo o que se vê da casa e não é fio: ilha, jardim, paredes, móveis, telhado e o
   desenho de cada ponto elétrico. Ele vem do modelo feito no Blender (public/modelos/casa.glb).
   Se o arquivo não carregar, entra o cenário antigo, montado por código com formas simples. */

export interface Cenario {
  /** Move o que tem vida própria (nuvens, copas das árvores). */
  animar: (tempo: number) => void
  /** O telhado e os materiais que somem com ele. Com movimento reduzido não há telhado. */
  telhado: { objeto: THREE.Object3D; materiais: THREE.Material[] } | null
  /** Desenha o ponto dentro do grupo dele, com o material que acende. */
  vestirPonto: (grupo: THREE.Group, ponto: Ponto, indicador: THREE.Material) => void
  /** Desenha o quadro de distribuição, com uma chave para cada circuito. */
  vestirQuadro: (quadro: THREE.Group, chaves: THREE.Material[]) => void
}

export async function carregarCenario(casa: THREE.Group, menosMovimento: boolean): Promise<Cenario> {
  try {
    const { criarCenarioDoModelo } = await import('./cenarioModelo.ts')
    return await criarCenarioDoModelo(casa, menosMovimento)
  } catch {
    const { criarCenarioPorCodigo } = await import('./cenarioCodigo.ts')
    return criarCenarioPorCodigo(casa, menosMovimento)
  }
}
