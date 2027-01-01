/* O catálogo da Ampera. São os doze itens usados para montar os circuitos da casa da página inicial. */

export type Modelo =
  | { tipo: 'cabo'; cor: string; bitola: number }
  | { tipo: 'eletroduto' }
  | { tipo: 'tomada'; modulos: 1 | 2; corrente: 10 | 20 }
  | { tipo: 'interruptor'; teclas: 1 | 2 }
  | { tipo: 'disjuntor'; polos: 1 | 2; rotulo: string }
  | { tipo: 'dr'; rotulo: string }
  | { tipo: 'quadro'; modulos: number }
  | { tipo: 'lampada' }

export type CategoriaId = 'cabos' | 'tomadas' | 'protecao' | 'iluminacao'

export const CATEGORIAS: { id: CategoriaId; nome: string }[] = [
  { id: 'cabos', nome: 'Cabos e eletrodutos' },
  { id: 'tomadas', nome: 'Tomadas e interruptores' },
  { id: 'protecao', nome: 'Proteção' },
  { id: 'iluminacao', nome: 'Iluminação' },
]

export interface Produto {
  id: string
  codigo: string
  nome: string
  categoria: CategoriaId
  /** Preço em centavos. */
  preco: number
  /** Como o produto é vendido. Ex.: "rolo de 100 m". */
  unidade: string
  /** Uma linha, para o cartão do catálogo. */
  resumo: string
  descricao: string
  ficha: [string, string][]
  modelo: Modelo
}

const cabo = (
  bitola: number,
  texto: string,
  cor: string,
  nomeDaCor: string,
  preco: number,
  corrente: string,
  diametro: string,
  uso: string,
): Produto => ({
  id: `cabo-flexivel-${texto.replace(',', '-')}-mm`,
  codigo: `AMP-CF${texto.replace(',', '')}`,
  nome: `Cabo flexível ${texto} mm²`,
  categoria: 'cabos',
  preco,
  unidade: 'rolo de 100 m',
  resumo: uso,
  descricao: `Cabo de cobre flexível com isolação em PVC antichama, para instalação em eletroduto. ${uso}.`,
  ficha: [
    ['Seção nominal', `${texto} mm²`],
    ['Diâmetro externo', diametro],
    ['Condutor', 'Cobre nu, encordoamento classe 5'],
    ['Isolação', 'PVC 70 °C antichama'],
    ['Tensão de isolamento', '450/750 V'],
    ['Corrente máxima', corrente],
    ['Cor', nomeDaCor],
    ['Norma', 'ABNT NBR NM 247-3'],
  ],
  modelo: { tipo: 'cabo', cor, bitola },
})

