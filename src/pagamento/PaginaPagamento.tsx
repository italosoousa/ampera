import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { useCarrinho } from '../carrinho/contexto.ts'
import { usePagina } from '../pagina.ts'
import { buscarProduto, formatarPreco } from '../produtos/produtos.ts'
import { useRolagem } from '../rolagem.ts'
import {
  UFS,
  bandeiraDe,
  barrasDe,
  cartaoValido,
  codigoPix,
  cpfValido,
  desenhoQr,
  emailValido,
  linhaDoBoleto,
  mascaraCartao,
  mascaraCep,
  mascaraCpf,
  mascaraTelefone,
  mascaraValidade,
  soDigitos,
  validadeValida,
} from './validacao.ts'
import './Pagamento.css'

type Forma = 'cartao' | 'pix' | 'boleto'

const CAMPOS = [
  'nome', 'email', 'cpf', 'telefone',
  'cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade', 'uf',
  'cartaoNumero', 'cartaoNome', 'cartaoValidade', 'cartaoCvv',
] as const
type Campo = (typeof CAMPOS)[number]
type Campos = Record<Campo, string>
type Erros = Partial<Record<Campo, string>>

const VAZIO = Object.fromEntries(CAMPOS.map((campo) => [campo, ''])) as Campos

/** Dados inventados para quem só quer ver o fluxo. O cartão é o número de teste usado por todas as bandeiras. */
const DE_TESTE: Campos = {
  nome: 'Marina Duarte Teste',
  email: 'marina@exemplo.com.br',
  cpf: '529.982.247-25',
  telefone: '(61) 95550-0142',
  cep: '70000-000',
  rua: 'Quadra de Exemplo, Bloco A',
  numero: '120',
  complemento: 'Apto 304',
  bairro: 'Asa Norte',
  cidade: 'Brasília',
  uf: 'DF',
  cartaoNumero: '4111 1111 1111 1111',
  cartaoNome: 'MARINA D TESTE',
  cartaoValidade: '12/30',
  cartaoCvv: '123',
}

const DESCONTO_PIX = 0.05
const MINUTOS_DO_PIX = 15

function conferir(campos: Campos, forma: Forma): Erros {
  const erros: Erros = {}
  if (campos.nome.trim().split(/\s+/).length < 2) erros.nome = 'Digite nome e sobrenome.'
  if (!emailValido(campos.email)) erros.email = 'Confira o e-mail: falta algo como nome@exemplo.com.br.'
  if (!cpfValido(campos.cpf)) erros.cpf = 'Este CPF não confere. Veja se algum número ficou trocado.'
  if (soDigitos(campos.telefone).length < 10) erros.telefone = 'Digite o telefone com DDD.'
  if (soDigitos(campos.cep).length !== 8) erros.cep = 'O CEP tem 8 números.'
  if (campos.rua.trim().length < 3) erros.rua = 'Digite a rua ou a quadra.'
  if (!campos.numero.trim()) erros.numero = 'Digite o número, ou "s/n".'
  if (campos.bairro.trim().length < 2) erros.bairro = 'Digite o bairro.'
  if (campos.cidade.trim().length < 2) erros.cidade = 'Digite a cidade.'
  if (!campos.uf) erros.uf = 'Escolha o estado.'
  if (forma === 'cartao') {
    if (!cartaoValido(campos.cartaoNumero)) erros.cartaoNumero = 'Este número de cartão não confere.'
    if (campos.cartaoNome.trim().length < 3) erros.cartaoNome = 'Digite o nome como está no cartão.'
    if (!validadeValida(campos.cartaoValidade)) erros.cartaoValidade = 'Validade vencida ou incompleta (mês/ano).'
    const cvv = bandeiraDe(campos.cartaoNumero) === 'American Express' ? 4 : 3
    if (soDigitos(campos.cartaoCvv).length !== cvv) erros.cartaoCvv = `O código tem ${cvv} números.`
  }
  return erros
}

interface Pedido {
  numero: string
  forma: Forma
  total: number
  itens: number
  parcelas: number
  bandeira: string
  final: string
  vencimento: string
}

interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string
  erro?: string
  dica?: string
}

function Campo({ rotulo, erro, dica, className = '', ...entrada }: PropsCampo) {
  const id = useId()
  return (
    <div className={`campo ${className}`}>
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : dica ? `${id}-dica` : undefined}
        {...entrada}
      />
      {erro ? (
        <p id={`${id}-erro`} className="campo-erro">
          {erro}
        </p>
      ) : (
        dica && (
          <p id={`${id}-dica`} className="campo-dica">
            {dica}
          </p>
        )
      )}
    </div>
  )
}

