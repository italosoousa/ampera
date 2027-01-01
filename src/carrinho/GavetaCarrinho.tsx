import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Quantidade } from '../componentes/Quantidade.tsx'
import {
  FRETE_GRATIS_A_PARTIR_DE,
  buscarProduto,
  formatarPreco,
  frete,
  parcelamento,
  type Modelo,
} from '../produtos/produtos.ts'
import { colocarNaVitrine } from '../produtos/vitrine.ts'
import { useCarrinho } from './contexto.ts'
import './GavetaCarrinho.css'

interface Pedido {
  numero: string
  total: number
  itens: number
}

function Miniatura({ modelo }: { modelo: Modelo }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvas.current) return
    const item = colocarNaVitrine(canvas.current, modelo, -0.35)
    return () => item.remover()
  }, [modelo])

  return <canvas ref={canvas} className="linha-miniatura" aria-hidden="true" />
}

export function GavetaCarrinho() {
  const carrinho = useCarrinho()
  const dialogo = useRef<HTMLDialogElement>(null)
  const [pedido, setPedido] = useState<Pedido | null>(null)

  // O <dialog> nativo cuida do foco preso, da tecla Esc e de deixar o resto da página inerte
  useEffect(() => {
    const gaveta = dialogo.current
    if (!gaveta) return
    if (carrinho.aberto && !gaveta.open) gaveta.showModal()
    if (!carrinho.aberto && gaveta.open) gaveta.close()
  }, [carrinho.aberto])

  const aoFechar = () => {
    carrinho.fechar()
    // Espera a gaveta sair da tela antes de trocar o conteúdo de volta
    window.setTimeout(() => setPedido(null), 400)
  }

  const aoClicarFora = (evento: MouseEvent<HTMLDialogElement>) => {
    if (evento.target === evento.currentTarget) carrinho.fechar()
  }

  const entrega = frete(carrinho.subtotal)
  const total = carrinho.subtotal + entrega
  const parcelas = parcelamento(total)

  const finalizar = () => {
    setPedido({
      numero: `AMP-${Math.floor(100000 + Math.random() * 900000)}`,
      total,
      itens: carrinho.totalDeItens,
    })
    carrinho.esvaziar()
  }

  return (
    <dialog ref={dialogo} className="gaveta" aria-labelledby="gaveta-titulo" onClose={aoFechar} onClick={aoClicarFora}>
      <div className="gaveta-conteudo">
        <header className="gaveta-topo">
          <h2 id="gaveta-titulo">{pedido ? 'Pedido simulado' : 'Carrinho'}</h2>
          <button type="button" className="gaveta-fechar" aria-label="Fechar o carrinho" onClick={carrinho.fechar}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </button>
        </header>

        {pedido ? (
          <div className="gaveta-aviso">
            <p className="gaveta-destaque">
              {pedido.itens === 1 ? '1 item' : `${pedido.itens} itens`}, {formatarPreco(pedido.total)}
            </p>
            <p>
              Este seria o pedido <strong>{pedido.numero}</strong>.
            </p>
            <p>
              A Ampera é uma loja de demonstração: nenhum pagamento foi feito e nada será entregue. O carrinho foi
              esvaziado.
            </p>
            <button type="button" className="botao botao-principal" onClick={carrinho.fechar}>
              Voltar à loja
            </button>
          </div>
        ) : carrinho.linhas.length === 0 ? (
          <div className="gaveta-aviso">
            <p className="gaveta-destaque">Seu carrinho está vazio</p>
            <p>Escolha um produto do catálogo e ele aparece aqui.</p>
            <Link className="botao botao-principal" to="/#produtos" onClick={carrinho.fechar}>
              Ver os produtos
            </Link>
          </div>
        ) : (
          <>
            <ul className="gaveta-linhas">
              {carrinho.linhas.map((linha) => {
                const produto = buscarProduto(linha.id)
                if (!produto) return null
                return (
                  <li key={linha.id} className="linha">
                    <Miniatura modelo={produto.modelo} />
                    <div className="linha-texto">
                      <Link to={`/produto/${produto.id}`} onClick={carrinho.fechar}>
                        {produto.nome}
                      </Link>
                      <p>
                        {formatarPreco(produto.preco)} por {produto.unidade}
                      </p>
                    </div>
                    <p className="linha-total">{formatarPreco(produto.preco * linha.quantidade)}</p>
                    <div className="linha-acoes">
                      <Quantidade
                        compacto
                        valor={linha.quantidade}
                        rotulo={produto.nome}
                        aoMudar={(valor) => carrinho.definirQuantidade(linha.id, valor)}
                      />
                      <button type="button" className="linha-remover" onClick={() => carrinho.remover(linha.id)}>
                        Remover<span className="so-leitor"> {produto.nome}</span>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>

            <footer className="gaveta-rodape">
              <dl>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatarPreco(carrinho.subtotal)}</dd>
                </div>
                <div>
                  <dt>Entrega em até 2 dias úteis</dt>
                  <dd>{entrega === 0 ? 'Grátis' : formatarPreco(entrega)}</dd>
                </div>
                <div className="gaveta-total">
                  <dt>Total</dt>
                  <dd>{formatarPreco(total)}</dd>
                </div>
              </dl>
              <p className="gaveta-condicoes" aria-live="polite">
                {entrega > 0 &&
                  `Faltam ${formatarPreco(FRETE_GRATIS_A_PARTIR_DE - carrinho.subtotal)} para o frete grátis. `}
                {parcelas ? `O${parcelas.slice(1)} no cartão.` : 'Ou 5% de desconto no Pix.'}
              </p>
              <button type="button" className="botao botao-principal" onClick={finalizar}>
                Finalizar pedido
              </button>
              <p className="gaveta-nota">Simulação: nenhum pagamento é feito.</p>
            </footer>
          </>
        )}
      </div>
    </dialog>
  )
}
