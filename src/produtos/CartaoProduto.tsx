import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCarrinho } from '../carrinho/contexto.ts'
import { DESTAQUES, formatarPreco, parcelamento, type Produto } from './produtos.ts'
import './Catalogo.css'
import { colocarNaVitrine, type ItemDaVitrine } from './vitrine.ts'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const ANGULO_PARADO = -0.35
const GIRO_AO_APONTAR = 0.5

interface Props {
  produto: Produto
  oculto?: boolean
}

export function CartaoProduto({ produto, oculto }: Props) {
  const cartao = useRef<HTMLLIElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const item = useRef<ItemDaVitrine | null>(null)
  const angulo = useRef({ rolagem: ANGULO_PARADO, apontando: false })
  const carrinho = useCarrinho()
  const [adicionado, setAdicionado] = useState(false)
  const destaque = DESTAQUES[produto.id]
  const parcelas = parcelamento(produto.preco)

  useEffect(() => {
    if (!adicionado) return
    const espera = window.setTimeout(() => setAdicionado(false), 1600)
    return () => window.clearTimeout(espera)
  }, [adicionado])

  const girar = () => {
    const { rolagem, apontando } = angulo.current
    item.current?.girarPara(rolagem + (apontando ? GIRO_AO_APONTAR : 0))
  }

  // O produto gira conforme o cartão atravessa a tela, como um objeto visto ao passar por uma prateleira.
  useGSAP(
    () => {
      if (!canvas.current) return
      item.current = colocarNaVitrine(canvas.current, produto.modelo, ANGULO_PARADO)

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        ScrollTrigger.create({
          trigger: cartao.current,
          start: 'top bottom',
          end: 'bottom top',
          onUpdate: (self) => {
            angulo.current.rolagem = -0.75 + self.progress * 1.2
            girar()
          },
        })
      })

      return () => {
        item.current?.remover()
        item.current = null
      }
    },
    { scope: cartao, dependencies: [produto] },
  )

  const aoApontar = (evento: PointerEvent, apontando: boolean) => {
    if (evento.pointerType !== 'mouse') return
    angulo.current.apontando = apontando
    girar()
  }

  return (
    <li
      ref={cartao}
      className={oculto ? 'produto produto-oculto' : 'produto'}
      data-categoria={produto.categoria}
      onPointerEnter={(evento) => aoApontar(evento, true)}
      onPointerLeave={(evento) => aoApontar(evento, false)}
    >
      {destaque && (
        <span className="produto-selo" data-oferta={destaque.de ? '' : undefined}>
          {destaque.selo}
        </span>
      )}
      <Link className="produto-link" to={`/produto/${produto.id}`}>
        <div className="produto-vitrine">
          <canvas ref={canvas} aria-hidden="true" />
        </div>
        <h3 className="produto-nome">{produto.nome}</h3>
        <p className="produto-resumo">{produto.resumo}</p>
        <p className="produto-preco">
          {destaque?.de && (
            <>
              <span className="produto-de">
                <span className="so-leitor">De </span>
                {formatarPreco(destaque.de)}
              </span>{' '}
            </>
          )}
          {formatarPreco(produto.preco)} <span className="produto-unidade">{produto.unidade}</span>
        </p>
        <p className="produto-parcelas">{parcelas ?? '5% de desconto no Pix'}</p>
      </Link>
      <button
        type="button"
        className="produto-adicionar"
        data-adicionado={adicionado ? '' : undefined}
        aria-label={`Adicionar ${produto.nome} ao carrinho`}
        onClick={() => {
          carrinho.adicionar(produto.id, 1)
          setAdicionado(true)
        }}
      >
        {adicionado ? 'Adicionado' : 'Adicionar'}
      </button>
    </li>
  )
}
