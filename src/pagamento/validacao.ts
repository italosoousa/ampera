/* Máscaras e conferências dos campos do pagamento.
   Tudo roda no navegador: nenhum dado digitado sai da página. */

export const soDigitos = (texto: string) => texto.replace(/\D/g, '')

/** Encaixa os dígitos num molde como "000.000.000-00", parando onde os dígitos acabam. */
function encaixar(digitos: string, molde: string): string {
  let saida = ''
  let i = 0
  for (const letra of molde) {
    if (i >= digitos.length) break
    saida += letra === '0' ? digitos[i++] : letra
  }
  return saida
}

export const mascaraCpf = (texto: string) => encaixar(soDigitos(texto).slice(0, 11), '000.000.000-00')
export const mascaraCep = (texto: string) => encaixar(soDigitos(texto).slice(0, 8), '00000-000')

/** Validade MM/AA. Aceita o mês com um dígito só: "5" e "1/30" viram "05" e "01/30". */
export function mascaraValidade(texto: string): string {
  let digitos = soDigitos(texto)
  const mesCurto = /^\D*(\d)\s*\//.test(texto) || /^[2-9]/.test(digitos)
  if (mesCurto) digitos = `0${digitos}`
  return encaixar(digitos.slice(0, 4), '00/00')
}

export function mascaraTelefone(texto: string): string {
  let digitos = soDigitos(texto)
  // Número colado com o código do país (+55) ou com o zero da operadora na frente
  if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2)
  if (digitos.length > 10 && digitos.startsWith('0')) digitos = digitos.slice(1)
  digitos = digitos.slice(0, 11)
  return encaixar(digitos, digitos.length > 10 ? '(00) 00000-0000' : '(00) 0000-0000')
}

export type Bandeira = 'Visa' | 'Mastercard' | 'Elo' | 'American Express' | 'Hipercard'

const BANDEIRAS: [Bandeira, RegExp][] = [
  ['Elo', /^(4011|4312|4389|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/],
  ['Hipercard', /^(606282|3841)/],
  ['American Express', /^3[47]/],
  ['Mastercard', /^(5[1-5]|2[2-7])/],
  ['Visa', /^4/],
]

export function bandeiraDe(numero: string): Bandeira | null {
  const digitos = soDigitos(numero)
  return BANDEIRAS.find(([, inicio]) => inicio.test(digitos))?.[0] ?? null
}

export function mascaraCartao(texto: string): string {
  const digitos = soDigitos(texto)
  return bandeiraDe(digitos) === 'American Express'
    ? encaixar(digitos.slice(0, 15), '0000 000000 00000')
    : encaixar(digitos.slice(0, 16), '0000 0000 0000 0000')
}

/** Conta de conferência que todo número de cartão segue (algoritmo de Luhn). */
export function cartaoValido(numero: string): boolean {
  const digitos = soDigitos(numero)
  // Números repetidos (0000…) fecham a conta, mas não são de cartão nenhum
  if (digitos.length < 14 || digitos.length > 19 || /^(\d)\1+$/.test(digitos)) return false
  let soma = 0
  for (let i = 0; i < digitos.length; i++) {
    let n = Number(digitos[digitos.length - 1 - i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    soma += n
  }
  return soma % 10 === 0
}

export function cpfValido(cpf: string): boolean {
  const d = soDigitos(cpf)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const digito = (ate: number) => {
    let soma = 0
    for (let i = 0; i < ate; i++) soma += Number(d[i]) * (ate + 1 - i)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10])
}

/** Validade no formato MM/AA, ainda não vencida e a no máximo 20 anos de hoje. */
export function validadeValida(validade: string, hoje = new Date()): boolean {
  const d = soDigitos(validade)
  if (d.length !== 4) return false
  const mes = Number(d.slice(0, 2))
  const ano = 2000 + Number(d.slice(2))
  if (mes < 1 || mes > 12) return false
  if (ano > hoje.getFullYear() + 20) return false
  return ano > hoje.getFullYear() || (ano === hoje.getFullYear() && mes >= hoje.getMonth() + 1)
}

export const emailValido = (email: string) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(email.trim())

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]

/* ---------- Códigos ilustrativos (não pagáveis) ---------- */

/** Gerador de números repetível: a mesma semente dá sempre o mesmo desenho. */
function sorteio(semente: string): () => number {
  let s = 2166136261
  for (const letra of semente) s = Math.imul(s ^ letra.charCodeAt(0), 16777619) >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Desenho com cara de QR Code, mas sem conteúdo: nenhum aplicativo de banco consegue ler. */
export function desenhoQr(semente: string, lado = 25): boolean[][] {
  const acaso = sorteio(semente)
  const grade = Array.from({ length: lado }, () => Array.from({ length: lado }, () => acaso() > 0.52))
  const canto = (linha: number, coluna: number) => {
    for (let y = -1; y <= 7; y++) {
      for (let x = -1; x <= 7; x++) {
        const l = linha + y
        const c = coluna + x
        if (l < 0 || c < 0 || l >= lado || c >= lado) continue
        const borda = y === 0 || y === 6 || x === 0 || x === 6
        const miolo = y >= 2 && y <= 4 && x >= 2 && x <= 4
        grade[l][c] = y >= 0 && y <= 6 && x >= 0 && x <= 6 && (borda || miolo)
      }
    }
  }
  canto(0, 0)
  canto(0, lado - 7)
  canto(lado - 7, 0)
  return grade
}

/** "Pix copia e cola" de mentira: tem o formato, mas a chave e a conferência não existem. */
export function codigoPix(numero: string): string {
  const acaso = sorteio(numero)
  const letras = '0123456789ABCDEF'
  let fim = ''
  for (let i = 0; i < 24; i++) fim += letras[Math.floor(acaso() * 16)]
  return `00020126DEMONSTRACAO-AMPERA-NAO-PAGAVEL-${numero}-${fim}6304XXXX`
}

/** Linha digitável de mentira: o banco 000 não existe. */
export function linhaDoBoleto(numero: string, centavos: number): string {
  const acaso = sorteio(numero)
  const bloco = (tamanho: number) => {
    let texto = ''
    for (let i = 0; i < tamanho; i++) texto += Math.floor(acaso() * 10)
    return texto
  }
  const valor = String(centavos).padStart(10, '0')
  return `00090.${bloco(5)} ${bloco(5)}.${bloco(6)} ${bloco(5)}.${bloco(6)} 0 0000${valor}`
}

/** Larguras das barras do desenho do código de barras, alternando barra e espaço. */
export function barrasDe(linha: string): number[] {
  const larguras: number[] = []
  for (const digito of soDigitos(linha)) {
    const n = Number(digito)
    larguras.push(1 + (n % 3), 1 + ((n >> 1) % 2), 1 + ((n + 1) % 3), 1)
  }
  return larguras
}
