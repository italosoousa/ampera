import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { CasaCanvas } from '../casa/CasaCanvas.tsx'
import { CIRCUITOS, TODOS_OS_CIRCUITOS, resumoDosPontos, type CircuitoId } from '../casa/circuitos.ts'
import { PainelDisjuntores } from './PainelDisjuntores.tsx'
import './Inicio.css'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/** "Clique" para quem usa mouse, "Toque" para quem usa o dedo. */
function Apontar() {
  return (
    <>
      <span className="com-mouse">Clique</span>
      <span className="com-toque">Toque</span>
    </>
  )
}

export function Inicio() {
  const raiz = useRef<HTMLElement>(null)
  const [aberta, setAberta] = useState(false)
  const [ligados, setLigados] = useState<CircuitoId[]>([])
  const [foco, setFoco] = useState<CircuitoId | null>(null)
  const [interagiu, setInteragiu] = useState(false)

  // Entrada da página: a casa é a protagonista; o texto chega junto, em passos curtos.
  useGSAP(
    () => {
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .from('.inicio-palco', { autoAlpha: 0, duration: 0.7 }, 0)
          .from('.inicio-titulo', { autoAlpha: 0, y: 18, duration: 0.7 }, 0)
          .from('.inicio-apoio', { autoAlpha: 0, y: 10, duration: 0.6 }, 0.09)
          .from('.inicio-acoes', { autoAlpha: 0, y: 8, duration: 0.55 }, 0.14)
          .from('.inicio-controles', { autoAlpha: 0, y: 6, duration: 0.55 }, 0.16)
          .call(() => setAberta(true), undefined, 0.5)
      })

      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.from('.inicio-palco, .inicio-texto, .inicio-controles', { autoAlpha: 0, duration: 0.3 })
        setAberta(true)
      })

      // Ao rolar para fora do topo, o texto fica para trás mais devagar que a casa
      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 1101px)', () => {
        gsap.to('.inicio-texto', {
          yPercent: 22,
          ease: 'none',
          scrollTrigger: { trigger: raiz.current, start: 'top top', end: 'bottom top', scrub: true },
        })
      })
    },
    { scope: raiz },
  )

  // Quando o telhado sai, a iluminação acende sozinha; a não ser que a pessoa já tenha mexido nos disjuntores
  const mostrarIluminacao = () => {
    if (interagiu) return
    setLigados(['iluminacao'])
    setFoco('iluminacao')
  }

  const alternar = (id: CircuitoId) => {
    setInteragiu(true)
    if (ligados.includes(id)) {
      const restantes = ligados.filter((outro) => outro !== id)
      setLigados(restantes)
      if (foco === id) setFoco(restantes.at(-1) ?? null)
    } else {
      setLigados([...ligados, id])
      setFoco(id)
    }
  }

  const alternarGeral = () => {
    setInteragiu(true)
    const tudoLigado = ligados.length === CIRCUITOS.length
    setLigados(tudoLigado ? [] : TODOS_OS_CIRCUITOS)
    setFoco(null)
  }

  const mostrarPonto = (id: CircuitoId) => {
    setInteragiu(true)
    if (!ligados.includes(id)) setLigados([...ligados, id])
    setFoco(id)
  }

  const circuito = CIRCUITOS.find((c) => c.id === foco)

  return (
    <section className="inicio" ref={raiz}>
      <div className="inicio-texto">
        <h1 className="inicio-titulo">Do quadro à tomada, veja por onde a energia passa.</h1>
        <p className="inicio-apoio">
          A Ampera vende o material elétrico da casa inteira. Ligue os disjuntores e acompanhe cada circuito até a
          lâmpada, o interruptor e a tomada.
        </p>
        <div className="inicio-acoes">
          <Link className="botao botao-principal" to="/#produtos">
            Ver os produtos
          </Link>
          <Link className="botao botao-claro" to="/#kits">
            Kits prontos
          </Link>
        </div>
      </div>

      <div className="inicio-palco">
        <div className="inicio-cena">
          <CasaCanvas
            ligados={ligados}
            foco={foco}
            aberta={aberta}
            interagiu={interagiu}
            aoClicarPonto={mostrarPonto}
            aoClicarQuadro={alternarGeral}
            aoAbrir={mostrarIluminacao}
          />
        </div>
        <p className="inicio-dica">
          Arraste para girar. <Apontar /> no quadro ou num ponto da casa.
        </p>
      </div>

      <div className="inicio-controles">
        <PainelDisjuntores ligados={ligados} foco={foco} aoAlternar={alternar} aoAlternarGeral={alternarGeral} />

        <div className="circuito" aria-live="polite">
          {circuito ? (
            <div
              className="circuito-conteudo"
              key={circuito.id}
              style={{ '--cor': circuito.cor } as CSSProperties}
            >
              <h2 className="circuito-nome">{circuito.nome}</h2>
              <p className="circuito-descricao">{circuito.descricao}</p>
              <dl className="circuito-dados">
                <div>
                  <dt>Disjuntor</dt>
                  <dd>{circuito.disjuntor}</dd>
                </div>
                <div>
                  <dt>Cabo</dt>
                  <dd>{circuito.cabo}</dd>
                </div>
                <div>
                  <dt>Pontos</dt>
                  <dd>{resumoDosPontos(circuito)}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="circuito-conteudo" key={ligados.length === 0 ? 'desligado' : 'varios'}>
              <h2 className="circuito-nome">
                {ligados.length === 0 ? 'Casa desligada' : `${ligados.length} circuitos ligados`}
              </h2>
              <p className="circuito-descricao">
                {ligados.length === 0
                  ? 'Suba a alavanca de um disjuntor para ver o caminho do fio até cada ponto.'
                  : (
                    <>
                      <Apontar /> num ponto da casa para destacar o circuito dele e ver o cabo e o disjuntor certos.
                    </>
                  )}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