function Qr({ semente }: { semente: string }) {
  const caminho = useMemo(() => {
    const grade = desenhoQr(semente)
    let d = ''
    grade.forEach((linha, y) => linha.forEach((cheio, x) => cheio && (d += `M${x} ${y}h1v1h-1z`)))
    return d
  }, [semente])
  return (
    <svg className="qr" viewBox="-2 -2 29 29" role="img" aria-label="QR Code ilustrativo, sem valor de pagamento">
      <rect x="-2" y="-2" width="29" height="29" fill="#fff" />
      <path d={caminho} fill="currentColor" />
    </svg>
  )
}

function CodigoDeBarras({ linha }: { linha: string }) {
  const { caminho, largura } = useMemo(() => {
    let x = 0
    let d = ''
    barrasDe(linha).forEach((passo, i) => {
      if (i % 2 === 0) d += `M${x} 0h${passo}v40h-${passo}z`
      x += passo
    })
    return { caminho: d, largura: x }
  }, [linha])
  return (
    <svg className="barras" viewBox={`0 0 ${largura} 40`} preserveAspectRatio="none" aria-hidden="true">
      <path d={caminho} fill="currentColor" />
    </svg>
  )
}

function Copiar({ texto, rotulo }: { texto: string; rotulo: string }) {
  const [copiado, setCopiado] = useState(false)
  const espera = useRef(0)
  useEffect(() => () => window.clearTimeout(espera.current), [])

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      window.clearTimeout(espera.current)
      espera.current = window.setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sem permissão de área de transferência: o código continua visível para copiar à mão
    }
  }

  return (
    <button type="button" className="botao botao-azul" onClick={copiar}>
      <span aria-live="polite">{copiado ? 'Copiado' : rotulo}</span>
    </button>
  )
}

function Relogio({ minutos }: { minutos: number }) {
  const [restam, setRestam] = useState(minutos * 60)
  useEffect(() => {
    const tique = window.setInterval(() => setRestam((s) => Math.max(s - 1, 0)), 1000)
    return () => window.clearInterval(tique)
  }, [])
  const mm = String(Math.floor(restam / 60)).padStart(2, '0')
  const ss = String(restam % 60).padStart(2, '0')
  return (
    <p className="relogio">
      {restam > 0 ? (
        <>
          Este código vale por <strong>{mm}:{ss}</strong>
        </>
      ) : (
        'O tempo deste código acabou. Gere outro para continuar.'
      )}
    </p>
  )
}

const AVISO = 'Loja de demonstração: nada foi cobrado, nenhum dado saiu do seu navegador e nada será entregue.'

function Resultado({ pedido, aoVoltar }: { pedido: Pedido; aoVoltar: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0 })
    titulo.current?.focus()
  }, [])

  const pix = codigoPix(pedido.numero)
  const linha = linhaDoBoleto(pedido.numero, pedido.total)

  return (
    <section className="pagamento resultado" aria-labelledby="resultado-titulo">
      <p className="resultado-pedido">Pedido {pedido.numero}</p>
      <h1 id="resultado-titulo" ref={titulo} tabIndex={-1}>
        {pedido.forma === 'cartao' && 'O pagamento para por aqui'}
        {pedido.forma === 'pix' && 'Pix gerado, só para mostrar'}
        {pedido.forma === 'boleto' && 'Boleto gerado, só para mostrar'}
      </h1>

      {pedido.forma === 'cartao' && (
        <div className="resultado-caixa">
          <p>
            Numa loja de verdade, este é o momento em que {formatarPreco(pedido.total)} seriam cobrados
            {pedido.parcelas > 1
              ? ` em ${pedido.parcelas}x de ${formatarPreco(Math.round(pedido.total / pedido.parcelas))}`
              : ' à vista'}{' '}
            no cartão{pedido.bandeira && ` ${pedido.bandeira}`} com final {pedido.final}.
          </p>
          <p>Os dados passaram em todas as conferências, mas a cobrança não foi enviada a nenhuma operadora.</p>
        </div>
      )}

      {pedido.forma === 'pix' && (
        <div className="resultado-caixa resultado-pix">
          <Qr semente={pedido.numero} />
          <div>
            <p className="resultado-valor">{formatarPreco(pedido.total)}</p>
            <p>Já com 5% de desconto. Numa loja de verdade, bastaria apontar a câmera do aplicativo do banco.</p>
            <Relogio minutos={MINUTOS_DO_PIX} />
            <p className="codigo" aria-label="Código Pix copia e cola ilustrativo">
              {pix}
            </p>
            <Copiar texto={pix} rotulo="Copiar código Pix" />
          </div>
        </div>
      )}

      {pedido.forma === 'boleto' && (
        <div className="resultado-caixa">
          <dl className="boleto-dados">
            <div>
              <dt>Valor</dt>
              <dd>{formatarPreco(pedido.total)}</dd>
            </div>
            <div>
              <dt>Vencimento</dt>
              <dd>{pedido.vencimento}</dd>
            </div>
          </dl>
          <CodigoDeBarras linha={linha} />
          <p className="codigo" aria-label="Linha digitável ilustrativa">
            {linha}
          </p>
          <Copiar texto={linha} rotulo="Copiar linha digitável" />
          <p>Numa loja de verdade, o pedido seria separado assim que o banco confirmasse o pagamento, em até 2 dias úteis.</p>
        </div>
      )}

      <p className="resultado-aviso" role="note">
        {AVISO}
        {pedido.forma !== 'cartao' && ' O código acima não é aceito por nenhum banco.'}
      </p>

      <div className="resultado-acoes">
        <button type="button" className="botao botao-principal" onClick={aoVoltar}>
          Ver outra forma de pagamento
        </button>
        <Link className="botao" to="/#produtos">
          Voltar à loja
        </Link>
      </div>
    </section>
  )
}

