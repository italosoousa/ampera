import { Logo } from './Logo.tsx'
import './Rodape.css'

export function Rodape() {
  return (
    <footer className="rodape">
      <Logo />
      <p>
        A Ampera é uma loja fictícia, criada para demonstrar um site com modelos 3D interativos. Os produtos, os
        preços e os pedidos não são reais.
      </p>
    </footer>
  )
}
