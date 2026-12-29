import { createContext, useContext } from 'react'

export interface Linha {
  id: string
  quantidade: number
}

export interface Carrinho {
  linhas: Linha[]
  /** Soma das quantidades, para o número ao lado do botão do carrinho. */
  totalDeItens: number
  /** Soma dos preços, em centavos. */
  subtotal: number
  aberto: boolean
  abrir: () => void
  fechar: () => void
  adicionar: (id: string, quantidade: number) => void
  definirQuantidade: (id: string, quantidade: number) => void
  remover: (id: string) => void
  esvaziar: () => void
}

export const ContextoCarrinho = createContext<Carrinho | null>(null)

export function useCarrinho(): Carrinho {
  const carrinho = useContext(ContextoCarrinho)
  if (!carrinho) throw new Error('useCarrinho precisa estar dentro de <ProvedorCarrinho>')
  return carrinho
}
