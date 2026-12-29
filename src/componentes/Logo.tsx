import './Logo.css'

/* A marca é a face de uma tomada: os três furos são fase, terra e neutro.
   A placa é sempre branca, porque o logo só aparece sobre o azul do cabeçalho e o escuro do rodapé. */
export function Logo() {
  return (
    <span className="logo">
      <svg className="logo-marca" viewBox="0 0 32 32" aria-hidden="true">
        <path
          d="M16 2.5 27.7 9.25v13.5L16 29.5 4.3 22.75V9.25Z"
          fill="#fff"
          stroke="#fff"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <circle cx="10.5" cy="17.5" r="2.5" fill="var(--fase)" />
        <circle cx="16" cy="12" r="2.5" fill="var(--terra)" />
        <circle cx="21.5" cy="17.5" r="2.5" fill="var(--neutro)" />
      </svg>
      <span className="logo-nome">Ampera</span>
    </span>
  )
}
