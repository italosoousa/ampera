import { useEffect } from 'react'

const DESCRICAO_PADRAO =
  'Ampera: materiais elétricos para a casa inteira. Veja numa casa 3D por onde passa cada circuito, do quadro à tomada.'

/** Título da aba e descrição da página, trocados a cada tela. */
export function usePagina(titulo: string, descricao = DESCRICAO_PADRAO) {
  useEffect(() => {
    document.title = titulo
    document.querySelector('meta[name="description"]')?.setAttribute('content', descricao)
  }, [titulo, descricao])
}
