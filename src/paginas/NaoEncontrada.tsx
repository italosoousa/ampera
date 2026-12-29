import { Link } from 'react-router-dom'
import './NaoEncontrada.css'

export function NaoEncontrada({ oQue = 'Esta página' }: { oQue?: string }) {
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
