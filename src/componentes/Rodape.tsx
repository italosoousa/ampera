import { Link } from 'react-router-dom'
import { CATEGORIAS } from '../produtos/produtos.ts'
import { Logo } from './Logo.tsx'
import './Rodape.css'

const ANO = new Date().getFullYear()

export function Rodape() {
  return (
    <footer className="rodape">
      <div className="rodape-colunas">
        <div className="rodape-marca">
          <Logo />
          <p>Material elétrico para a casa inteira, do quadro à tomada, desde 2008.</p>
        </div>

        <div>
          <h2>Loja</h2>
          <ul>
            <li>Rua dos Condutores, 220</li>
            <li>Vila Faraday, São Paulo, SP</li>
            <li>Segunda a sexta, das 7h às 18h</li>
            <li>Sábado, das 8h às 13h</li>
          </ul>
        </div>

        <div>
          <h2>Atendimento</h2>
          <ul>
            <li>(11) 5550-0142</li>
            <li>WhatsApp (11) 95550-0142</li>
            <li>contato@ampera.exemplo</li>
          </ul>
        </div>

        <div>
          <h2>Produtos</h2>
          <ul>
            {CATEGORIAS.map((categoria) => (
              <li key={categoria.id}>
                <Link to="/#produtos" state={{ categoria: categoria.id }}>
                  {categoria.nome}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/#kits">Kits prontos</Link>
            </li>
          </ul>
        </div>

        <div>
          <h2>Pagamento</h2>
          <ul className="rodape-pagamento">
            <li>Pix</li>
            <li>Cartão</li>
            <li>Boleto</li>
          </ul>
        </div>
      </div>

      <p className="rodape-aviso">
        A Ampera é uma loja fictícia, criada para demonstrar um site com modelos 3D interativos. Os produtos, os
        preços, o endereço, os telefones, os depoimentos e os pedidos não são reais.
      </p>
      <p className="rodape-direitos">© {ANO} Ampera. Site de demonstração.</p>
    </footer>
  )
}
