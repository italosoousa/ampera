import { useEffect, useRef, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Quantidade } from '../componentes/Quantidade.tsx'
import { buscarProduto, formatarPreco, parcelamento, type Modelo } from '../produtos/produtos.ts'
import { colocarNaVitrine } from '../produtos/vitrine.ts'
import { useCarrinho } from './contexto.ts'
import './GavetaCarrinho.css'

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

  // O <dialog> nativo cuida do foco preso, da tecla Esc e de deixar o resto da página inerte
  useEffect(() => {
    const gaveta = dialogo.current
    if (!gaveta) return
    if (carrinho.aberto && !gaveta.open) gaveta.showModal()
    if (!carrinho.aberto && gaveta.open) gaveta.close()
  }, [carrinho.aberto])

  const aoClicarFora = (evento: MouseEvent<HTMLDialogElement>) => {
    if (evento.target === evento.currentTarget) carrinho.fechar()
  }

  const total = carrinho.subtotal
  const parcelas = parcelamento(total)

  return (
    <dialog ref={dialogo} className="gaveta" aria-labelledby="gaveta-titulo" onClose={carrinho.fechar} onClick={aoClicarFora}>
      <div className="gaveta-conteudo">
        <header className="gaveta-topo">
          <h2 id="gaveta-titulo">Carrinho</h2>
          <button type="button" className="gaveta-fechar" aria-label="Fechar o carrinho" onClick={carrinho.fechar}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </button>
        </header>

        {carrinho.linhas.length === 0 ? (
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
                <div className="gaveta-total">
                  <dt>Total</dt>
                  <dd>{formatarPreco(total)}</dd>
                </div>
              </dl>
              <p className="gaveta-condicoes" aria-live="polite">
                {parcelas ? `O${parcelas.slice(1)} no cartão.` : 'Ou 5% de desconto no Pix.'}
              </p>
              <Link className="botao botao-principal" to="/pagamento" onClick={carrinho.fechar}>
                Ir para o pagamento
              </Link>
              <p className="gaveta-nota">Cartão, Pix ou boleto. Simulação: nenhum pagamento é feito.</p>
            </footer>
          </>
        )}
      </div>
    </dialog>
  )
}
