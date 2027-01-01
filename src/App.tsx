import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { ProvedorCarrinho } from './carrinho/ProvedorCarrinho.tsx'
import { Cabecalho } from './componentes/Cabecalho.tsx'
import { Rodape } from './componentes/Rodape.tsx'
import { PaginaNaoEncontrada } from './paginas/NaoEncontrada.tsx'

// As telas com 3D carregam à parte: o cabeçalho aparece antes de o Three.js chegar
const PaginaInicial = lazy(() => import('./paginas/PaginaInicial.tsx').then((m) => ({ default: m.PaginaInicial })))
const PaginaProduto = lazy(() => import('./paginas/PaginaProduto.tsx').then((m) => ({ default: m.PaginaProduto })))
const PaginaPagamento = lazy(() =>
  import('./pagamento/PaginaPagamento.tsx').then((m) => ({ default: m.PaginaPagamento })),
)
const GavetaCarrinho = lazy(() =>
  import('./carrinho/GavetaCarrinho.tsx').then((m) => ({ default: m.GavetaCarrinho })),
)

export default function App() {
  return (
    <ProvedorCarrinho>
      <Cabecalho />
      <main>
        <Suspense fallback={<div className="carregando" aria-hidden="true" />}>
          <Routes>
            <Route path="/" element={<PaginaInicial />} />
            <Route path="/produto/:id" element={<PaginaProduto />} />
            <Route path="/pagamento" element={<PaginaPagamento />} />
            <Route path="*" element={<PaginaNaoEncontrada />} />
          </Routes>
        </Suspense>
      </main>
      <Rodape />
      <Suspense fallback={null}>
        <GavetaCarrinho />
      </Suspense>
    </ProvedorCarrinho>
  )
}
