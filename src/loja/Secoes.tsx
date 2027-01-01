import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCarrinho } from '../carrinho/contexto.ts'
import {
  CATEGORIAS,
  KITS,
  PRODUTOS,
  buscarProduto,
  formatarPreco,
  parcelamento,
  precoDoKit,
  type CategoriaId,
  type Kit,
  type Modelo,
} from '../produtos/produtos.ts'
import { colocarNaVitrine } from '../produtos/vitrine.ts'
import { useRevelar } from './useRevelar.ts'
import './Secoes.css'

gsap.registerPlugin(useGSAP, ScrollTrigger)

function Icone({ nome }: { nome: 'frete' | 'cartao' | 'loja' | 'troca' }) {
  const desenhos = {
    frete: 'M2 6h11v9H2zM13 9h4l3 3v3h-7zM6.5 17.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM16.5 17.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
    cartao: 'M2.5 5.5h17v11h-17zM2.5 9h17M6 13.5h4',
    loja: 'M3 9l1.5-5h13L19 9M3 9v9h16V9M3 9h16M9 18v-5h4v5',
    troca: 'M4 8h11l-3-3M18 14H7l3 3',
  }
  return (
    <svg className="icone" viewBox="0 0 22 22" aria-hidden="true">
      <path d={desenhos[nome]} />
    </svg>
  )
}

const VANTAGENS = [
  { icone: 'frete', titulo: 'Entrega em 2 dias úteis', texto: 'O pedido é separado assim que o pagamento é confirmado.' },
  { icone: 'cartao', titulo: '10x sem juros', texto: 'No cartão, ou 5% de desconto pagando no Pix.' },
  { icone: 'loja', titulo: 'Balcão na Vila Faraday', texto: 'De segunda a sábado, para tirar dúvida com quem entende.' },
  { icone: 'troca', titulo: 'Troca em 30 dias', texto: 'Sobrou material fechado? A gente recebe de volta.' },
] as const

