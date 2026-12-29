import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useCarrinho } from '../carrinho/contexto.ts'
import { Logo } from './Logo.tsx'
import './Cabecalho.css'

gsap.registerPlugin(useGSAP)

export function Cabecalho() {
  const carrinho = useCarrinho()
  const contagem = useRef<HTMLSpanElement>(null)
  const anterior = useRef(carrinho.totalDeItens)

  // O número dá um pulo quando entra item no carrinho: confirma que o clique valeu
  useGSAP(
    () => {
      const aumentou = carrinho.totalDeItens > anterior.current
      anterior.current = carrinho.totalDeItens
      if (!aumentou || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.fromTo(contagem.current, { scale: 1.45 }, { scale: 1, duration: 0.45, ease: 'back.out(2.2)' })
    },
    { dependencies: [carrinho.totalDeItens] },
  )

  const itens = carrinho.totalDeItens

  return (
    <header className="cabecalho">
      <Link className="cabecalho-inicio" to="/" aria-label="Ampera, página inicial">
        <Logo />
      </Link>
      <p className="cabecalho-frase">Materiais elétricos para a casa inteira</p>
      <nav className="cabecalho-nav" aria-label="Seções">
        <Link to="/#produtos">Produtos</Link>
      </nav>
      <button
        type="button"
        className="cabecalho-carrinho"
        aria-label={itens === 1 ? 'Carrinho, 1 item' : `Carrinho, ${itens} itens`}
        onClick={carrinho.abrir}
      >
        <svg className="cabecalho-sacola" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 7h12l-1 10H5L4 7zM7.5 7V5.5a2.5 2.5 0 015 0V7" />
        </svg>
        <span className="cabecalho-carrinho-texto">Carrinho</span>
        <span ref={contagem} className="cabecalho-contagem" data-vazio={itens === 0 || undefined} aria-hidden="true">
          {itens}
        </span>
      </button>
    </header>
  )
}
