import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCarrinho } from '../carrinho/contexto.ts'
import { Logo } from './Logo.tsx'
import './Cabecalho.css'

gsap.registerPlugin(useGSAP, ScrollTrigger)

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

  // Um fio amarelo na base do cabeçalho mostra quanto da página já foi rolado
  const progresso = useRef<HTMLSpanElement>(null)
  useGSAP(() => {
    gsap.fromTo(
      progresso.current,
      { scaleX: 0 },
      { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } },
    )
  })

  // No celular as seções ficam num menu que abre abaixo do cabeçalho
  const [menuAberto, setMenuAberto] = useState(false)
  const cabecalho = useRef<HTMLElement>(null)
  const botaoDoMenu = useRef<HTMLButtonElement>(null)
  const { key } = useLocation()

  // Trocar de página ou de seção fecha o menu
  const [chaveVista, setChaveVista] = useState(key)
  if (chaveVista !== key) {
    setChaveVista(key)
    setMenuAberto(false)
  }

  useEffect(() => {
    if (!menuAberto) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      setMenuAberto(false)
      botaoDoMenu.current?.focus()
    }
    const aoTocarFora = (evento: PointerEvent) => {
      if (!cabecalho.current?.contains(evento.target as Node)) setMenuAberto(false)
    }
    // Se a janela alarga até o menu deixar de existir, ele não fica marcado como aberto
    const largo = window.matchMedia('(min-width: 641px)')
    const aoAlargar = () => largo.matches && setMenuAberto(false)
    window.addEventListener('keydown', aoTeclar)
    document.addEventListener('pointerdown', aoTocarFora)
    largo.addEventListener('change', aoAlargar)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('pointerdown', aoTocarFora)
      largo.removeEventListener('change', aoAlargar)
    }
  }, [menuAberto])

  const fecharMenu = () => setMenuAberto(false)
  const itens = carrinho.totalDeItens

  return (
    <>
      <p className="promo">
        <strong>Frete grátis</strong> acima de R$ 299 <span>e 10x sem juros no cartão</span>
      </p>
      <header className="cabecalho" ref={cabecalho} data-menu={menuAberto ? 'aberto' : undefined}>
      <Link className="cabecalho-inicio" to="/" aria-label="Ampera, página inicial">
        <Logo />
      </Link>
      <p className="cabecalho-frase">Materiais elétricos para a casa inteira</p>
      <nav className="cabecalho-nav" id="cabecalho-menu" aria-label="Seções">
        <Link to="/#produtos" onClick={fecharMenu}>
          Produtos
        </Link>
        <Link to="/#kits" onClick={fecharMenu}>
          Kits<span className="cabecalho-so-menu">&nbsp;prontos</span>
        </Link>
        <Link className="cabecalho-so-menu" to="/#como" onClick={fecharMenu}>
          Como comprar
        </Link>
        <Link className="cabecalho-so-menu" to="/#duvidas" onClick={fecharMenu}>
          Dúvidas
        </Link>
      </nav>
      <button
        type="button"
        className="cabecalho-carrinho"
        aria-label={itens === 1 ? 'Carrinho, 1 item' : `Carrinho, ${itens} itens`}
        onClick={() => {
          fecharMenu()
          carrinho.abrir()
        }}
      >
        <svg className="cabecalho-sacola" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 7h12l-1 10H5L4 7zM7.5 7V5.5a2.5 2.5 0 015 0V7" />
        </svg>
        <span className="cabecalho-carrinho-texto">Carrinho</span>
        <span ref={contagem} className="cabecalho-contagem" data-vazio={itens === 0 || undefined} aria-hidden="true">
          {itens}
        </span>
      </button>
      <button
        ref={botaoDoMenu}
        type="button"
        className="cabecalho-menu"
        aria-controls="cabecalho-menu"
        aria-expanded={menuAberto}
        aria-label={menuAberto ? 'Fechar o menu' : 'Abrir o menu'}
        onClick={() => setMenuAberto((aberto) => !aberto)}
      >
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>
      <span ref={progresso} className="cabecalho-progresso" aria-hidden="true" />
      </header>
    </>
  )
}
