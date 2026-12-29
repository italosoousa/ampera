/* A instalação elétrica da casa: cada circuito sai do quadro e chega nos seus pontos.
   Medidas em metros. x cresce para a direita, z para a frente e y para cima. */

export type CircuitoId = 'iluminacao' | 'tomadas' | 'cozinha' | 'chuveiro' | 'ar'

export type TipoPonto = 'lampada' | 'interruptor' | 'tomada' | 'chuveiro' | 'ar' | 'abajur'

/** Para onde o ponto está virado quando fica numa parede. */
export type Face = 'x+' | 'x-' | 'z+' | 'z-'

export interface Ponto {
  tipo: TipoPonto
  nome: string
  pos: [number, number, number]
  face?: Face
  /** Por onde o fio passa no teto (x, z) entre o quadro e o ponto. Sem rota, o ponto não tem fio próprio. */
  rota?: [number, number][]
}

export interface Circuito {
  id: CircuitoId
  /** Como aparece no disjuntor. */
  rotulo: string
  nome: string
  cor: string
  disjuntor: string
  cabo: string
  /** Seção do cabo em mm², usada na espessura do fio desenhado. */
  bitola: number
  descricao: string
  pontos: Ponto[]
}

export const ALTURA_PAREDE = 2.6

export const QUADRO = {
  pos: [3.6, 1.5, -3.43] as [number, number, number],
}

const PELO_CORREDOR: [number, number][] = [[3.6, -0.5]]
const PELO_FUNDO: [number, number][] = [[3.6, -2]]

