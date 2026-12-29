import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { QUANTIDADE_MAXIMA } from '../componentes/Quantidade.tsx'
import { buscarProduto } from '../produtos/produtos.ts'
import { ContextoCarrinho, type Carrinho, type Linha } from './contexto.ts'

const CHAVE = 'ampera:carrinho'

const limitar = (quantidade: number) => Math.min(Math.max(Math.round(quantidade), 1), QUANTIDADE_MAXIMA)

/** Lê o carrinho salvo no navegador, descartando o que não for um produto do catálogo. */
function lerSalvo(): Linha[] {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]')
    if (!Array.isArray(salvo)) return []
    return salvo
      .filter(
        (linha): linha is Linha =>
          typeof linha?.id === 'string' && Number.isFinite(linha?.quantidade) && Boolean(buscarProduto(linha.id)),
      )
      .map((linha) => ({ id: linha.id, quantidade: limitar(linha.quantidade) }))
  } catch {
    return []
  }
}

export function ProvedorCarrinho({ children }: { children: ReactNode }) {
  const [linhas, setLinhas] = useState<Linha[]>(lerSalvo)
  const [aberto, setAberto] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(linhas))
    } catch {
      // Navegação privada ou armazenamento cheio: o carrinho vale só para esta visita
    }
  }, [linhas])

  const carrinho = useMemo<Carrinho>(
    () => ({
      linhas,
      totalDeItens: linhas.reduce((soma, linha) => soma + linha.quantidade, 0),
      subtotal: linhas.reduce((soma, linha) => soma + (buscarProduto(linha.id)?.preco ?? 0) * linha.quantidade, 0),
      aberto,
      abrir: () => setAberto(true),
      fechar: () => setAberto(false),
      adicionar: (id, quantidade) =>
        setLinhas((atuais) =>
          atuais.some((linha) => linha.id === id)
            ? atuais.map((linha) =>
                linha.id === id ? { id, quantidade: limitar(linha.quantidade + quantidade) } : linha,
              )
            : [...atuais, { id, quantidade: limitar(quantidade) }],
        ),
      definirQuantidade: (id, quantidade) =>
        setLinhas((atuais) =>
          atuais.map((linha) => (linha.id === id ? { id, quantidade: limitar(quantidade) } : linha)),
        ),
      remover: (id) => setLinhas((atuais) => atuais.filter((linha) => linha.id !== id)),
      esvaziar: () => setLinhas([]),
    }),
    [linhas, aberto],
  )

  return <ContextoCarrinho value={carrinho}>{children}</ContextoCarrinho>
}