export function PaginaPagamento() {
  useRolagem()
  usePagina('Pagamento — Ampera', 'Checkout de demonstração da Ampera: cartão, Pix e boleto, sem cobrança real.')
  const carrinho = useCarrinho()

  const [campos, setCampos] = useState<Campos>(VAZIO)
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({})
  const [tentou, setTentou] = useState(false)
  const [forma, setForma] = useState<Forma>('cartao')
  const [parcelas, setParcelas] = useState(1)
  const [processando, setProcessando] = useState(false)
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const formulario = useRef<HTMLFormElement>(null)
  const espera = useRef(0)
  useEffect(() => () => window.clearTimeout(espera.current), [])

  const desconto = forma === 'pix' ? Math.round(carrinho.subtotal * DESCONTO_PIX) : 0
  const total = carrinho.subtotal - desconto
  // Parcelas sem juros de pelo menos R$ 10, até 10 vezes
  const maximoDeParcelas = Math.min(10, Math.max(1, Math.floor(total / 1000)))
  const vezes = Math.min(parcelas, maximoDeParcelas)

  const erros = conferir(campos, forma)
  const erroDe = (campo: Campo) => (tentou || tocados[campo] ? erros[campo] : undefined)
  const bandeira = bandeiraDe(campos.cartaoNumero)

  const ligar = (campo: Campo, mascara?: (texto: string) => string) => ({
    name: campo,
    value: campos[campo],
    erro: erroDe(campo),
    onChange: (evento: { target: { value: string } }) =>
      setCampos((atuais) => ({ ...atuais, [campo]: mascara ? mascara(evento.target.value) : evento.target.value })),
    onBlur: () => setTocados((atuais) => ({ ...atuais, [campo]: true })),
  })

  const enviar = (evento: FormEvent) => {
    evento.preventDefault()
    if (processando) return
    setTentou(true)
    const primeiro = CAMPOS.find((campo) => erros[campo])
    if (primeiro) {
      formulario.current?.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus()
      return
    }
    setProcessando(true)
    const vencimento = new Date()
    vencimento.setDate(vencimento.getDate() + 3)
    const novo: Pedido = {
      numero: `AMP-${Math.floor(100000 + Math.random() * 900000)}`,
      forma,
      total,
      itens: carrinho.totalDeItens,
      parcelas: vezes,
      bandeira: bandeira ?? '',
      final: soDigitos(campos.cartaoNumero).slice(-4),
      vencimento: vencimento.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }),
    }
    // A espera imita a resposta da operadora; nada é enviado a lugar nenhum
    espera.current = window.setTimeout(() => {
      // O número e o código do cartão não ficam guardados depois da "cobrança"
      setCampos((atuais) => ({ ...atuais, cartaoNumero: '', cartaoCvv: '' }))
      setTocados({})
      setTentou(false)
      setProcessando(false)
      setPedido(novo)
    }, 1500)
  }

  if (pedido) return <Resultado pedido={pedido} aoVoltar={() => setPedido(null)} />

  if (carrinho.linhas.length === 0) {
    return (
      <section className="pagamento pagamento-vazio">
        <h1>Nada para pagar ainda</h1>
        <p>O carrinho está vazio. Escolha um produto e volte aqui para ver o pagamento.</p>
        <Link className="botao botao-principal" to="/#produtos">
          Ver os produtos
        </Link>
      </section>
    )
  }

  const rotuloDoBotao =
    forma === 'cartao'
      ? `Pagar ${formatarPreco(total)}`
      : forma === 'pix'
        ? `Gerar Pix de ${formatarPreco(total)}`
        : `Gerar boleto de ${formatarPreco(total)}`

  return (
    <section className="pagamento">
      <header className="pagamento-topo">
        <h1>Pagamento</h1>
        <div className="pagamento-demo" role="note">
          <p>
            <strong>Checkout de demonstração.</strong> O fluxo é o de uma loja de verdade, mas nada é cobrado, enviado
            ou salvo. Não digite dados reais de cartão.
          </p>
          <button
            type="button"
            className="botao botao-claro"
            onClick={() => {
              setCampos(DE_TESTE)
              setTocados({})
            }}
          >
            Preencher com dados de teste
          </button>
        </div>
      </header>

      <div className="pagamento-colunas">
        <form ref={formulario} className="pagamento-form" onSubmit={enviar} noValidate>
          <fieldset className="bloco" disabled={processando}>
            <legend>
              <span className="bloco-numero">1</span> Seus dados
            </legend>
            <div className="grade">
              <Campo rotulo="Nome completo" autoComplete="name" className="largo" {...ligar('nome')} />
              <Campo rotulo="E-mail" type="email" inputMode="email" autoComplete="email" {...ligar('email')} />
              <Campo
                rotulo="Telefone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="(00) 00000-0000"
                {...ligar('telefone', mascaraTelefone)}
              />
              <Campo
                rotulo="CPF"
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                dica="Vai na nota fiscal."
                {...ligar('cpf', mascaraCpf)}
              />
            </div>
          </fieldset>

          <fieldset className="bloco" disabled={processando}>
            <legend>
              <span className="bloco-numero">2</span> Entrega
            </legend>
            <div className="grade">
              <Campo
                rotulo="CEP"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00000-000"
                {...ligar('cep', mascaraCep)}
              />
              <Campo rotulo="Rua ou quadra" autoComplete="address-line1" className="largo" {...ligar('rua')} />
              <Campo rotulo="Número" autoComplete="off" {...ligar('numero')} />
              <Campo rotulo="Complemento (opcional)" autoComplete="address-line2" {...ligar('complemento')} />
              <Campo rotulo="Bairro" autoComplete="address-level3" {...ligar('bairro')} />
              <Campo rotulo="Cidade" autoComplete="address-level2" {...ligar('cidade')} />
              <div className="campo">
                <label htmlFor="campo-uf">Estado</label>
                <select
                  id="campo-uf"
                  name="uf"
                  autoComplete="address-level1"
                  value={campos.uf}
                  aria-invalid={erroDe('uf') ? true : undefined}
                  aria-describedby={erroDe('uf') ? 'campo-uf-erro' : undefined}
                  onChange={(evento) => setCampos((atuais) => ({ ...atuais, uf: evento.target.value }))}
                  onBlur={() => setTocados((atuais) => ({ ...atuais, uf: true }))}
                >
                  <option value="">Escolha</option>
                  {UFS.map((uf) => (
                    <option key={uf}>{uf}</option>
                  ))}
                </select>
                {erroDe('uf') && (
                  <p id="campo-uf-erro" className="campo-erro">
                    {erroDe('uf')}
                  </p>
                )}
              </div>
            </div>
            <p className="bloco-nota">Entrega em até 2 dias úteis.</p>
          </fieldset>

          <fieldset className="bloco" disabled={processando}>
            <legend>
              <span className="bloco-numero">3</span> Forma de pagamento
            </legend>

            <div className="formas" role="radiogroup" aria-label="Forma de pagamento">
              {(
                [
                  ['cartao', 'Cartão de crédito', maximoDeParcelas > 1 ? `Até ${maximoDeParcelas}x sem juros` : 'À vista'],
                  ['pix', 'Pix', '5% de desconto'],
                  ['boleto', 'Boleto', 'Vence em 3 dias'],
                ] as const
              ).map(([valor, nome, detalhe]) => (
                <label key={valor} className="forma">
                  <input
                    type="radio"
                    name="forma"
                    value={valor}
                    checked={forma === valor}
                    onChange={() => setForma(valor)}
                  />
                  <span className="forma-nome">{nome}</span>
                  <span className="forma-detalhe">{detalhe}</span>
                </label>
              ))}
            </div>

            {forma === 'cartao' && (
              <div className="cartao-area">
                <div className="cartao-desenho" aria-hidden="true">
                  <span className="cartao-chip" />
                  <span className="cartao-bandeira">{bandeira ?? ''}</span>
                  <span className="cartao-numero">{campos.cartaoNumero || '•••• •••• •••• ••••'}</span>
                  <span className="cartao-titular">{campos.cartaoNome.toUpperCase() || 'NOME NO CARTÃO'}</span>
                  <span className="cartao-validade">{campos.cartaoValidade || 'MM/AA'}</span>
                </div>
                <div className="grade">
                  <Campo
                    rotulo="Número do cartão"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0000 0000 0000 0000"
                    className="largo"
                    dica={bandeira ? `Cartão ${bandeira}.` : 'Use o número de teste: 4111 1111 1111 1111.'}
                    {...ligar('cartaoNumero', mascaraCartao)}
                  />
                  <Campo
                    rotulo="Nome no cartão"
                    autoComplete="off"
                    autoCapitalize="characters"
                    className="largo"
                    {...ligar('cartaoNome')}
                  />
                  <Campo
                    rotulo="Validade"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="MM/AA"
                    {...ligar('cartaoValidade', mascaraValidade)}
                  />
                  <Campo
                    rotulo="Código de segurança"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={bandeira === 'American Express' ? '0000' : '000'}
                    dica="Os números do verso."
                    {...ligar('cartaoCvv', (texto) => soDigitos(texto).slice(0, 4))}
                  />
                  <div className="campo largo">
                    <label htmlFor="campo-parcelas">Parcelas</label>
                    <select
                      id="campo-parcelas"
                      value={vezes}
                      onChange={(evento) => setParcelas(Number(evento.target.value))}
                    >
                      {Array.from({ length: maximoDeParcelas }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n === 1
                            ? `À vista, ${formatarPreco(total)}`
                            : `${n}x de ${formatarPreco(Math.round(total / n))} sem juros`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {forma === 'pix' && (
              <p className="forma-explica">
                Ao continuar, a página mostra o QR Code e o código "copia e cola". Você economiza{' '}
                {formatarPreco(desconto)} pagando no Pix.
              </p>
            )}

            {forma === 'boleto' && (
              <p className="forma-explica">
                Ao continuar, a página mostra o código de barras e a linha digitável. O pedido só é separado depois
                que o banco confirma o pagamento.
              </p>
            )}
          </fieldset>

          <div className="pagamento-enviar">
            <button type="submit" className="botao botao-principal" aria-disabled={processando}>
              {processando ? 'Processando…' : rotuloDoBotao}
            </button>
            <p aria-live="polite">
              {tentou && Object.keys(erros).length > 0
                ? `Faltou acertar ${Object.keys(erros).length === 1 ? '1 campo' : `${Object.keys(erros).length} campos`}.`
                : 'Simulação: nenhum pagamento é feito.'}
            </p>
          </div>
        </form>

        <aside className="resumo" aria-labelledby="resumo-titulo">
          <h2 id="resumo-titulo">Resumo do pedido</h2>
          <ul className="resumo-itens">
            {carrinho.linhas.map((linha) => {
              const produto = buscarProduto(linha.id)
              if (!produto) return null
              return (
                <li key={linha.id}>
                  <span className="resumo-quantidade">{linha.quantidade}x</span>
                  <span className="resumo-nome">{produto.nome}</span>
                  <span className="resumo-preco">{formatarPreco(produto.preco * linha.quantidade)}</span>
                </li>
              )
            })}
          </ul>
          <dl className="resumo-contas">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatarPreco(carrinho.subtotal)}</dd>
            </div>
            {desconto > 0 && (
              <div className="resumo-desconto">
                <dt>Desconto do Pix</dt>
                <dd>− {formatarPreco(desconto)}</dd>
              </div>
            )}
            <div className="resumo-total">
              <dt>Total</dt>
              <dd aria-live="polite">{formatarPreco(total)}</dd>
            </div>
          </dl>
          <button type="button" className="resumo-editar" onClick={carrinho.abrir}>
            Alterar itens do carrinho
          </button>
        </aside>
      </div>
    </section>
  )
}
