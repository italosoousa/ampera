import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/* Posição da rolagem em cada página do histórico.
   O site troca de página sem recarregar, então o navegador não sabe devolver a pessoa
   ao ponto em que ela estava quando volta do produto para o catálogo. Aqui isso é guardado. */

const CHAVE = 'ampera:rolagem'
const posicoes = new Map<string, number>()

try {
  const salvas: unknown = JSON.parse(sessionStorage.getItem(CHAVE) ?? '{}')
  if (salvas && typeof salvas === 'object') {
    for (const [chave, y] of Object.entries(salvas)) if (typeof y === 'number') posicoes.set(chave, y)
  }
} catch {
  // Sem armazenamento: a posição vale só enquanto a página não é recarregada
}

if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual'
  window.addEventListener('pagehide', () => {
    try {
      sessionStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries([...posicoes].slice(-40))))
    } catch {
      // Idem
    }
  })
}

/** A página foi recarregada (ou reaberta pelo histórico do navegador), e não aberta por um endereço novo. */
function recarregada(): boolean {
  const entrada = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  return entrada?.type === 'reload' || entrada?.type === 'back_forward'
}

let primeiraPagina = true

/** Põe a rolagem no lugar certo ao entrar numa página: onde a pessoa estava, se ela está voltando;
    na seção do endereço (#produtos), se houver; senão, no topo. Use uma vez em cada página. */
export function useRolagem() {
  const { key, hash, state } = useLocation()
  const tipo = useNavigationType()
  const posicionada = useRef<string | null>(null)

  useEffect(() => {
    // Cada entrada do histórico é posicionada uma vez só
    if (posicionada.current !== key) {
      const naMesmaPagina = posicionada.current !== null
      posicionada.current = key
      const chegando = primeiraPagina
      primeiraPagina = false
      const guardada = posicoes.get(key)
      const voltando = tipo === 'POP' && (!chegando || recarregada())

      if (voltando && guardada !== undefined) {
        window.scrollTo({ top: guardada, behavior: 'instant' })
      } else if (hash) {
        // Deslizando quando a pessoa já estava na página; direto quando ela vem de outra, ou quando
        // o link também troca o filtro do catálogo (a página muda de altura e cortaria o deslize)
        const trocaFiltro = Boolean((state as { categoria?: string } | null)?.categoria)
        document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({
          behavior: naMesmaPagina && !trocaFiltro ? 'auto' : 'instant',
        })
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    }

    const guardar = () => posicoes.set(key, window.scrollY)
    window.addEventListener('scroll', guardar, { passive: true })
    return () => window.removeEventListener('scroll', guardar)
  }, [key, hash, state, tipo])
}