export function Vantagens() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="vantagens" ref={raiz} aria-label="Vantagens de comprar na Ampera">
      <ul>
        {VANTAGENS.map((vantagem) => (
          <li key={vantagem.titulo} data-revelar>
            <Icone nome={vantagem.icone} />
            <div>
              <h3>{vantagem.titulo}</h3>
              <p>{vantagem.texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ModeloNaVitrine({ modelo, angulo = -0.5 }: { modelo: Modelo; angulo?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // O modelo gira enquanto atravessa a tela, acompanhando a rolagem
  useGSAP(
    () => {
      if (!canvas.current) return
      const item = colocarNaVitrine(canvas.current, modelo, angulo)
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        ScrollTrigger.create({
          trigger: canvas.current,
          start: 'top bottom',
          end: 'bottom top',
          onUpdate: (self) => item.girarPara(angulo - 0.7 + self.progress * 1.4),
        })
      })
      return () => item.remover()
    },
    { dependencies: [modelo, angulo], revertOnUpdate: true },
  )
  return <canvas ref={canvas} aria-hidden="true" />
}

const VITRINE_DA_CATEGORIA: Record<CategoriaId, { produto: string; chamada: string }> = {
  cabos: { produto: 'cabo-flexivel-2-5-mm', chamada: 'Do 1,5 ao 6 mm², em rolos de 100 m' },
  tomadas: { produto: 'tomada-dupla-2p-t-20-a', chamada: 'Padrão brasileiro, de 10 e 20 A' },
  protecao: { produto: 'disjuntor-bipolar-40-a', chamada: 'Disjuntores, DR e quadros' },
  iluminacao: { produto: 'lampada-led-9-w', chamada: 'LED que dura 25 mil horas' },
}

/** Avisa o catálogo para filtrar por uma categoria e leva a pessoa até ele. */
function abrirCategoria(categoria: CategoriaId) {
  window.dispatchEvent(new CustomEvent('ampera:categoria', { detail: categoria }))
  document.getElementById('produtos')?.scrollIntoView()
}

export function Categorias() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="categorias" ref={raiz} aria-labelledby="categorias-titulo">
      <div data-revelar>
        <h2 className="secao-titulo" id="categorias-titulo">
          Compre por categoria
        </h2>
        <p className="secao-apoio">Quatro corredores, como numa loja de bairro. Escolha por onde começar.</p>
      </div>
      <ul className="categorias-grade">
        {CATEGORIAS.map((categoria) => {
          const vitrine = VITRINE_DA_CATEGORIA[categoria.id]
          const modelo = buscarProduto(vitrine.produto)?.modelo
          const quantos = PRODUTOS.filter((p) => p.categoria === categoria.id).length
          return (
            <li key={categoria.id} data-revelar="cresce">
              <button
                type="button"
                className="categoria"
                data-categoria={categoria.id}
                onClick={() => abrirCategoria(categoria.id)}
              >
                <span className="categoria-modelo">{modelo && <ModeloNaVitrine modelo={modelo} />}</span>
                <span className="categoria-nome">{categoria.nome}</span>
                <span className="categoria-chamada">{vitrine.chamada}</span>
                <span className="categoria-quantos">{quantos === 1 ? '1 produto' : `${quantos} produtos`}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const PALAVRAS = ['cabos', 'tomadas', 'interruptores', 'disjuntores', 'quadros', 'eletrodutos', 'lâmpadas']

/** Uma faixa de palavras que anda para o lado conforme a página rola. */
export function Faixa() {
  const raiz = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.faixa-trilho',
          { xPercent: 0 },
          {
            xPercent: -35,
            ease: 'none',
            scrollTrigger: { trigger: raiz.current, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
          },
        )
      })
    },
    { scope: raiz },
  )
  return (
    <div className="faixa" ref={raiz} aria-hidden="true">
      <div className="faixa-trilho">
        {[0, 1, 2].map((volta) =>
          PALAVRAS.map((palavra, i) => (
            <span key={`${volta}-${palavra}`} data-cor={i % 4}>
              {palavra}
            </span>
          )),
        )}
      </div>
    </div>
  )
}

function CartaoKit({ kit }: { kit: Kit }) {
  const carrinho = useCarrinho()
  const [adicionado, setAdicionado] = useState(false)
  const preco = precoDoKit(kit)
  const destaque = buscarProduto(kit.destaque)?.modelo

  useEffect(() => {
    if (!adicionado) return
    const espera = window.setTimeout(() => setAdicionado(false), 1800)
    return () => window.clearTimeout(espera)
  }, [adicionado])

  const adicionar = () => {
    for (const item of kit.itens) carrinho.adicionar(item.id, item.quantidade)
    setAdicionado(true)
  }

  return (
    <li className="kit" data-categoria={kit.categoria} data-revelar>
      <div className="kit-modelo">{destaque && <ModeloNaVitrine modelo={destaque} angulo={-0.3} />}</div>
      <h3 className="kit-nome">{kit.nome}</h3>
      <p className="kit-resumo">{kit.resumo}</p>
      <ul className="kit-itens">
        {kit.itens.map((item) => (
          <li key={item.id}>
            <span className="kit-quantidade">{item.quantidade}×</span>
            {buscarProduto(item.id)?.nome}
          </li>
        ))}
      </ul>
      <p className="kit-preco">
        {formatarPreco(preco)}
        <span>{parcelamento(preco)}</span>
      </p>
      <button type="button" className="botao botao-principal" onClick={adicionar}>
        {adicionado ? 'Kit no carrinho' : 'Adicionar kit ao carrinho'}
      </button>
    </li>
  )
}

export function Kits() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="kits" id="kits" ref={raiz} aria-labelledby="kits-titulo">
      <div data-revelar>
        <h2 className="secao-titulo" id="kits-titulo">
          Kits prontos por circuito
        </h2>
        <p className="secao-apoio">
          Não sabe quanto de cada coisa levar? Cada kit traz o material de um circuito da casa lá de cima, na
          quantidade certa.
        </p>
      </div>
      <ul className="kits-grade">
        {KITS.map((kit) => (
          <CartaoKit key={kit.id} kit={kit} />
        ))}
      </ul>
    </section>
  )
}

/** A loja abriu em 2008: os anos de casa acompanham o calendário. */
const ANOS_DE_LOJA = new Date().getFullYear() - 2008

const NUMEROS = [
  { valor: ANOS_DE_LOJA, casas: 0, depois: ' anos', rotulo: 'vendendo material elétrico em São Paulo' },
  { valor: 4200, casas: 0, depois: '', rotulo: 'itens em estoque, prontos para sair' },
  { valor: 27, casas: 0, depois: ' mil', rotulo: 'pedidos entregues só no último ano' },
  { valor: 4.8, casas: 1, depois: ' de 5', rotulo: 'é a nota média em 3.100 avaliações' },
]

const escrever = (valor: number, casas: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

export function Numeros() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)

  // Os números contam do zero até o valor quando entram na tela
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('.numero-valor b').forEach((alvo, i) => {
          const { valor, casas } = NUMEROS[i]
          const conta = { v: 0 }
          gsap.to(conta, {
            v: valor,
            duration: 1.6,
            ease: 'power2.out',
            scrollTrigger: { trigger: alvo, start: 'top 88%', once: true },
            onUpdate: () => {
              alvo.textContent = escrever(conta.v, casas)
            },
          })
        })
      })
    },
    { scope: raiz },
  )

  return (
    <section className="numeros" ref={raiz} aria-labelledby="numeros-titulo">
      <div className="numeros-texto" data-revelar>
        <h2 className="secao-titulo" id="numeros-titulo">
          Uma loja de bairro que aprendeu a entregar longe
        </h2>
        <p className="secao-apoio">
          A Ampera abriu em 2008 como um balcão de 40 m² na Vila Faraday. Hoje atende eletricistas, construtoras e
          quem está reformando a própria casa, sem perder o costume de explicar para que serve cada peça.
        </p>
      </div>
      <dl className="numeros-grade">
        {NUMEROS.map((numero) => (
          <div key={numero.rotulo} data-revelar>
            <dt className="numero-valor">
              <b>{escrever(numero.valor, numero.casas)}</b>
              {numero.depois && <span className="numero-sufixo">{numero.depois}</span>}
            </dt>
            <dd>{numero.rotulo}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const PASSOS = [
  { titulo: 'Escolha o material', texto: 'Pelo catálogo, por um kit pronto ou clicando nos pontos da casa em 3D.' },
  { titulo: 'Feche o pedido', texto: 'Confira o carrinho, informe o endereço e pague com cartão, Pix ou boleto.' },
  { titulo: 'Receba na obra', texto: 'Entrega em até 2 dias úteis, com nota fiscal em todo pedido.' },
]

export function ComoComprar() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)

  // O fio que liga os passos vai sendo puxado conforme a página rola
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(
        { movimento: '(prefers-reduced-motion: no-preference)', largo: '(min-width: 800px)' },
        (contexto) => {
          const { movimento, largo } = contexto.conditions as { movimento: boolean; largo: boolean }
          if (!movimento) return
          gsap.fromTo(
            '.passos-fio',
            largo ? { scaleX: 0 } : { scaleY: 0 },
            {
              scaleX: 1,
              scaleY: 1,
              ease: 'none',
              scrollTrigger: { trigger: '.passos', start: 'top 80%', end: 'bottom 55%', scrub: 0.5 },
            },
          )
        },
      )
    },
    { scope: raiz },
  )

  return (
    <section className="como" id="como" ref={raiz} aria-labelledby="como-titulo">
      <div data-revelar>
        <h2 className="secao-titulo" id="como-titulo">
          Comprar leva três passos
        </h2>
      </div>
      <div className="passos-area">
        <span className="passos-fio" aria-hidden="true" />
        <ol className="passos">
          {PASSOS.map((passo, i) => (
            <li key={passo.titulo} data-revelar>
              <span className="passo-numero">{i + 1}</span>
              <h3>{passo.titulo}</h3>
              <p>{passo.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

const DEPOIMENTOS = [
  {
    texto:
      'Mando a lista pelo site de manhã e passo no balcão antes do almoço. Nunca veio bitola errada, e quando falta algo eles avisam antes.',
    nome: 'Jurandir Paixão',
    papel: 'Eletricista, cliente desde 2015',
    cor: 'var(--coral)',
  },
  {
    texto:
      'A casa em 3D resolveu uma conversa que eu não conseguia ter com o cliente. Mostrei os circuitos na tela e ele entendeu por que o chuveiro precisa de um cabo só dele.',
    nome: 'Helena Vasques',
    papel: 'Arquiteta',
    cor: 'var(--neutro)',
  },
  {
    texto:
      'Reformei a cozinha sem entender nada de elétrica. Comprei o kit de tomadas, entreguei para o eletricista e não sobrou nem faltou material.',
    nome: 'Caio Meirelles',
    papel: 'Comprou para a reforma de casa',
    cor: 'var(--terra)',
  },
]

export function Depoimentos() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="depoimentos" ref={raiz} aria-labelledby="depoimentos-titulo">
      <div data-revelar>
        <h2 className="secao-titulo" id="depoimentos-titulo">
          Quem compra, volta
        </h2>
      </div>
      <ul className="depoimentos-grade">
        {DEPOIMENTOS.map((depoimento) => (
          <li key={depoimento.nome} data-revelar>
            <figure style={{ '--cor': depoimento.cor } as React.CSSProperties}>
              <blockquote>{depoimento.texto}</blockquote>
              <figcaption>
                <span className="depoimento-inicial" aria-hidden="true">
                  {depoimento.nome[0]}
                </span>
                <span>
                  <strong>{depoimento.nome}</strong>
                  {depoimento.papel}
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  )
}

const DUVIDAS = [
  {
    pergunta: 'Qual cabo eu uso para tomada, chuveiro e iluminação?',
    resposta:
      'Na casa de exemplo: 1,5 mm² para iluminação, 2,5 mm² para tomadas de uso geral e 6 mm² para o chuveiro. A bitola certa depende da corrente e da distância, então confirme sempre com o seu eletricista.',
  },
  {
    pergunta: 'Vocês entregam fora de São Paulo?',
    resposta:
      'Sim. Entregamos em todo o Brasil pelos Correios e por transportadora. O endereço é informado na página de pagamento, e o prazo aparece ali, antes de fechar o pedido.',
  },
  {
    pergunta: 'Posso devolver o que sobrar da obra?',
    resposta:
      'Pode, em até 30 dias, desde que o produto esteja na embalagem fechada. Rolos de cabo já cortados não entram na troca.',
  },
  {
    pergunta: 'O que é o DR e por que ele é obrigatório?',
    resposta:
      'É o interruptor diferencial residual: ele desliga a energia em milésimos de segundo quando percebe fuga de corrente, que é o que acontece num choque. A norma brasileira exige DR em banheiros, cozinhas e áreas externas.',
  },
  {
    pergunta: 'Tem nota fiscal e garantia?',
    resposta:
      'Todo pedido sai com nota fiscal. A garantia é a do fabricante, de 1 a 5 anos conforme o produto, e a troca por defeito é feita direto com a gente.',
  },
]

export function Duvidas() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="duvidas" id="duvidas" ref={raiz} aria-labelledby="duvidas-titulo">
      <div className="duvidas-topo" data-revelar>
        <h2 className="secao-titulo" id="duvidas-titulo">
          Dúvidas de quem está comprando
        </h2>
        <p className="secao-apoio">
          Não achou a sua? Ligue para (11) 5550-0142, de segunda a sexta, das 7h às 18h, ou no sábado, das 8h às 13h.
        </p>
      </div>
      <div className="duvidas-lista">
        {DUVIDAS.map((duvida) => (
          <details key={duvida.pergunta} data-revelar>
            <summary>{duvida.pergunta}</summary>
            <p>{duvida.resposta}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function Chamada() {
  const raiz = useRef<HTMLElement>(null)
  useRevelar(raiz)
  return (
    <section className="chamada" ref={raiz} aria-labelledby="chamada-titulo">
      <div data-revelar>
        <h2 className="secao-titulo" id="chamada-titulo">
          Está com a lista do eletricista na mão?
        </h2>
        <p className="secao-apoio">Monte o carrinho agora e retire hoje mesmo, ou receba em casa.</p>
      </div>
      <Link className="botao botao-claro" to="/#produtos" data-revelar>
        Ver todos os produtos
      </Link>
    </section>
  )
}