export const PRODUTOS: Produto[] = [
  cabo(1.5, '1,5', '#d8362b', 'Vermelho', 18990, '17,5 A', '2,9 mm', 'Para circuitos de iluminação'),
  cabo(2.5, '2,5', '#2f7fd6', 'Azul', 29990, '24 A', '3,5 mm', 'Para tomadas de uso geral'),
  cabo(6, '6', '#2e9e5b', 'Verde', 68990, '41 A', '4,9 mm', 'Para chuveiro e outros aparelhos de alta potência'),
  {
    id: 'eletroduto-corrugado-25-mm',
    codigo: 'AMP-EC25',
    nome: 'Eletroduto corrugado 25 mm',
    categoria: 'cabos',
    preco: 9490,
    unidade: 'rolo de 50 m',
    resumo: 'O conduíte amarelo que leva os cabos por dentro da parede',
    descricao:
      'Eletroduto flexível corrugado em PVC antichama, para embutir em parede de alvenaria. Dobra sem quebrar e aceita até três circuitos de 2,5 mm².',
    ficha: [
      ['Diâmetro nominal', '25 mm (3/4")'],
      ['Material', 'PVC antichama'],
      ['Resistência', 'Leve, para alvenaria'],
      ['Cor', 'Amarelo'],
      ['Norma', 'ABNT NBR 15465'],
    ],
    modelo: { tipo: 'eletroduto' },
  },
  {
    id: 'tomada-2p-t-10-a',
    codigo: 'AMP-TM10',
    nome: 'Tomada 2P+T 10 A',
    categoria: 'tomadas',
    preco: 1490,
    unidade: 'unidade',
    resumo: 'Padrão brasileiro, com placa 4×2',
    descricao:
      'Tomada de embutir no padrão brasileiro de três pinos, para aparelhos de até 10 A. Vem com placa 4×2 e suporte.',
    ficha: [
      ['Corrente', '10 A'],
      ['Tensão', '250 V'],
      ['Pinos', '2P+T, 4 mm'],
      ['Placa', '4×2, branca'],
      ['Bornes', 'Para cabo de até 2,5 mm²'],
      ['Norma', 'ABNT NBR 14136'],
    ],
    modelo: { tipo: 'tomada', modulos: 1, corrente: 10 },
  },
  {
    id: 'tomada-dupla-2p-t-20-a',
    codigo: 'AMP-TD20',
    nome: 'Tomada dupla 2P+T 20 A',
    categoria: 'tomadas',
    preco: 2790,
    unidade: 'unidade',
    resumo: 'Duas tomadas de 20 A numa placa, para a bancada da cozinha',
    descricao:
      'Duas tomadas de 20 A na mesma placa 4×2, com furos de 4,8 mm. Indicada para micro-ondas, air fryer e outros aparelhos de cozinha.',
    ficha: [
      ['Corrente', '20 A por tomada'],
      ['Tensão', '250 V'],
      ['Pinos', '2P+T, 4,8 mm'],
      ['Placa', '4×2, branca'],
      ['Bornes', 'Para cabo de até 4 mm²'],
      ['Norma', 'ABNT NBR 14136'],
    ],
    modelo: { tipo: 'tomada', modulos: 2, corrente: 20 },
  },
  {
    id: 'interruptor-simples-10-a',
    codigo: 'AMP-IS10',
    nome: 'Interruptor simples 10 A',
    categoria: 'tomadas',
    preco: 1290,
    unidade: 'unidade',
    resumo: 'Uma tecla, para comandar um ponto de luz',
    descricao:
      'Interruptor de embutir de uma tecla, com placa 4×2. Liga e desliga um ponto de luz de até 10 A.',
    ficha: [
      ['Corrente', '10 A'],
      ['Tensão', '250 V'],
      ['Teclas', '1, simples'],
      ['Placa', '4×2, branca'],
      ['Vida útil', '40.000 acionamentos'],
      ['Norma', 'ABNT NBR NM 60669-1'],
    ],
    modelo: { tipo: 'interruptor', teclas: 1 },
  },
  {
    id: 'disjuntor-monopolar-16-a',
    codigo: 'AMP-DM16',
    nome: 'Disjuntor monopolar 16 A',
    categoria: 'protecao',
    preco: 1890,
    unidade: 'unidade',
    resumo: 'Curva C, para circuitos de tomadas',
    descricao:
      'Minidisjuntor de um polo para trilho DIN. Desarma em sobrecarga e em curto-circuito, protegendo o cabo de 2,5 mm² do circuito.',
    ficha: [
      ['Corrente nominal', '16 A'],
      ['Polos', '1'],
      ['Curva de disparo', 'C'],
      ['Capacidade de interrupção', '3 kA'],
      ['Fixação', 'Trilho DIN 35 mm'],
      ['Norma', 'ABNT NBR NM 60898'],
    ],
    modelo: { tipo: 'disjuntor', polos: 1, rotulo: 'C16' },
  },
  {
    id: 'disjuntor-bipolar-40-a',
    codigo: 'AMP-DB40',
    nome: 'Disjuntor bipolar 40 A',
    categoria: 'protecao',
    preco: 5490,
    unidade: 'unidade',
    resumo: 'Dois polos, para o chuveiro em 220 V',
    descricao:
      'Minidisjuntor de dois polos para trilho DIN. Desliga as duas fases de uma vez, como pede o circuito do chuveiro em 220 V.',
    ficha: [
      ['Corrente nominal', '40 A'],
      ['Polos', '2'],
      ['Curva de disparo', 'C'],
      ['Capacidade de interrupção', '4,5 kA'],
      ['Fixação', 'Trilho DIN 35 mm'],
      ['Norma', 'ABNT NBR NM 60898'],
    ],
    modelo: { tipo: 'disjuntor', polos: 2, rotulo: 'C40' },
  },
  {
    id: 'interruptor-diferencial-40-a',
    codigo: 'AMP-DR40',
    nome: 'Interruptor diferencial (DR) 40 A',
    categoria: 'protecao',
    preco: 16990,
    unidade: 'unidade',
    resumo: 'Desliga a casa se houver fuga de corrente: protege contra choque',
    descricao:
      'Dispositivo diferencial residual de dois polos. Desarma quando percebe uma fuga de 30 mA, o que protege as pessoas de choque elétrico. Obrigatório em áreas molhadas.',
    ficha: [
      ['Corrente nominal', '40 A'],
      ['Sensibilidade', '30 mA'],
      ['Polos', '2'],
      ['Tipo', 'AC'],
      ['Fixação', 'Trilho DIN 35 mm'],
      ['Norma', 'ABNT NBR NM 61008'],
    ],
    modelo: { tipo: 'dr', rotulo: '40 A 30 mA' },
  },
  {
    id: 'quadro-de-distribuicao-12-disjuntores',
    codigo: 'AMP-QD12',
    nome: 'Quadro de distribuição 12 disjuntores',
    categoria: 'protecao',
    preco: 11990,
    unidade: 'unidade',
    resumo: 'De embutir, com porta fumê e barramentos de neutro e terra',
    descricao:
      'Quadro de embutir para até doze disjuntores DIN, com porta fumê, trilho e barramentos de neutro e de terra. É dele que saem todos os circuitos da casa.',
    ficha: [
      ['Capacidade', '12 disjuntores DIN'],
      ['Instalação', 'De embutir'],
      ['Material', 'Termoplástico antichama'],
      ['Barramentos', 'Neutro e terra inclusos'],
      ['Medidas', '31 × 22 × 8 cm'],
      ['Norma', 'ABNT NBR IEC 60439-3'],
    ],
    modelo: { tipo: 'quadro', modulos: 12 },
  },
  {
    id: 'lampada-led-9-w',
    codigo: 'AMP-LL09',
    nome: 'Lâmpada LED bulbo 9 W',
    categoria: 'iluminacao',
    preco: 990,
    unidade: 'unidade',
    resumo: 'Ilumina como uma incandescente de 60 W',
    descricao:
      'Lâmpada LED de bulbo com rosca comum. Gasta 9 W para iluminar o mesmo que uma incandescente de 60 W e funciona em 127 V ou 220 V.',
    ficha: [
      ['Potência', '9 W'],
      ['Fluxo luminoso', '810 lm'],
      ['Temperatura de cor', '6.500 K, branca fria'],
      ['Base', 'E27'],
      ['Tensão', 'Bivolt, 100 a 240 V'],
      ['Vida útil', '25.000 h'],
    ],
    modelo: { tipo: 'lampada' },
  },
]

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarPreco(centavos: number): string {
  return reais.format(centavos / 100)
}

