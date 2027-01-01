import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCarrinho } from '../carrinho/contexto.ts'
import { Quantidade } from '../componentes/Quantidade.tsx'
import { CartaoProduto } from '../produtos/CartaoProduto.tsx'
import {
  CATEGORIAS,
  PRODUTOS,
  buscarProduto,
  formatarPreco,
  parcelamento,
  type Produto,
} from '../produtos/produtos.ts'
import { VisualizadorProduto, type Vista } from '../produtos/VisualizadorProduto.tsx'
import { usePagina } from '../pagina.ts'
import { useRolagem } from '../rolagem.ts'
import { NaoEncontrada } from './NaoEncontrada.tsx'
import './PaginaProduto.css'

gsap.registerPlugin(useGSAP)

export function PaginaProduto() {
  const { id } = useParams()
  const produto = buscarProduto(id)
  // Produto novo começa do topo; voltando pelo navegador, a página reabre onde estava
  useRolagem()
  if (!produto) return <NaoEncontrada oQue="Este produto" />
  // A chave refaz a página inteira ao trocar de produto, inclusive o modelo 3D e a quantidade
  return <Detalhes key={produto.id} produto={produto} />
}

function Detalhes({ produto }: { produto: Produto }) {
  const raiz = useRef<HTMLDivElement>(null)
  const carrinho = useCarrinho()
  const [quantidade, setQuantidade] = useState(1)
  const [vista, setVista] = useState<Vista>('produto')
  const [adicionado, setAdicionado] = useState(false)

  const ehCabo = produto.modelo.tipo === 'cabo'
  const categoria = CATEGORIAS.find((c) => c.id === produto.categoria)
  const parecidos = PRODUTOS.filter((p) => p.id !== produto.id)
    .sort((a, b) => Number(b.categoria === produto.categoria) - Number(a.categoria === produto.categoria))
    .slice(0, 4)

  usePagina(`${produto.nome} — Ampera`, `${produto.descricao} ${formatarPreco(produto.preco)} por ${produto.unidade}.`)

  // O aviso "Adicionado" volta ao normal sozinho
  useEffect(() => {
    if (!adicionado) return
    const espera = window.setTimeout(() => setAdicionado(false), 1800)
    return () => window.clearTimeout(espera)
  }, [adicionado])

  // Entrada: o modelo é o protagonista e o texto chega junto, em passos curtos
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .from('.detalhes-palco', { autoAlpha: 0, scale: 0.97, duration: 0.7 }, 0)
          .from('.detalhes-nome', { autoAlpha: 0, y: 16, duration: 0.6 }, 0.05)
          .from('.detalhes-apoio', { autoAlpha: 0, y: 10, duration: 0.55 }, 0.12)
          .from('.detalhes-compra', { autoAlpha: 0, y: 8, duration: 0.5 }, 0.18)
          .from('.detalhes-ficha', { autoAlpha: 0, duration: 0.5 }, 0.26)
      })
      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.from('.detalhes-palco, .detalhes-info', { autoAlpha: 0, duration: 0.25 })
      })
    },
    { scope: raiz },
  )

  const adicionar = () => {
    carrinho.adicionar(produto.id, quantidade)
    setAdicionado(true)
  }

  return (
    <div ref={raiz}>
      <article className="detalhes">
        <div className="detalhes-palco">
          <div className="detalhes-cena" data-categoria={produto.categoria}>
            <VisualizadorProduto
              modelo={produto.modelo}
              vista={vista}
              descricao={`Modelo 3D de ${produto.nome}. Arraste para girar.`}
            />
          </div>

          <div className="detalhes-barra">
            {ehCabo && (
              <div className="alternador" role="group" aria-label="O que mostrar">
                <button type="button" aria-pressed={vista === 'produto'} onClick={() => setVista('produto')}>
                  Rolo
                </button>
                <button type="button" aria-pressed={vista === 'corte'} onClick={() => setVista('corte')}>
                  Cabo de perto
                </button>
              </div>
            )}
            <p className="detalhes-dica">
              {vista === 'corte'
                ? 'Ponta desencapada: os fios de cobre dentro da isolação de PVC.'
                : 'Arraste para girar o produto.'}
            </p>
          </div>
        </div>

        <div className="detalhes-info">
          <nav className="detalhes-caminho" aria-label="Você está em">
            <Link to="/#produtos">Produtos</Link>
            <span aria-hidden="true">/</span>
            <span>{categoria?.nome}</span>
          </nav>

          <h1 className="detalhes-nome">{produto.nome}</h1>
          <p className="detalhes-apoio">{produto.descricao}</p>

          <div className="detalhes-compra">
            <p className="detalhes-preco">
              {formatarPreco(produto.preco)}
              <span className="detalhes-unidade">por {produto.unidade}</span>
            </p>
            <p className="detalhes-condicoes">
              {parcelamento(produto.preco) ?? 'À vista no cartão'}, ou 5% de desconto no Pix. Entrega em até 2 dias
              úteis.
            </p>

            <div className="detalhes-acoes">
              <Quantidade valor={quantidade} aoMudar={setQuantidade} rotulo={produto.nome} />
              <button type="button" className="botao botao-principal" onClick={adicionar}>
                {adicionado ? 'Adicionado ao carrinho' : 'Adicionar ao carrinho'}
              </button>
            </div>

            <p className="detalhes-total" aria-live="polite">
              {quantidade > 1 && (
                <>
                  {quantidade} × {formatarPreco(produto.preco)} = <strong>{formatarPreco(produto.preco * quantidade)}</strong>
                </>
              )}
            </p>
          </div>

          <section className="detalhes-ficha" aria-labelledby="ficha-titulo">
            <h2 id="ficha-titulo">Ficha técnica</h2>
            <dl>
              {produto.ficha.map(([nome, valor]) => (
                <div key={nome}>
                  <dt>{nome}</dt>
                  <dd>{valor}</dd>
                </div>
              ))}
              <div>
                <dt>Código</dt>
                <dd>{produto.codigo}</dd>
              </div>
            </dl>
          </section>
        </div>
      </article>

      <section className="parecidos" aria-labelledby="parecidos-titulo">
        <h2 id="parecidos-titulo">Também vai na obra</h2>
        <ul className="catalogo-grade">
          {parecidos.map((outro) => (
            <CartaoProduto key={outro.id} produto={outro} />
          ))}
        </ul>
      </section>
    </div>
  )
}
