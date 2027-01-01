import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { buscarProduto, formatarPreco, type CategoriaId } from '../produtos/produtos.ts'
import { colocarNaVitrine, type ItemDaVitrine } from '../produtos/vitrine.ts'
import { useRevelar } from './useRevelar.ts'
import './NaObra.css'

gsap.registerPlugin(useGSAP, ScrollTrigger)

interface Cena {
  /** Código da foto no Unsplash; a imagem é servida de lá, no tamanho que a tela pedir. */
  foto: string
  descricao: string
  autor: string
  pagina: string
  categoria: CategoriaId
  produto: string
  titulo: string
  texto: string
}

const CENAS: Cena[] = [
  {
    foto: 'photo-1660330589693-99889d60181e',
    descricao: 'Eletricista de camisa amarela apertando um borne dentro de um quadro elétrico',
    autor: 'Raze Solar',
    pagina: 'https://unsplash.com/@razesolar',
    categoria: 'protecao',
    produto: 'disjuntor-monopolar-16-a',
    titulo: 'No quadro, cada circuito tem o seu disjuntor',
    texto:
      'É ele que desliga sozinho quando a corrente passa do que o cabo aguenta. Um para a iluminação, um para as tomadas, um só para o chuveiro: se um desarma, o resto da casa continua aceso.',
  },
  {
    foto: 'photo-1682345262055-8f95f3c513ea',
    descricao: 'Mão com luva segurando a ponta desencapada de um cabo elétrico',
    autor: 'Jimmy Nilsson Masth',
    pagina: 'https://unsplash.com/@jimmynilssonmasth',
    categoria: 'cabos',
    produto: 'cabo-flexivel-2-5-mm',
    titulo: 'Dentro da parede, a bitola certa',
    texto:
      'Cabo fino demais esquenta. Por isso a iluminação usa 1,5 mm², as tomadas 2,5 mm² e o chuveiro 6 mm². Todos os nossos rolos são de cobre, com 100 metros e isolação antichama.',
  },
  {
    foto: 'photo-1621905252507-b35492cc74b4',
    descricao: 'Eletricista de capacete amarelo instalando um ponto elétrico na parede',
    autor: 'Emmanuel Ikwuegbu',
    pagina: 'https://unsplash.com/@emmages',
    categoria: 'tomadas',
    produto: 'tomada-2p-t-10-a',
    titulo: 'Na ponta, a tomada que você usa todo dia',
    texto:
      'Padrão brasileiro de três pinos, com o terra no meio. A de 10 A serve para a maioria dos aparelhos; micro-ondas, air fryer e máquina de lavar pedem a de 20 A.',
  },
]

const endereco = (foto: string, largura: number) =>
  `https://images.unsplash.com/${foto}?auto=format&fit=crop&w=${largura}&q=70`

function CenaDaObra({ cena, invertida }: { cena: Cena; invertida: boolean }) {
  const raiz = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const produto = buscarProduto(cena.produto)

  useGSAP(
    () => {
      if (!produto) return
      let item: ItemDaVitrine | undefined
      if (canvas.current) item = colocarNaVitrine(canvas.current, produto.modelo, -0.5)

      const mm = gsap.matchMedia()
      mm.add({ movimento: '(prefers-reduced-motion: no-preference)', estreita: '(max-width: 860px)' }, (contexto) => {
        const { movimento, estreita } = contexto.conditions as { movimento: boolean; estreita: boolean }
        if (!movimento) return
        // A foto abre como uma janela conforme chega à tela...
        gsap.fromTo(
          '.obra-moldura',
          { clipPath: 'inset(14% 10% 14% 10% round 24px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 24px)',
            ease: 'none',
            scrollTrigger: { trigger: raiz.current, start: 'top 92%', end: 'top 35%', scrub: 0.6 },
          },
        )
        // ...e desliza por trás da moldura, mais devagar que a página
        gsap.fromTo(
          '.obra-foto',
          { yPercent: -9 },
          {
            yPercent: 9,
            ease: 'none',
            scrollTrigger: { trigger: raiz.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        )
        // O produto em 3D passa na frente da foto, mais rápido, girando com a rolagem.
        // No celular o texto vem logo abaixo, então o cartão anda menos para não cobrir o título.
        gsap.fromTo(
          '.obra-produto',
          { yPercent: estreita ? 8 : 38 },
          {
            yPercent: estreita ? -22 : -30,
            ease: 'none',
            scrollTrigger: {
              trigger: raiz.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.4,
              onUpdate: (self) => item?.girarPara(-1.3 + self.progress * 2.4),
            },
          },
        )
      })
      return () => item?.remover()
    },
    { scope: raiz },
  )

  if (!produto) return null
  return (
    <article className={invertida ? 'obra-cena obra-cena-invertida' : 'obra-cena'} ref={raiz} data-categoria={cena.categoria}>
      <div className="obra-imagem">
        <figure className="obra-moldura">
          <img
            className="obra-foto"
            src={endereco(cena.foto, 1000)}
            srcSet={`${endereco(cena.foto, 640)} 640w, ${endereco(cena.foto, 1000)} 1000w, ${endereco(cena.foto, 1600)} 1600w`}
            sizes="(max-width: 860px) 100vw, 55vw"
            alt={cena.descricao}
            loading="lazy"
            decoding="async"
            width={1000}
            height={750}
          />
          <figcaption>
            Foto:{' '}
            <a href={cena.pagina} target="_blank" rel="noreferrer">
              {cena.autor}
            </a>{' '}
            / Unsplash
          </figcaption>
        </figure>
        <Link className="obra-produto" to={`/produto/${produto.id}`} aria-label={`Ver ${produto.nome}`}>
          <canvas ref={canvas} aria-hidden="true" />
          <span className="obra-etiqueta">
            <strong>{produto.nome}</strong>
            {formatarPreco(produto.preco)}
          </span>
        </Link>
      </div>
      <div className="obra-texto" data-revelar>
        <h3>{cena.titulo}</h3>
        <p>{cena.texto}</p>
        <Link className="botao botao-azul" to={`/produto/${produto.id}`}>
          Ver {produto.nome}
        </Link>
      </div>
    </article>
  )
}

/** Fotos de obra de verdade, com o produto da loja em 3D por cima de cada uma. */
export function NaObra() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="obra" ref={raiz} aria-labelledby="obra-titulo">
      <div className="obra-cabeca" data-revelar>
        <h2 className="secao-titulo" id="obra-titulo">
          Da prateleira para a obra
        </h2>
        <p className="secao-apoio">
          O caminho da energia numa casa de verdade, em três paradas. Em cada uma, a peça que a gente vende.
        </p>
      </div>
      {CENAS.map((cena, indice) => (
        <CenaDaObra key={cena.foto} cena={cena} invertida={indice % 2 === 1} />
      ))}
    </section>
  )
}