export function buscarProduto(id: string | undefined): Produto | undefined {
  return PRODUTOS.find((p) => p.id === id)
}

/** Destaques de venda: selo no cartão e, nas ofertas, o preço antigo (em centavos). */
export const DESTAQUES: Record<string, { selo: string; de?: number }> = {
  'cabo-flexivel-2-5-mm': { selo: 'Mais vendido' },
  'tomada-2p-t-10-a': { selo: 'Oferta', de: 1890 },
  'lampada-led-9-w': { selo: 'Oferta', de: 1290 },
  'interruptor-diferencial-40-a': { selo: 'Novo' },
  'quadro-de-distribuicao-12-disjuntores': { selo: 'Oferta', de: 13990 },
}

/** Entrega: grátis a partir de R$ 299, como anuncia a faixa do topo; abaixo disso, um valor fixo. Em centavos. */
export const FRETE_GRATIS_A_PARTIR_DE = 29900
const FRETE = 2490

export function frete(subtotal: number): number {
  return subtotal >= FRETE_GRATIS_A_PARTIR_DE ? 0 : FRETE
}

/** Texto do parcelamento, para compras a partir de R$ 100. */
export function parcelamento(preco: number): string | null {
  if (preco < 10000) return null
  return `ou 10x de ${formatarPreco(Math.round(preco / 10))} sem juros`
}

export interface Kit {
  id: string
  nome: string
  resumo: string
  categoria: CategoriaId
  /** Produto que aparece em 3D no cartão do kit. */
  destaque: string
  itens: { id: string; quantidade: number }[]
}

/** Combinações prontas: tudo o que um circuito precisa, na quantidade certa. */
export const KITS: Kit[] = [
  {
    id: 'kit-tomadas',
    nome: 'Circuito de tomadas',
    resumo: 'Para a sala ou o quarto: seis tomadas ligadas num disjuntor só delas.',
    categoria: 'tomadas',
    destaque: 'tomada-2p-t-10-a',
    itens: [
      { id: 'cabo-flexivel-2-5-mm', quantidade: 1 },
      { id: 'eletroduto-corrugado-25-mm', quantidade: 1 },
      { id: 'tomada-2p-t-10-a', quantidade: 6 },
      { id: 'disjuntor-monopolar-16-a', quantidade: 1 },
    ],
  },
  {
    id: 'kit-iluminacao',
    nome: 'Iluminação da casa',
    resumo: 'Cabo, interruptores e lâmpadas para cinco cômodos.',
    categoria: 'iluminacao',
    destaque: 'lampada-led-9-w',
    itens: [
      { id: 'cabo-flexivel-1-5-mm', quantidade: 1 },
      { id: 'eletroduto-corrugado-25-mm', quantidade: 1 },
      { id: 'interruptor-simples-10-a', quantidade: 5 },
      { id: 'lampada-led-9-w', quantidade: 5 },
    ],
  },
  {
    id: 'kit-chuveiro',
    nome: 'Chuveiro seguro',
    resumo: 'Circuito exclusivo de 220 V com proteção contra choque.',
    categoria: 'protecao',
    destaque: 'interruptor-diferencial-40-a',
    itens: [
      { id: 'cabo-flexivel-6-mm', quantidade: 1 },
      { id: 'disjuntor-bipolar-40-a', quantidade: 1 },
      { id: 'interruptor-diferencial-40-a', quantidade: 1 },
    ],
  },
]

export function precoDoKit(kit: Kit): number {
  return kit.itens.reduce((soma, item) => soma + (buscarProduto(item.id)?.preco ?? 0) * item.quantidade, 0)
}
