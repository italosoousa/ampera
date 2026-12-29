import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { Inicio } from '../inicio/Inicio.tsx'
import { Categorias, Chamada, ComoComprar, Depoimentos, Duvidas, Faixa, Kits, Numeros, Vantagens } from '../loja/Secoes.tsx'
import { NaObra } from '../loja/NaObra.tsx'
import { Catalogo } from '../produtos/Catalogo.tsx'

export function PaginaInicial() {
  const { hash, key } = useLocation()
  const chegando = useRef(true)

  useEffect(() => {
    document.title = 'Ampera — materiais elétricos'
  }, [])

  // Quem chega por /#produtos, vindo de outra página, vai direto ao catálogo
  // (direto ao chegar; deslizando quando a pessoa já está na página)
  useEffect(() => {
    const direto = chegando.current
    chegando.current = false
    if (!hash) {
      // Voltando de um produto pelo logo: começa do topo
      if (direto) window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: direto ? 'instant' : 'auto' })
  }, [hash, key])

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
