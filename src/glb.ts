import type { Material, Object3D } from 'three'
import { Mesh } from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'

/* Os modelos 3D feitos no Blender ficam em public/modelos, como GLB sem compressão (não pedem
   decodificador). São gerados por `pnpm modelos`, a partir dos scripts da pasta scripts/. */

let carregador: GLTFLoader | undefined

/** Baixa e abre um modelo. Quem chama decide se guarda o resultado. */
export function carregarGlb(nome: string): Promise<GLTF> {
  carregador ??= new GLTFLoader()
  return carregador.loadAsync(`${import.meta.env.BASE_URL}modelos/${nome}.glb`)
}

/** Passa por todos os materiais de um objeto, uma vez cada. */
export function cadaMaterial(raiz: Object3D, fazer: (material: Material, malha: Mesh) => void): void {
  raiz.traverse((objeto) => {
    if (!(objeto instanceof Mesh)) return
    const materiais: Material[] = Array.isArray(objeto.material) ? objeto.material : [objeto.material]
    for (const material of materiais) fazer(material, objeto)
  })
}

/** No Blender, material de nome começado por "f_" é facetado: cada face com uma cor só, sem alisar. */
export function aplicarFacetado(raiz: Object3D): void {
  cadaMaterial(raiz, (material) => {
    if (!material.name.startsWith('f_') || !('flatShading' in material)) return
    material.flatShading = true
    material.needsUpdate = true
  })
}
