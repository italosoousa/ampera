import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CartaoProduto } from './CartaoProduto.tsx'
import { CATEGORIAS, PRODUTOS, type CategoriaId } from './produtos.ts'
import './Catalogo.css'

gsap.registerPlugin(useGSAP, ScrollTrigger, Flip)

type Filtro = CategoriaId | 'todos'

export function Catalogo() {
  const raiz = useRef<HTMLElement>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const posicoesAntes = useRef<Flip.FlipState | null>(null)

  const filtrar = (novo: Filtro) => {
    if (novo === filtro || !raiz.current) return
    const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Guarda onde cada cartão está, para ele deslizar até o novo lugar em vez de pular
    posicoesAntes.current = menosMovimento ? null : Flip.getState(raiz.current.querySelectorAll('.produto'))
    setFiltro(novo)
  }

  // As categorias lá de cima pedem o filtro por um evento da página
  const filtrarAgora = useRef(filtrar)
  useEffect(() => {
    filtrarAgora.current = filtrar
  })
  useEffect(() => {
    const aoPedir = (evento: Event) => filtrarAgora.current((evento as CustomEvent<CategoriaId>).detail)
    window.addEventListener('ampera:categoria', aoPedir)
    return () => window.removeEventListener('ampera:categoria', aoPedir)
  }, [])

  // Os links de categoria do rodapé trazem o filtro junto com o endereço
  const { key, state } = useLocation()
  useEffect(() => {
    const pedida = (state as { categoria?: CategoriaId } | null)?.categoria
    if (pedida && CATEGORIAS.some((categoria) => categoria.id === pedida)) filtrarAgora.current(pedida)
  }, [key, state])

  useGSAP(
    () => {
      const antes = posicoesAntes.current
      posicoesAntes.current = null
      // O recálculo espera a rolagem parar: feito no meio dela, interrompe o deslize até o catálogo
      if (!antes) {
        ScrollTrigger.refresh(true)
        return
      }
      Flip.from(antes, {
        duration: 0.4,
        ease: 'power2.out',
        absolute: true,
        onEnter: (elementos) => gsap.fromTo(elementos, { opacity: 0 }, { opacity: 1, duration: 0.3 }),
        onLeave: (elementos) => gsap.to(elementos, { opacity: 0, duration: 0.15 }),
        onComplete: () => ScrollTrigger.refresh(true),
      })
    },
    { scope: raiz, dependencies: [filtro] },
  )

  const visiveis = PRODUTOS.filter((p) => filtro === 'todos' || p.categoria === filtro).length

  return (
    <section className="catalogo" id="produtos" ref={raiz} aria-labelledby="catalogo-titulo">
      <div className="catalogo-topo">
        <h2 className="catalogo-titulo" id="catalogo-titulo">
          Tudo o que vai dentro da parede
        </h2>
        <p className="catalogo-apoio">
          São os doze itens que montam os cinco circuitos da casa lá de cima, do cabo ao disjuntor. Gire cada um
          com a rolagem ou abra para ver a ficha técnica.
        </p>
      </div>

      <div className="catalogo-filtros" role="group" aria-label="Filtrar por categoria">
        <button type="button" className="filtro" aria-pressed={filtro === 'todos'} onClick={() => filtrar('todos')}>
          Todos
        </button>
        {CATEGORIAS.map((categoria) => (
          <button
            key={categoria.id}
            type="button"
            className="filtro"
            aria-pressed={filtro === categoria.id}
            onClick={() => filtrar(categoria.id)}
          >
            {categoria.nome}
          </button>
        ))}
        <p className="catalogo-contagem" aria-live="polite">
          {visiveis === 1 ? '1 produto' : `${visiveis} produtos`}
        </p>
      </div>

      <ul className="catalogo-grade">
        {PRODUTOS.map((produto) => (
          <CartaoProduto
            key={produto.id}
            produto={produto}
            oculto={filtro !== 'todos' && produto.categoria !== filtro}
          />
        ))}
      </ul>
    </section>
  )
}
