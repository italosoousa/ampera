import type { CSSProperties } from 'react'
import { CIRCUITOS, type CircuitoId } from '../casa/circuitos.ts'
import './PainelDisjuntores.css'

interface Props {
  ligados: readonly CircuitoId[]
  foco: CircuitoId | null
  aoAlternar: (id: CircuitoId) => void
  aoAlternarGeral: () => void
}

export function PainelDisjuntores({ ligados, foco, aoAlternar, aoAlternarGeral }: Props) {
  const todosLigados = ligados.length === CIRCUITOS.length

  return (
    <div className="quadro" role="group" aria-label="Quadro de distribuição">
      <button
        type="button"
        role="switch"
        aria-checked={todosLigados}
        className="disjuntor disjuntor-geral"
        onClick={aoAlternarGeral}
      >
        <span className="disjuntor-trilho" aria-hidden="true">
          <span className="disjuntor-alavanca" />
        </span>
        <span className="disjuntor-rotulo">Geral</span>
        <span className="disjuntor-corrente">63 A</span>
      </button>

      {CIRCUITOS.map((circuito) => (
        <button
          key={circuito.id}
          type="button"
          role="switch"
          aria-checked={ligados.includes(circuito.id)}
          aria-label={`${circuito.nome}, disjuntor de ${circuito.disjuntor}`}
          className="disjuntor"
          data-foco={foco === circuito.id || undefined}
          style={{ '--cor': circuito.cor } as CSSProperties}
          onClick={() => aoAlternar(circuito.id)}
        >
          <span className="disjuntor-trilho" aria-hidden="true">
            <span className="disjuntor-alavanca" />
          </span>
          <span className="disjuntor-rotulo">{circuito.rotulo}</span>
          <span className="disjuntor-corrente">{circuito.disjuntor}</span>
        </button>
      ))}
    </div>
  )
}
