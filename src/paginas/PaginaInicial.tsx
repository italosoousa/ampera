import { Inicio } from '../inicio/Inicio.tsx'
import { Categorias, Chamada, ComoComprar, Depoimentos, Duvidas, Faixa, Kits, Numeros, Vantagens } from '../loja/Secoes.tsx'
import { NaObra } from '../loja/NaObra.tsx'
import { Catalogo } from '../produtos/Catalogo.tsx'
import { usePagina } from '../pagina.ts'
import { useRolagem } from '../rolagem.ts'

export function PaginaInicial() {
  usePagina('Ampera — materiais elétricos')
  // Quem chega por /#produtos vai direto ao catálogo; quem volta de um produto cai onde estava
  useRolagem()

  return (
    <>
      <Inicio />
      <Vantagens />
      <Categorias />
      <Faixa />
      <Catalogo />
      <NaObra />
      <Kits />
      <Numeros />
      <ComoComprar />
      <Depoimentos />
      <Duvidas />
      <Chamada />
    </>
  )
}
