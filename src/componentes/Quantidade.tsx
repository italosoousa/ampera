import './Quantidade.css'

export const QUANTIDADE_MAXIMA = 99

interface Props {
  valor: number
  aoMudar: (valor: number) => void
  /** O que está sendo contado, para o leitor de tela. Ex.: "Cabo flexível 2,5 mm²". */
  rotulo: string
  compacto?: boolean
}

export function Quantidade({ valor, aoMudar, rotulo, compacto }: Props) {
  return (
    <div className={compacto ? 'quantidade quantidade-compacta' : 'quantidade'} role="group" aria-label={`Quantidade de ${rotulo}`}>
      <button type="button" aria-label="Diminuir" disabled={valor <= 1} onClick={() => aoMudar(valor - 1)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 8h10" />
        </svg>
      </button>
      <output aria-live="polite">{valor}</output>
      <button
        type="button"
        aria-label="Aumentar"
        disabled={valor >= QUANTIDADE_MAXIMA}
        onClick={() => aoMudar(valor + 1)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 8h10M8 3v10" />
        </svg>
      </button>
    </div>
  )
}