export const CIRCUITOS: Circuito[] = [
  {
    id: 'iluminacao',
    rotulo: 'Luz',
    nome: 'Iluminação',
    cor: '#ffb800',
    disjuntor: '10 A',
    cabo: '1,5 mm²',
    bitola: 1.5,
    descricao:
      'Sai do quadro, passa pelo teto até cada lâmpada e desce pela parede até o interruptor que a comanda.',
    pontos: [
      { tipo: 'lampada', nome: 'Lâmpada do corredor', pos: [3.6, 2.3, -2], rota: [] },
      { tipo: 'lampada', nome: 'Lâmpada do banheiro', pos: [1.1, 2.3, -2], rota: PELO_FUNDO },
      { tipo: 'lampada', nome: 'Lâmpada do quarto', pos: [-2.5, 2.3, -2], rota: PELO_FUNDO },
      {
        tipo: 'interruptor',
        nome: 'Interruptor do quarto',
        pos: [-0.4, 1.1, -0.59],
        face: 'z-',
        rota: [
          [3.6, -2],
          [-0.4, -2],
        ],
      },
      {
        tipo: 'lampada',
        nome: 'Lâmpada da cozinha',
        pos: [2.75, 2.3, 1.5],
        rota: [
          [3.6, -0.5],
          [2.75, -0.5],
        ],
      },
      {
        tipo: 'interruptor',
        nome: 'Interruptor da cozinha',
        pos: [1.9, 1.1, -0.41],
        face: 'z+',
        rota: [[3.6, -0.41]],
      },
      {
        tipo: 'lampada',
        nome: 'Lâmpada da sala',
        pos: [-2.25, 2.3, 1.5],
        rota: [
          [3.6, -0.5],
          [-2.25, -0.5],
        ],
      },
      {
        tipo: 'interruptor',
        nome: 'Interruptor da sala',
        pos: [-0.7, 1.1, -0.41],
        face: 'z+',
        rota: [[3.6, -0.41]],
      },
    ],
  },
  {
    id: 'tomadas',
    rotulo: 'Tomadas',
    nome: 'Tomadas da sala e do quarto',
    cor: '#1f6bff',
    disjuntor: '16 A',
    cabo: '2,5 mm²',
    bitola: 2.5,
    descricao:
      'Alimenta as tomadas de uso geral: a TV da sala, a parede do sofá e a cabeceira da cama, onde está o abajur.',
    pontos: [
      {
        tipo: 'tomada',
        nome: 'Tomada da parede do sofá',
        pos: [-3.2, 0.35, -0.41],
        face: 'z+',
        rota: [[3.6, -0.41]],
      },
      {
        tipo: 'tomada',
        nome: 'Tomada da TV',
        pos: [-4.91, 0.35, 1.8],
        face: 'x+',
        rota: [
          [3.6, -0.5],
          [-4.91, -0.5],
        ],
      },
      {
        tipo: 'tomada',
        nome: 'Tomada da cabeceira',
        pos: [-4.91, 0.8, -2.75],
        face: 'x+',
        rota: [
          [3.6, -0.5],
          [-4.91, -0.5],
        ],
      },
      { tipo: 'abajur', nome: 'Abajur', pos: [-4.62, 0.5, -2.75] },
      {
        tipo: 'tomada',
        nome: 'Tomada do quarto',
        pos: [-1.6, 0.35, -3.41],
        face: 'z+',
        rota: [
          [3.6, -2.7],
          [-1.6, -2.7],
        ],
      },
    ],
  },
  {
    id: 'cozinha',
    rotulo: 'Cozinha',
    nome: 'Tomadas da cozinha',
    cor: '#12b76a',
    disjuntor: '20 A',
    cabo: '2,5 mm²',
    bitola: 2.5,
    descricao:
      'Circuito só da cozinha, porque geladeira, micro-ondas e air fryer puxam muita corrente ao mesmo tempo.',
    pontos: [
      {
        tipo: 'tomada',
        nome: 'Tomada da bancada',
        pos: [4.91, 1.15, 0.5],
        face: 'x-',
        rota: [...PELO_CORREDOR, [4.91, -0.5]],
      },
      {
        tipo: 'tomada',
        nome: 'Tomada do micro-ondas',
        pos: [4.91, 1.15, 1.9],
        face: 'x-',
        rota: [...PELO_CORREDOR, [4.91, -0.5]],
      },
      {
        tipo: 'tomada',
        nome: 'Tomada da geladeira',
        pos: [4.91, 2.05, 3.05],
        face: 'x-',
        rota: [...PELO_CORREDOR, [4.91, -0.5]],
      },
    ],
  },
  {
    id: 'chuveiro',
    rotulo: 'Chuveiro',
    nome: 'Chuveiro',
    cor: '#ff4b3a',
    disjuntor: '40 A',
    cabo: '6 mm²',
    bitola: 6,
    descricao:
      'Um chuveiro de 7.500 W em 220 V pede um circuito só dele, com o cabo mais grosso da casa e disjuntor próprio.',
    pontos: [
      {
        tipo: 'chuveiro',
        nome: 'Chuveiro',
        pos: [0.55, 2.1, -3.41],
        face: 'z+',
        rota: [
          [3.6, -2.95],
          [0.55, -2.95],
        ],
      },
    ],
  },
  {
    id: 'ar',
    rotulo: 'Ar',
    nome: 'Ar-condicionado',
    cor: '#8b5cf6',
    disjuntor: '16 A',
    cabo: '2,5 mm²',
    bitola: 2.5,
    descricao:
      'O ar-condicionado do quarto também tem circuito exclusivo, para o compressor não derrubar o resto da casa quando liga.',
    pontos: [
      {
        tipo: 'ar',
        nome: 'Ar-condicionado do quarto',
        pos: [-4.92, 2.15, -1.6],
        face: 'x+',
        rota: [[3.6, -1.6]],
      },
    ],
  },
]

export const TODOS_OS_CIRCUITOS: CircuitoId[] = CIRCUITOS.map((c) => c.id)

/** Quantos pontos de cada tipo o circuito tem, em texto. Ex.: "5 lâmpadas e 3 interruptores". */
export function resumoDosPontos(circuito: Circuito): string {
  const nomes: Record<TipoPonto, [string, string]> = {
    lampada: ['lâmpada', 'lâmpadas'],
    interruptor: ['interruptor', 'interruptores'],
    tomada: ['tomada', 'tomadas'],
    chuveiro: ['chuveiro', 'chuveiros'],
    ar: ['aparelho', 'aparelhos'],
    abajur: ['abajur', 'abajures'],
  }
  const contagem = new Map<TipoPonto, number>()
  for (const p of circuito.pontos) contagem.set(p.tipo, (contagem.get(p.tipo) ?? 0) + 1)
  const partes = [...contagem].map(([tipo, n]) => `${n} ${nomes[tipo][n === 1 ? 0 : 1]}`)
  return new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(partes)
}
