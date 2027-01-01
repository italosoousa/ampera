import { Link } from 'react-router-dom'
import { usePagina } from '../pagina.ts'
import { useRolagem } from '../rolagem.ts'
import './NaoEncontrada.css'

export function NaoEncontrada({ oQue = 'Esta página' }: { oQue?: string }) {
  usePagina(`${oQue} não existe — Ampera`, 'O endereço pedido não existe na loja de demonstração Ampera.')
  return (
    <section className="nao-encontrada">
      <h1>{oQue} não existe</h1>
      <p>O endereço pode ter sido digitado errado, ou o item saiu do catálogo.</p>
      <Link className="botao" to="/#produtos">
        Ver os produtos
      </Link>
    </section>
  )
}

/** A página de qualquer endereço que o site não conhece. */
export function PaginaNaoEncontrada() {
  useRolagem()
  return <NaoEncontrada />
}
