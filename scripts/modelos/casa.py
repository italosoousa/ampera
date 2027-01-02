"""A casa da página inicial: ilha, jardim, paredes, esquadrias, móveis, telhado e os pontos elétricos.

As posições repetem as de src/casa/circuitos.ts e do cenário antigo, feito por código. O site pega
pelo nome o que precisa mexer:

  cenario          tudo o que fica parado
  paredes          o site troca o material por um translúcido e desenha as arestas
  telhado          sobe e some quando a casa abre
  copa_0 … copa_3  copas das árvores, que balançam
  nuvem_0 … 2      nuvens, que vão e voltam
  quadro           quadro de distribuição; os materiais chave_0 … chave_4 são as chaves dos circuitos
  ponto_<tipo>     um molde de cada ponto elétrico, na origem; o material "indicador" é o que acende
"""

import math

from comum import (
    Grupo,
    Peca,
    booleana,
    caixa,
    caixa_no_chao,
    cilindro,
    disco,
    esfera,
    extrusao,
    ico,
    mancha,
    material,
    placa,
    retangulo_arredondado,
    toro,
    torno,
    tubo,
)

ALTURA_PAREDE = 2.6
ESPESSURA = 0.14
GRAMA = -0.2  # altura do gramado


class Sorteio:
    """Números "ao acaso" que saem sempre iguais, para o modelo não mudar a cada geração."""

    def __init__(self, semente: int):
        self.s = semente

    def __call__(self) -> float:
        self.s = (self.s * 16807) % 2147483647
        return self.s / 2147483647

    def entre(self, a: float, b: float) -> float:
        return a + (b - a) * self()


def posto(peca: Peca, x: float, z: float, giro=0.0, y=0.0) -> Peca:
    """Gira a peça em volta do eixo vertical e a leva para o lugar."""
    return peca.girar('Y', giro).mover(x, y, z)


def materiais():
    m = {}

    def novo(nome, hexa, aspereza=0.8, **extra):
        m[nome] = material(nome, hexa, aspereza, **extra)

    # Terreno (os de nome "f_" ficam facetados no site, como o resto do jardim)
    novo('grama', 0x62CF5E, 0.95)
    novo('grama_clara_chao', 0x86E070, 1)
    novo('grama_escura_chao', 0x4FBB55, 1)
    novo('f_tufo', 0x4DBE57, 0.95)
    novo('f_terra', 0x9A6238, 0.95)
    novo('f_terra_escura', 0x7F4E2C, 0.95)
    novo('f_pedra', 0xE4E0D6, 0.95)
    novo('f_rocha', 0xA79F93, 0.95)
    novo('f_tronco', 0x8A5A36, 0.9)
    novo('f_copa_a', 0x2FAE5E, 0.9)
    novo('f_copa_b', 0x3FC46A, 0.9)
    novo('f_copa_c', 0x239A52, 0.9)
    novo('f_canteiro', 0x7A4A2B, 0.95)
    novo('f_caule', 0x2A9A4E, 0.9)
    for i, hexa in enumerate([0xFF4B3A, 0xFFC81A, 0xFF7AC0, 0xFFFFFF, 0x8B5CF6]):
        novo(f'f_petala_{i}', hexa, 0.9)
    novo('f_cerca', 0xFFFFFF, 0.7)
    novo('agua', 0x3AA8FF, 0.15, metal=0.1)
    novo('f_nuvem', 0xFFFFFF, 1)
    novo('luz_jardim', 0xFFF3C4, 0.4, emissao=0xFFC81A, forca=0.6)
    # Casa
    novo('laje', 0xFAF6EE, 0.9)
    novo('piso_sala_chao', 0xF0CF9F, 0.85)
    novo('junta_sala_chao', 0xDDB784, 0.9)
    novo('piso_cozinha_chao', 0xE4F0FB, 0.7)
    novo('junta_cozinha_chao', 0xC9DCEE, 0.8)
    novo('piso_quarto_chao', 0xF6DCC0, 0.85)
    novo('junta_quarto_chao', 0xE8C6A3, 0.9)
    novo('piso_banho_chao', 0xC9F0EA, 0.6)
    novo('junta_banho_chao', 0xA5DDD4, 0.8)
    novo('piso_corredor_chao', 0xE9ECF5, 0.8)
    novo('junta_corredor_chao', 0xD2D7E6, 0.8)
    novo('parede', 0xFFFFFF, 0.8, alfa=0.2)
    novo('vidro', 0x7FD0FF, 0.1, alfa=0.38)
    novo('moldura', 0xFFFFFF, 0.6)
    novo('amarelo', 0xFFC81A, 0.5)
    novo('amarelo_claro', 0xFFD95A, 0.6)
    novo('tinta', 0x0E1B4D, 0.5)
    novo('metal_escuro', 0x0E1B4D, 0.3, metal=0.6)
    novo('metal', 0xB9C2D0, 0.3, metal=0.85)
    novo('vaso', 0xFF7A4D, 0.8)
    novo('madeira', 0xB9773F, 0.75)
    novo('madeira_clara', 0xD39A5E, 0.75)
    novo('coral', 0xFF5A3C, 0.85)
    novo('coral_escuro', 0xE9472B, 0.85)
    novo('claro', 0xFDFDFD, 0.8)
    novo('azul', 0x1F6BFF, 0.85)
    novo('azul_claro', 0x5C93FF, 0.9)
    novo('tela', 0x0E1B4D, 0.15)
    novo('cooktop', 0x39435F, 0.25)
    novo('geladeira', 0xD9E2EE, 0.4, metal=0.25)
    novo('box_chao', 0x8FD9F0, 0.5)
    novo('espelho', 0xCFEAFF, 0.08, metal=0.9)
    # Telhado
    novo('telha', 0xFF5A3C, 0.75)
    novo('telha_escura', 0xE24A2E, 0.75)
    novo('empena', 0xFFFFFF, 0.85)
    # Pontos elétricos e quadro
    novo('branco', 0xFCFDFE, 0.55)
    novo('indicador', 0xCFD6DE, 0.45)
    novo('quadro_caixa', 0xF2F5F8, 0.6)
    for i in range(5):
        novo(f'chave_{i}', 0xCFD6DE, 0.45)
    return m


# ---------- Terreno ----------


def criar_ilha(g: Grupo, m):
    import bmesh

    raio_x, raio_z = 8.6, 7.1

    def anel(fracao, y, lados, agito=0.0, sorteio=None):
        pontos = []
        for j in range(lados):
            a = 2 * math.pi * j / lados
            contorno = 1 + 0.022 * math.sin(3 * a + 0.7) + 0.016 * math.sin(5 * a + 2.1)
            f = fracao * contorno
            dy = 0.0
            if sorteio:
                f *= 1 + (sorteio() - 0.5) * agito
                dy = (sorteio() - 0.5) * agito * 1.6
            pontos.append((raio_x * f * math.cos(a), y + dy, -raio_z * f * math.sin(a)))
        return pontos

    def casca(aneis, tampa_de_cima=False, tampa_de_baixo=False):
        bm = bmesh.new()
        linhas = [[bm.verts.new(p) for p in pontos] for pontos in aneis]
        for a, b in zip(linhas, linhas[1:]):
            n = len(a)
            for j in range(n):
                k = (j + 1) % n
                bm.faces.new((a[j], a[k], b[k], b[j]))
        if tampa_de_cima:
            bm.faces.new(linhas[0])
        if tampa_de_baixo:
            bm.faces.new(list(reversed(linhas[-1])))
        return Peca(bm)

    # Gramado: tampo plano com a borda arredondada
    borda = [(0.972, GRAMA), (0.991, GRAMA - 0.012), (1.0, GRAMA - 0.04), (1.0, GRAMA - 0.24)]
    g.add(casca([anel(f, y, 72) for f, y in borda], tampa_de_cima=True), m['grama'], vinco=50)

    # Torrão: a terra afina para baixo, em camadas irregulares, mais escuras no fundo
    sorteio = Sorteio(11)
    camadas = [(0.992, GRAMA - 0.2, 0.0), (0.955, -0.66, 0.05), (0.86, -0.95, 0.07), (0.66, -1.24, 0.1), (0.38, -1.46, 0.12), (0.12, -1.6, 0.1)]
    aneis = [anel(f, y, 36, agito, sorteio if agito else None) for f, y, agito in camadas]
    g.add(casca(aneis[:3]), m['f_terra'])
    g.add(casca(aneis[2:], tampa_de_baixo=True), m['f_terra_escura'])

    # Pedras presas no torrão
    sorteio = Sorteio(5)
    for i in range(9):
        a = 2 * math.pi * (i + sorteio() * 0.6) / 9
        f = sorteio.entre(0.8, 0.93)
        pedra = ico(sorteio.entre(0.28, 0.5), 1).sacudir(0.06, i + 1).escalar(1.2, 0.8, 1)
        g.add(pedra.mover(raio_x * f * math.cos(a), sorteio.entre(-0.95, -0.7), -raio_z * f * math.sin(a)), m['f_rocha'])

    # Manchas de grama mais clara e mais escura
    manchas = [
        (-6.4, 2.6, 1.3, True),
        (6.5, 1.2, 1.1, False),
        (3.4, 5.3, 1.2, True),
        (-3.2, 5.4, 0.9, False),
        (-2.5, -5.4, 1.2, True),
        (4.8, -5.2, 1.0, False),
        (7.1, -1.8, 0.8, True),
    ]
    for i, (x, z, raio, clara) in enumerate(manchas):
        peca = mancha(raio, 16, 0.14, i * 1.3).escalar(1, 1, 0.7).mover(x, GRAMA + 0.006, z)
        g.add(peca, m['grama_clara_chao' if clara else 'grama_escura_chao'])

    # Tufos de capim espalhados, fora da casa, do caminho e do lago
    sorteio = Sorteio(23)
    feitos = 0
    while feitos < 46:
        x, z = sorteio.entre(-8, 8), sorteio.entre(-6.6, 6.6)
        if (x / raio_x) ** 2 + (z / raio_z) ** 2 > 0.8:
            continue
        if abs(x) < 5.7 and abs(z) < 4.5:
            continue
        if abs(x - 0.85) < 0.9 and z > 0:
            continue
        if math.hypot((x + 6.6) / 1.3, (z - 0.1) / 1.8) < 1:
            continue
        for k in range(3):
            lamina = cilindro(0.035, 0.0, sorteio.entre(0.12, 0.22), 3)
            lamina.girar('Z', sorteio.entre(-0.35, 0.35)).girar('Y', sorteio() * 6.28)
            g.add(lamina.mover(x + (k - 1) * 0.05, GRAMA, z + sorteio.entre(-0.04, 0.04)), m['f_tufo'])
        feitos += 1


def criar_caminho(g: Grupo, m):
    # Degrau da entrada e capacho
    g.add(caixa(1.7, 0.12, 0.6, 0.02, 1).mover(0.85, -0.14, 3.98), m['laje'])
    g.add(placa(0.9, 0.42, 0.025, 0.04, 0.008, 3, 1).girar('X', -math.pi / 2).mover(0.85, -0.08, 4.0), m['coral'])
    g.add(placa(0.66, 0.2, 0.006, 0.02, 0, 3).girar('X', -math.pi / 2).mover(0.85, -0.054, 4.0), m['coral_escuro'])
    sorteio = Sorteio(3)
    for i, z in enumerate([4.68, 5.22, 5.76, 6.28]):
        raio = sorteio.entre(0.3, 0.36)
        pedra = torno([(0, 0), (raio, 0), (raio, 0.035), (raio * 0.86, 0.06), (0, 0.06)], 7)
        pedra.sacudir(0.018, i + 3).escalar(1.25, 1, 1)
        g.add(posto(pedra, 0.85 + (0.12 if i % 2 else -0.1), z, i * 0.9, GRAMA), m['f_pedra'])
    # Seixos ao lado do caminho
    for i in range(7):
        x = 0.85 + (1 if i % 2 else -1) * sorteio.entre(0.55, 0.8)
        seixo = ico(sorteio.entre(0.05, 0.09), 1).escalar(1.2, 0.55, 1)
        g.add(seixo.mover(x, GRAMA + 0.02, sorteio.entre(4.5, 6.4)), m['f_pedra'])


def copa(nome: str, x: float, z: float, escala: float, semente: int, m):
    """A copa é um nó à parte, apoiado no alto do tronco, para poder balançar."""
    g = Grupo(nome, (x, GRAMA + 1.45 * escala, z))
    sorteio = Sorteio(semente)
    bolas = [
        (0, 0.6, 0, 0.92),
        (0.58, 0.32, 0.18, 0.62),
        (-0.52, 0.36, -0.22, 0.66),
        (0.08, 1.2, -0.05, 0.6),
        (-0.12, 0.3, 0.56, 0.55),
        (0.2, 0.42, -0.6, 0.5),
        (-0.42, 0.98, 0.18, 0.42),
    ]
    tons = ['f_copa_a', 'f_copa_b', 'f_copa_c']
    for i, (bx, by, bz, raio) in enumerate(bolas):
        bola = ico(raio * sorteio.entre(0.92, 1.06), 2).sacudir(raio * 0.07, semente * 10 + i)
        bola.escalar(1, 0.9, 1).girar('Y', sorteio() * 6.28).mover(bx, by, bz)
        bola.escalar(escala).mover(x, GRAMA + 1.45 * escala, z)
        g.add(bola, m[tons[(i + semente) % 3]])
    return g.criar(ponderar=False)


def criar_arvore(g: Grupo, x: float, z: float, escala: float, semente: int, m):
    sorteio = Sorteio(semente)
    inclinacao = sorteio.entre(-0.08, 0.08)
    caminho = [(0, -0.05, 0), (0.01, 0.12, 0), (inclinacao * 0.5, 0.7, 0.02), (inclinacao, 1.3, 0), (inclinacao, 1.75, 0)]
    grossura = lambda t: 0.27 - 0.2 * t**0.45 + 0.03 * t
    tronco = tubo(caminho, grossura, 7).sacudir(0.012, semente)
    # Dois galhos que entram na copa
    galho_a = tubo([(inclinacao, 1.05, 0), (0.28, 1.45, 0.08), (0.5, 1.85, 0.12)], lambda t: 0.075 - 0.03 * t, 5)
    galho_b = tubo([(inclinacao, 1.2, 0), (-0.25, 1.55, -0.1), (-0.42, 1.95, -0.18)], lambda t: 0.07 - 0.03 * t, 5)
    for peca in (tronco, galho_a, galho_b):
        g.add(peca.girar('Y', sorteio() * 6.28).escalar(escala).mover(x, GRAMA, z), m['f_tronco'])


def criar_arbusto(g: Grupo, x: float, z: float, raio: float, i: int, m):
    tons = ['f_copa_a', 'f_copa_b', 'f_copa_c']
    base = GRAMA + raio * 0.5
    g.add(ico(raio, 2).sacudir(raio * 0.08, i + 40).escalar(1, 0.8, 1).mover(x, base, z), m[tons[i % 3]])
    g.add(ico(raio * 0.62, 2).sacudir(raio * 0.06, i + 50).escalar(1, 0.8, 1).mover(x + raio * 0.7, base - raio * 0.12, z + raio * 0.25), m[tons[(i + 1) % 3]])
    g.add(ico(raio * 0.5, 1).sacudir(raio * 0.05, i + 60).mover(x - raio * 0.55, base - raio * 0.1, z - raio * 0.35), m[tons[(i + 2) % 3]])


def criar_canteiro(g: Grupo, x1: float, x2: float, z: float, quantas: int, sorteio: Sorteio, m):
    largura = x2 - x1 + 0.3
    terra = torno([(0, 0), (0.5, 0), (0.5, 0.05), (0.42, 0.1), (0, 0.11)], 14).sacudir(0.012, int(x1 * 10))
    g.add(terra.escalar(largura, 1, 0.66).mover((x1 + x2) / 2, GRAMA - 0.01, z), m['f_canteiro'])
    for i in range(quantas):
        x = x1 + ((x2 - x1) * (i + 0.5)) / quantas + (sorteio() - 0.5) * 0.12
        fz = z + (sorteio() - 0.5) * 0.3
        altura = 0.24 + sorteio() * 0.14
        topo = GRAMA + 0.08 + altura
        g.add(cilindro(0.016, 0.012, altura, 4).mover(x, GRAMA + 0.08, fz), m['f_caule'])
        folha = ico(1, 1).escalar(0.07, 0.012, 0.03).girar('Z', 0.5).mover(x + 0.05, GRAMA + 0.08 + altura * 0.45, fz)
        g.add(folha, m['f_caule'])
        # Cinco pétalas em volta do miolo
        giro = sorteio() * 6.28
        for p in range(5):
            a = giro + p * 2 * math.pi / 5
            petala = ico(1, 1).escalar(0.05, 0.022, 0.034).girar('Y', -a)
            g.add(petala.mover(x + math.cos(a) * 0.055, topo, fz + math.sin(a) * 0.055), m[f'f_petala_{i % 5}'])
        g.add(ico(0.034, 1).mover(x, topo + 0.012, fz), m['f_petala_1' if i % 5 != 1 else 'f_petala_3'])


def criar_cerca(g: Grupo, x1: float, z1: float, x2: float, z2: float, m):
    comprimento = math.hypot(x2 - x1, z2 - z1)
    giro = -math.atan2(z2 - z1, x2 - x1)
    quantas = round(comprimento / 0.3)
    trecho = Peca()
    for i in range(quantas + 1):
        x = comprimento * i / quantas
        if i % 6 == 0:
            # Mourão, mais grosso e com uma bola no topo
            trecho.juntar(caixa(0.11, 0.74, 0.11).mover(x, 0.37, 0))
            trecho.juntar(ico(0.075, 1).mover(x, 0.8, 0))
        else:
            ripa = extrusao([(-0.045, 0), (0.045, 0), (0.045, 0.52), (0, 0.62), (-0.045, 0.52)], -0.022, 0.022)
            trecho.juntar(ripa.mover(x, 0, 0))
    for y in (0.18, 0.44):
        trecho.juntar(caixa(comprimento, 0.055, 0.03).mover(comprimento / 2, y, -0.03))
    g.add(trecho.girar('Y', giro).mover(x1, GRAMA, z1), m['f_cerca'])


def criar_lago(g: Grupo, m):
    cx, cz = -6.6, 0.1
    # Margem de terra mais escura, um pouco maior que a água
    g.add(mancha(1.0, 20, 0.05, 1.7).escalar(1.08, 1, 1.5).mover(cx, GRAMA + 0.004, cz), m['f_canteiro'])
    agua = disco(1.0, 28).escalar(0.95, 1, 1.35).mover(cx, GRAMA + 0.012, cz)
    g.add(agua, m['agua'])
    sorteio = Sorteio(17)
    for i in range(12):
        a = (i / 12) * math.pi * 2 + sorteio.entre(-0.1, 0.1)
        raio = 0.14 + (i % 3) * 0.045
        pedra = ico(raio, 1).sacudir(raio * 0.16, i + 70).escalar(1.15, 0.7, 1)
        g.add(pedra.mover(cx + math.cos(a) * 1.02, GRAMA + 0.03, cz + math.sin(a) * 1.42), m['f_pedra'])
    # Vitórias-régias e uma flor
    for i, (dx, dz, raio) in enumerate([(-0.2, 0.5, 0.2), (0.3, -0.35, 0.16), (-0.35, -0.7, 0.13)]):
        folha = torno([(0, 0), (raio, 0), (raio * 0.96, 0.012), (0, 0.014)], 9)
        g.add(posto(folha, cx + dx, cz + dz, i * 1.1, GRAMA + 0.014), m['f_copa_b'])
    g.add(ico(0.055, 1).escalar(1, 0.7, 1).mover(cx - 0.2, GRAMA + 0.05, cz + 0.5), m['f_petala_2'])
    # Taboas num canto
    for i, (dx, dz, altura) in enumerate([(0.62, 0.95, 0.62), (0.72, 0.8, 0.5), (0.55, 1.08, 0.44)]):
        g.add(cilindro(0.014, 0.01, altura, 4).mover(cx + dx, GRAMA, cz + dz), m['f_caule'])
        g.add(cilindro(0.028, 0.028, 0.13, 6).mover(cx + dx, GRAMA + altura - 0.06, cz + dz), m['f_tronco'])


def criar_correio_e_poste(g: Grupo, m):
    # Caixa de correio: poste, caixa de tampo curvo e bandeirinha
    g.add(caixa(0.07, 0.95, 0.07).mover(2.0, GRAMA + 0.475, 6.0), m['f_cerca'])
    arco = [(-0.14, -0.12), (0.14, -0.12), (0.14, 0.04)]
    arco += [(0.14 * math.cos(a), 0.04 + 0.12 * math.sin(a)) for a in [math.radians(g_) for g_ in (30, 60, 90, 120, 150)]]
    arco += [(-0.14, 0.04)]
    g.add(extrusao(arco, -0.23, 0.23).chanfrar(0.012, 1, 60).girar('Y', math.pi / 2).mover(2.0, 0.88, 6.0), m['coral'])
    g.add(caixa(0.012, 0.2, 0.03).mover(2.16, 0.98, 6.12), m['amarelo'])
    g.add(caixa(0.012, 0.09, 0.12).mover(2.16, 1.06, 6.075), m['amarelo'])

    # Poste do jardim: base, haste e lanterna acesa
    x, z = -0.5, 5.6
    haste = torno(
        [(0, 0), (0.13, 0), (0.13, 0.05), (0.075, 0.1), (0.055, 0.2), (0.042, 1.4), (0.07, 1.44), (0.07, 1.48), (0, 1.48)],
        10,
    )
    g.add(haste.mover(x, GRAMA, z), m['tinta'])
    g.add(esfera(0.17, 14, 9).mover(x, 1.6 - 0.02, z), m['luz_jardim'])
    chapeu = torno([(0, 1.86), (0.05, 1.84), (0.2, 1.73), (0.2, 1.71), (0, 1.71)], 10)
    g.add(chapeu.mover(x, 0, z), m['tinta'])


def nuvem(nome: str, x: float, y: float, z: float, escala: float, semente: int, m):
    g = Grupo(nome, (x, y, z))
    gomos = [
        (0, 0, 0, 0.72),
        (0.82, -0.1, 0.1, 0.54),
        (-0.8, -0.12, -0.05, 0.52),
        (0.32, 0.36, -0.1, 0.5),
        (-0.3, 0.22, 0.25, 0.42),
        (1.35, -0.2, -0.05, 0.3),
    ]
    for i, (gx, gy, gz, raio) in enumerate(gomos):
        gomo = ico(raio, 2).sacudir(raio * 0.05, semente * 7 + i).mover(gx, gy, gz)
        g.add(gomo.escalar(escala, escala * 0.7, escala).mover(x, y, z), m['f_nuvem'])
    return g.criar(ponderar=False)


# ---------- Casa: piso, paredes e esquadrias ----------


def criar_pisos(g: Grupo, m):
    g.add(caixa(10.5, 0.2, 7.5, 0.025, 1).mover(0, -0.1, 0), m['laje'], vinco=30)

    def piso(nome, x1, z1, x2, z2, passo=None, ao_longo_de_x=False):
        largura, fundo = x2 - x1 - 0.14, z2 - z1 - 0.14
        cx, cz = (x1 + x2) / 2, (z1 + z2) / 2
        g.add(caixa(largura, 0.02, fundo).mover(cx, 0.005, cz), m[f'piso_{nome}_chao'])
        if not passo:
            return
        junta = m[f'junta_{nome}_chao']
        y = 0.0215
        # Tábuas corridas: só juntas num sentido. Cerâmica: juntas nos dois.
        quantas = int(fundo / passo)
        for i in range(1, quantas + 1):
            z = z1 + 0.07 + fundo * i / (quantas + 1)
            g.add(caixa(largura, 0.002, 0.014).mover(cx, y, z), junta)
        if not ao_longo_de_x:
            quantas = int(largura / passo)
            for i in range(1, quantas + 1):
                x = x1 + 0.07 + largura * i / (quantas + 1)
                g.add(caixa(0.014, 0.002, fundo).mover(x, y, cz), junta)

    piso('sala', -5, -0.5, 0.95, 3.5, 0.28, True)
    piso('cozinha', 0.95, -0.5, 5, 3.5, 0.62)
    piso('quarto', -5, -3.5, 0, -0.5, 0.28, True)
    piso('banho', 0, -3.5, 2.2, -0.5, 0.42)
    piso('corredor', 2.2, -3.5, 5, -0.5, 0.62)

    def tapete(x, z, largura, fundo, base, miolo):
        g.add(placa(largura, fundo, 0.03, 0.07, 0.012, 4, 1).girar('X', -math.pi / 2).mover(x, 0.015, z), m[base])
        g.add(placa(largura - 0.3, fundo - 0.3, 0.004, 0.04, 0, 3).girar('X', -math.pi / 2).mover(x, 0.046, z), m[miolo])

    tapete(-3.4, 1.8, 1.5, 2.4, 'azul', 'azul_claro')
    tapete(-2.6, -2.2, 1.2, 0.8, 'amarelo', 'amarelo_claro')


# Vãos: (x ou z do centro, largura). As portas têm 2,1 m de altura; as janelas vão de 1,05 a 2,05 m.
JANELAS = [
    # x, z, largura, giro (para onde aponta o lado de fora)
    (-3.2, 3.5, 1.6, 0.0),
    (3.3, 3.5, 1.4, 0.0),
    (-2.6, -3.5, 1.4, math.pi),
    (5.0, -1.9, 1.2, math.pi / 2),
]
PORTA_DA_FRENTE = (0.85, 3.5, 0.96)
PORTAS_INTERNAS = [(-1.5, -0.5, 0.8), (0.95, -0.5, 0.8)]
ALTURA_PORTA = 2.1


def criar_paredes(m):
    g = Grupo('paredes')
    e = ESPESSURA

    def trecho(x1, z1, x2, z2):
        ao_longo_de_x = z1 == z2
        comprimento = (abs(x2 - x1) if ao_longo_de_x else abs(z2 - z1)) + e
        peca = caixa(comprimento if ao_longo_de_x else e, ALTURA_PAREDE, e if ao_longo_de_x else comprimento)
        return peca.mover((x1 + x2) / 2, ALTURA_PAREDE / 2, (z1 + z2) / 2)

    trechos = [
        trecho(-5, -3.5, 5, -3.5),
        trecho(-5, 3.5, 5, 3.5),
        trecho(-5, -3.5, -5, 3.5),
        trecho(5, -3.5, 5, 3.5),
        trecho(-5, -0.5, 2.4, -0.5),
        trecho(4.3, -0.5, 5, -0.5),
        trecho(0, -3.5, 0, -0.5),
        trecho(2.2, -3.5, 2.2, -0.5),
    ]
    solido = booleana(trechos[0], trechos[1:], 'UNION')

    vaos = []
    for x, z, largura, giro in JANELAS:
        vao = caixa(largura, 1.0, e * 3)
        vaos.append(posto(vao, x, z, giro, 1.55))
    for x, z, largura in [PORTA_DA_FRENTE, *PORTAS_INTERNAS]:
        vaos.append(caixa(largura, ALTURA_PORTA + 0.2, e * 3).mover(x, ALTURA_PORTA / 2 - 0.1, z))
    solido = booleana(solido, vaos, 'DIFFERENCE')
    g.add(solido, m['parede'], vinco=30)
    return g.criar(ponderar=False)


def criar_esquadrias(g: Grupo, m):
    e = ESPESSURA
    for x, z, largura, giro in JANELAS:
        pecas = []
        fundo = e + 0.05
        # Marco em volta do vão
        pecas.append((caixa(largura + 0.1, 0.06, fundo, 0.012, 1).mover(0, 0.53, 0), 'moldura'))
        pecas.append((caixa(largura + 0.1, 0.06, fundo, 0.012, 1).mover(0, -0.53, 0), 'moldura'))
        for lado in (-1, 1):
            pecas.append((caixa(0.06, 1.0, fundo, 0.012, 1).mover(lado * (largura / 2 + 0.02), 0, 0), 'moldura'))
        # Peitoril do lado de fora
        pecas.append((caixa(largura + 0.24, 0.045, 0.16, 0.012, 1).mover(0, -0.575, e / 2 + 0.06), 'moldura'))
        # Duas folhas de correr, uma um pouco à frente da outra
        for lado in (-1, 1):
            cx, cz = lado * largura / 4, lado * 0.018
            folha_l = largura / 2 + 0.02
            for dy in (-0.47, 0.47):
                pecas.append((caixa(folha_l, 0.045, 0.03).mover(cx, dy, cz), 'moldura'))
            for dx in (-folha_l / 2 + 0.02, folha_l / 2 - 0.02):
                pecas.append((caixa(0.04, 0.94, 0.03).mover(cx + dx, 0, cz), 'moldura'))
            pecas.append((caixa(folha_l - 0.06, 0.9, 0.012).mover(cx, 0, cz), 'vidro'))
        for peca, nome in pecas:
            g.add(posto(peca, x, z, giro, 1.55), m[nome])

    # Batentes das portas
    def batente(x, z, largura, fundo=e + 0.04):
        for lado in (-1, 1):
            g.add(caixa(0.05, ALTURA_PORTA, fundo, 0.01, 1).mover(x + lado * (largura / 2 - 0.02), ALTURA_PORTA / 2, z), m['moldura'])
        g.add(caixa(largura + 0.01, 0.05, fundo, 0.01, 1).mover(x, ALTURA_PORTA - 0.02, z), m['moldura'])

    batente(*PORTA_DA_FRENTE)
    for porta in PORTAS_INTERNAS:
        batente(*porta)

    # Porta da frente, aberta para dentro, presa pela dobradiça da esquerda
    x, z, largura = PORTA_DA_FRENTE
    l = largura - 0.1
    folha = Grupo('folha')
    partes = [
        (caixa(l, 2.04, 0.05, 0.012, 1).mover(l / 2, 1.03, 0), 'amarelo'),
        (caixa(0.05, 0.14, 0.012).mover(l - 0.1, 1.02, 0.032), 'metal_escuro'),
        (caixa(0.05, 0.14, 0.012).mover(l - 0.1, 1.02, -0.032), 'metal_escuro'),
    ]
    for lado in (-1, 1):
        # Almofadas em relevo e maçaneta, nos dois lados
        partes.append((caixa(l - 0.26, 0.62, 0.016, 0.006, 1).mover(l / 2, 0.5, lado * 0.028), 'amarelo_claro'))
        partes.append((caixa(l - 0.26, 0.86, 0.016, 0.006, 1).mover(l / 2, 1.45, lado * 0.028), 'amarelo_claro'))
        alavanca = tubo([(l - 0.1, 1.04, lado * 0.03), (l - 0.1, 1.04, lado * 0.075), (l - 0.24, 1.04, lado * 0.075)], 0.013, 6)
        partes.append((alavanca, 'metal_escuro'))
    for peca, nome in partes:
        g.add(posto(peca, x - largura / 2 + 0.05, z - 0.04, 1.42), m[nome])


# ---------- Móveis ----------


def criar_sala(g: Grupo, m):
    def sofa():
        pecas = []
        largura, fundo = 2.1, 0.95
        for dx in (-largura / 2 + 0.12, largura / 2 - 0.12):
            for dz in (-fundo / 2 + 0.1, fundo / 2 - 0.1):
                pecas.append((cilindro(0.03, 0.04, 0.09, 8).mover(dx, 0, dz), 'madeira'))
        pecas.append((caixa(largura - 0.1, 0.2, fundo - 0.06, 0.04).mover(0, 0.19, 0), 'coral_escuro'))
        # Braços e encosto
        for lado in (-1, 1):
            pecas.append((caixa(0.22, 0.52, fundo, 0.09, 3).mover(lado * (largura / 2 - 0.11), 0.35, 0), 'coral'))
        pecas.append((caixa(largura - 0.3, 0.62, 0.24, 0.09, 3).mover(0, 0.48, -fundo / 2 + 0.12), 'coral'))
        # Almofadas do assento e do encosto
        assento = (largura - 0.46) / 2
        for lado in (-1, 1):
            pecas.append((caixa(assento - 0.02, 0.17, 0.66, 0.06, 3).mover(lado * assento / 2, 0.37, 0.1), 'coral'))
            encosto = caixa(assento - 0.04, 0.42, 0.18, 0.07, 3).girar('X', -0.16)
            pecas.append((encosto.mover(lado * assento / 2, 0.66, -0.2), 'coral'))
        pecas.append((caixa(0.38, 0.38, 0.13, 0.055, 3).girar('X', -0.35).girar('Y', 0.25).mover(-0.6, 0.62, 0.02), 'amarelo'))
        pecas.append((caixa(0.36, 0.36, 0.13, 0.055, 3).girar('X', -0.3).girar('Y', -0.3).mover(0.62, 0.61, 0.02), 'claro'))
        return pecas

    for peca, nome in sofa():
        g.add(posto(peca, -2.28, 1.8, -math.pi / 2), m[nome])

    # Rack com gavetas e pés, de frente para o sofá
    rack = [
        (caixa(0.42, 0.36, 1.7, 0.02, 1).mover(0, 0.32, 0), 'madeira'),
        (caixa(0.44, 0.03, 1.74, 0.01, 1).mover(0, 0.515, 0), 'madeira_clara'),
    ]
    for dz in (-0.56, 0, 0.56):
        rack.append((caixa(0.02, 0.27, 0.52, 0.008, 1).mover(0.215, 0.32, dz), 'madeira_clara'))
        rack.append((caixa(0.02, 0.025, 0.16).mover(0.235, 0.37, dz), 'metal_escuro'))
    for dx in (-0.15, 0.15):
        for dz in (-0.75, 0.75):
            rack.append((cilindro(0.018, 0.028, 0.15, 6).mover(dx, 0, dz), 'tinta'))
    for peca, nome in rack:
        g.add(peca.mover(-4.7, 0, 1.8), m[nome])
    # TV: tela fina com moldura e pé
    g.add(caixa(0.05, 0.66, 1.16, 0.012, 1).mover(-4.72, 0.93, 1.8), m['tinta'])
    g.add(caixa(0.008, 0.6, 1.1).mover(-4.692, 0.935, 1.8), m['tela'])
    g.add(caixa(0.04, 0.09, 0.1).mover(-4.72, 0.57, 1.8), m['tinta'])
    g.add(caixa(0.2, 0.018, 0.5, 0.006, 1).mover(-4.7, 0.539, 1.8), m['tinta'])

    # Mesa de centro redonda, de três pés, com um vaso e livros
    g.add(cilindro(0.38, 0.38, 0.04, 28, 0.012, 1).mover(-3.5, 0.3, 1.8), m['madeira'])
    for i in range(3):
        a = i * 2 * math.pi / 3 + 0.4
        pe = tubo([(math.cos(a) * 0.3, 0, math.sin(a) * 0.3), (math.cos(a) * 0.2, 0.3, math.sin(a) * 0.2)], 0.02, 6)
        g.add(pe.mover(-3.5, 0, 1.8), m['madeira_clara'])
    g.add(caixa(0.2, 0.03, 0.28, 0.006, 1).girar('Y', 0.3).mover(-3.42, 0.355, 1.68), m['azul'])
    g.add(caixa(0.18, 0.025, 0.26, 0.006, 1).girar('Y', 0.1).mover(-3.42, 0.383, 1.68), m['claro'])
    vasinho = torno([(0, 0), (0.045, 0), (0.07, 0.06), (0.05, 0.13), (0.03, 0.16), (0.04, 0.18), (0, 0.18)], 12)
    g.add(vasinho.mover(-3.6, 0.34, 1.92), m['vaso'])


def criar_cozinha(g: Grupo, m):
    x, z1, z2 = 4.63, -0.2, 2.4
    meio = (z1 + z2) / 2
    comprimento = z2 - z1
    # Armário com rodapé recuado, portas e puxadores
    g.add(caixa(0.5, 0.1, comprimento - 0.04).mover(x + 0.04, 0.05, meio), m['tinta'])
    g.add(caixa(0.6, 0.74, comprimento, 0.012, 1).mover(x, 0.47, meio), m['claro'])
    portas = 4
    for i in range(portas):
        z = z1 + comprimento * (i + 0.5) / portas
        g.add(caixa(0.02, 0.68, comprimento / portas - 0.03, 0.008, 1).mover(x - 0.305, 0.47, z), m['claro'])
        g.add(caixa(0.025, 0.022, 0.2).mover(x - 0.325, 0.74, z), m['metal'])
    # Tampo com a cuba escavada
    tampo = caixa(0.66, 0.05, comprimento + 0.06, 0.012, 1).mover(x - 0.01, 0.865, meio)
    cuba_z = 1.55
    tampo = booleana(tampo, [caixa(0.36, 0.2, 0.5).mover(x, 0.87, cuba_z)])
    g.add(tampo, m['tinta'])
    cuba = booleana(caixa(0.4, 0.16, 0.54).mover(x, 0.805, cuba_z), [caixa(0.34, 0.16, 0.48, 0.03, 2).mover(x, 0.83, cuba_z)])
    g.add(cuba, m['metal'])
    torneira = tubo([(x + 0.22, 0.89, cuba_z), (x + 0.22, 1.12, cuba_z), (x + 0.17, 1.18, cuba_z), (x + 0.06, 1.18, cuba_z), (x + 0.03, 1.13, cuba_z)], 0.016, 8)
    g.add(torneira, m['metal'])
    g.add(cilindro(0.03, 0.025, 0.03, 10).mover(x + 0.22, 0.89, cuba_z), m['metal'])
    # Fogão de mesa: vidro preto e quatro bocas
    fz = 0.45
    g.add(caixa(0.5, 0.016, 0.56, 0.006, 1).mover(x - 0.02, 0.898, fz), m['cooktop'])
    for dx in (-0.12, 0.12):
        for dz in (-0.14, 0.14):
            g.add(toro(0.07, 0.01, 14, 5).mover(x - 0.02 + dx, 0.912, fz + dz), m['metal'])
            g.add(cilindro(0.035, 0.03, 0.012, 10).mover(x - 0.02 + dx, 0.906, fz + dz), m['tinta'])
    # Tábua e fruteira no canto da bancada
    g.add(caixa(0.26, 0.018, 0.36, 0.006, 1).girar('Y', 0.1).mover(x, 0.9, -0.02 + 1.05), m['madeira_clara'])
    tigela = torno([(0, 0), (0.06, 0), (0.12, 0.07), (0.11, 0.07), (0.055, 0.015), (0, 0.015)], 14)
    g.add(tigela.mover(x + 0.05, 0.89, 2.18), m['claro'])
    for i, (dx, dz, nome) in enumerate([(0.02, 0, 'coral'), (-0.03, 0.03, 'amarelo'), (-0.01, -0.04, 'f_copa_b')]):
        g.add(ico(0.04, 1).mover(x + 0.05 + dx, 0.95, 2.18 + dz), m[nome])

    # Geladeira de duas portas
    gx, gz = 4.58, 3.05
    g.add(caixa(0.62, 1.78, 0.7, 0.03).mover(gx + 0.04, 0.91, gz), m['geladeira'])
    g.add(caixa(0.06, 0.58, 0.68, 0.02).mover(gx - 0.3, 1.5, gz), m['geladeira'])
    g.add(caixa(0.06, 1.14, 0.68, 0.02).mover(gx - 0.3, 0.61, gz), m['geladeira'])
    g.add(caixa(0.025, 0.3, 0.03, 0.008, 1).mover(gx - 0.345, 1.4, gz - 0.26), m['metal'])
    g.add(caixa(0.025, 0.5, 0.03, 0.008, 1).mover(gx - 0.345, 0.85, gz - 0.26), m['metal'])

    # Mesa de jantar com quatro cadeiras, debaixo da lâmpada da cozinha
    mx, mz = 2.55, 1.5
    g.add(caixa(1.4, 0.05, 0.8, 0.02).mover(mx, 0.715, mz), m['madeira'])
    g.add(caixa(1.2, 0.06, 0.6).mover(mx, 0.66, mz), m['madeira'])
    for dx in (-0.6, 0.6):
        for dz in (-0.3, 0.3):
            g.add(cilindro(0.022, 0.034, 0.69, 8).mover(mx + dx, 0, mz + dz), m['madeira'])
    vaso = torno([(0, 0), (0.05, 0), (0.065, 0.08), (0.04, 0.15), (0.05, 0.17), (0, 0.17)], 12)
    g.add(vaso.mover(mx, 0.74, mz), m['azul'])
    for i in range(5):
        a = i * 1.26
        g.add(ico(1, 1).escalar(0.03, 0.09, 0.03).girar('Z', 0.35).girar('Y', a).mover(mx + math.cos(a) * 0.03, 1.0, mz - math.sin(a) * 0.03), m['f_copa_a'])

    def cadeira():
        pecas = [(caixa(0.4, 0.045, 0.4, 0.02).mover(0, 0.44, 0), 'azul')]
        for dx in (-0.16, 0.16):
            pecas.append((cilindro(0.016, 0.022, 0.43, 6).mover(dx, 0, 0.16), 'madeira_clara'))
            costas = tubo([(dx, 0, -0.17), (dx, 0.45, -0.17), (dx, 0.86, -0.22)], 0.02, 6)
            pecas.append((costas, 'madeira_clara'))
        pecas.append((caixa(0.38, 0.2, 0.03, 0.014, 2).girar('X', -0.12).mover(0, 0.74, -0.205), 'azul'))
        return pecas

    for dx, dz, giro in [(-0.35, -0.62, 0), (0.35, -0.62, 0), (-0.35, 0.62, math.pi), (0.35, 0.62, math.pi)]:
        for peca, nome in cadeira():
            g.add(posto(peca, mx + dx, mz + dz, giro), m[nome])


def criar_quarto(g: Grupo, m):
    cx, cz = -3.9, -1.6
    # Estrado de madeira com pés, colchão, colcha dobrada e travesseiros
    g.add(caixa(2.02, 0.14, 1.54, 0.02, 1).mover(cx, 0.17, cz), m['madeira'])
    for dx in (-0.9, 0.9):
        for dz in (-0.66, 0.66):
            g.add(cilindro(0.03, 0.04, 0.1, 8).mover(cx + dx, 0, cz + dz), m['madeira'])
    g.add(caixa(1.96, 0.22, 1.48, 0.07, 3).mover(cx, 0.34, cz), m['claro'])
    g.add(caixa(1.36, 0.2, 1.56, 0.07, 3).mover(cx + 0.34, 0.375, cz), m['azul'])
    g.add(caixa(0.26, 0.05, 1.57, 0.02, 2).mover(cx - 0.3, 0.468, cz), m['claro'])
    for dz, giro in ((-0.36, 0.06), (0.36, -0.05)):
        travesseiro = caixa(0.4, 0.13, 0.58, 0.06, 3).girar('Z', 0.12).girar('Y', giro)
        g.add(travesseiro.mover(cx - 0.68, 0.5, cz + dz), m['claro'])
    g.add(caixa(0.5, 0.045, 0.5, 0.02, 2).girar('Y', 0.35).mover(cx + 0.55, 0.49, cz + 0.25), m['amarelo'])
    # Cabeceira estofada
    g.add(caixa(0.1, 0.98, 1.66, 0.04, 2).mover(-4.88, 0.5, cz), m['madeira'])
    g.add(caixa(0.05, 0.42, 1.44, 0.025, 2).mover(-4.82, 0.72, cz), m['madeira_clara'])
    # Criado-mudo com gaveta e pés (o abajur fica em cima dele)
    nx, nz = -4.68, -2.75
    g.add(caixa(0.5, 0.38, 0.5, 0.02, 1).mover(nx, 0.31, nz), m['madeira'])
    g.add(caixa(0.02, 0.14, 0.42, 0.008, 1).mover(nx + 0.255, 0.39, nz), m['madeira_clara'])
    g.add(caixa(0.02, 0.14, 0.42, 0.008, 1).mover(nx + 0.255, 0.22, nz), m['madeira_clara'])
    for dy in (0.39, 0.22):
        g.add(esfera(0.02, 8, 5).mover(nx + 0.275, dy, nz), m['metal_escuro'])
    for dx in (-0.2, 0.2):
        for dz in (-0.2, 0.2):
            g.add(cilindro(0.015, 0.024, 0.12, 6).mover(nx + dx, 0, nz + dz), m['tinta'])
    # Guarda-roupa de três portas, encostado na parede do banheiro
    gx, gz = -0.4, -1.5
    g.add(caixa(0.55, 1.86, 1.3, 0.015, 1).mover(gx, 0.97, gz), m['madeira'])
    g.add(caixa(0.5, 0.05, 1.26).mover(gx + 0.02, 0.025, gz), m['tinta'])
    for i in range(3):
        z = gz - 0.65 + 1.3 * (i + 0.5) / 3
        g.add(caixa(0.02, 1.78, 1.3 / 3 - 0.02, 0.008, 1).mover(gx - 0.282, 0.97, z), m['madeira_clara'])
        lado = 0.14 if i == 0 else -0.14
        g.add(caixa(0.022, 0.22, 0.02).mover(gx - 0.3, 1.0, z + lado), m['metal_escuro'])


def criar_banheiro(g: Grupo, m):
    # Box: base com borda, piso azul, ralo e dois vidros
    bx, bz = 0.55, -2.95
    g.add(caixa(0.94, 0.07, 0.94, 0.015, 1).mover(bx, 0.045, bz), m['claro'])
    g.add(caixa(0.82, 0.01, 0.82).mover(bx, 0.082, bz), m['box_chao'])
    g.add(cilindro(0.045, 0.045, 0.006, 10).mover(bx, 0.087, bz), m['metal'])
    g.add(caixa(0.014, 1.86, 0.9).mover(bx + 0.46, 1.01, bz), m['vidro'])
    g.add(caixa(0.9, 1.86, 0.014).mover(bx, 1.01, bz + 0.46), m['vidro'])
    g.add(caixa(0.03, 0.03, 0.94).mover(bx + 0.46, 1.95, bz), m['metal'])
    g.add(caixa(0.94, 0.03, 0.03).mover(bx, 1.95, bz + 0.46), m['metal'])
    g.add(caixa(0.03, 1.9, 0.03).mover(bx + 0.46, 1.0, bz + 0.46), m['metal'])
    g.add(caixa(0.02, 0.2, 0.02).mover(bx + 0.1, 1.05, bz + 0.48), m['metal'])

    # Gabinete com cuba de apoio, torneira e espelho
    px, pz = 1.8, -3.2
    g.add(caixa(0.6, 0.5, 0.42, 0.015, 1).mover(px, 0.5, pz), m['madeira'])
    g.add(caixa(0.62, 0.04, 0.45, 0.012, 1).mover(px, 0.77, pz), m['claro'])
    for dx in (-0.145, 0.145):
        g.add(caixa(0.27, 0.42, 0.02, 0.008, 1).mover(px + dx, 0.5, pz + 0.215), m['madeira_clara'])
        g.add(esfera(0.018, 8, 5).mover(px + dx * 0.25, 0.6, pz + 0.235), m['metal_escuro'])
    cuba = torno([(0, 0), (0.1, 0), (0.17, 0.1), (0.175, 0.11), (0.16, 0.11), (0.09, 0.025), (0, 0.025)], 18)
    g.add(cuba.mover(px, 0.79, pz + 0.02), m['claro'])
    torneira = tubo([(px, 0.79, pz - 0.16), (px, 0.98, pz - 0.16), (px, 1.02, pz - 0.12), (px, 1.0, pz - 0.05)], 0.014, 8)
    g.add(torneira, m['metal'])
    g.add(placa(0.5, 0.66, 0.02, 0.06, 0.006, 4, 1).mover(px, 1.5, -3.43), m['claro'])
    g.add(placa(0.44, 0.6, 0.006, 0.045, 0, 4).mover(px, 1.5, -3.408), m['espelho'])

    # Vaso sanitário: caixa acoplada na parede e bacia ovalada
    def vaso():
        pecas = []
        bacia = torno(
            [(0, 0), (0.11, 0), (0.12, 0.04), (0.1, 0.16), (0.15, 0.3), (0.19, 0.38), (0.19, 0.4), (0.14, 0.4), (0.11, 0.3), (0, 0.28)],
            18,
        )
        pecas.append((bacia.escalar(0.95, 1, 1.3).mover(0, 0, 0.06), 'claro'))
        assento = toro(0.15, 0.028, 20, 6).escalar(0.95, 0.5, 1.3)
        pecas.append((assento.mover(0, 0.41, 0.06), 'claro'))
        tampa = torno([(0, 0), (0.17, 0), (0.17, 0.012), (0.15, 0.022), (0, 0.024)], 18).escalar(0.95, 1, 1.3)
        pecas.append((tampa.girar('X', -1.35).mover(0, 0.6, -0.17), 'claro'))
        pecas.append((caixa(0.4, 0.36, 0.17, 0.03).mover(0, 0.58, -0.28), 'claro'))
        pecas.append((caixa(0.42, 0.03, 0.19, 0.012, 1).mover(0, 0.775, -0.28), 'claro'))
        pecas.append((cilindro(0.022, 0.022, 0.012, 10).mover(0, 0.79, -0.28), 'metal'))
        return pecas

    for peca, nome in vaso():
        g.add(posto(peca, 1.76, -1.3, -math.pi / 2), m[nome])
    # Tapetinho na saída do box
    g.add(placa(0.55, 0.38, 0.02, 0.05, 0.008, 3, 1).girar('X', -math.pi / 2).mover(1.05, 0.015, -2.0), m['claro'])


def criar_plantas(g: Grupo, m):
    def planta(x, z, escala, semente):
        sorteio = Sorteio(semente)
        pote = torno([(0, 0), (0.11, 0), (0.15, 0.24), (0.17, 0.24), (0.17, 0.29), (0.14, 0.29), (0.13, 0.26), (0, 0.26)], 14)
        g.add(pote.escalar(escala).mover(x, 0.015, z), m['vaso'])
        g.add(disco(0.13, 12).escalar(escala).mover(x, 0.015 + 0.265 * escala, z), m['f_canteiro'])
        for coroa, (quantas, abertura, comprimento) in enumerate([(7, 0.95, 0.34), (5, 0.5, 0.4), (3, 0.15, 0.36)]):
            for i in range(quantas):
                a = i * 2 * math.pi / quantas + coroa * 0.5 + sorteio() * 0.3
                folha = ico(1, 1).escalar(0.075, comprimento / 2, 0.02).mover(0, comprimento / 2, 0)
                folha.girar('Z', -(abertura + sorteio() * 0.15)).girar('Y', a)
                tom = ['f_copa_a', 'f_copa_b', 'f_copa_c'][(i + coroa) % 3]
                g.add(folha.escalar(escala).mover(x, 0.015 + 0.25 * escala, z), m[tom])

    planta(-0.5, 3.0, 1.2, 3)
    planta(4.5, -0.95, 1.0, 5)
    planta(-0.45, -3.0, 0.9, 9)


# ---------- Telhado ----------


def criar_telhado(m):
    import bmesh

    g = Grupo('telhado')
    meio_x = 5.45
    beiral_z, beiral_y = 4.15, ALTURA_PAREDE - 0.02
    cumeeira_y = ALTURA_PAREDE + 1.6
    ondas = 26
    pontos_por_onda = 4
    fiadas = 5
    amplitude = 0.04
    degrau = 0.028

    colunas = ondas * pontos_por_onda + 1
    for lado in (-1, 1):
        bm = bmesh.new()
        linhas = []
        # Cada fiada de telhas tem duas linhas: o começo, um degrau acima da fiada de baixo, e o fim
        cortes = []
        for f in range(fiadas):
            cortes.append((f / fiadas, degrau))
            cortes.append(((f + 1) / fiadas, 0.0))
        for t, sobe in cortes:
            z = lado * beiral_z * (1 - t)
            y = beiral_y + (cumeeira_y - beiral_y) * t + sobe * (1 - t * 0.3)
            linha = []
            for c in range(colunas):
                x = -meio_x + 2 * meio_x * c / (colunas - 1)
                onda = amplitude * math.sin(2 * math.pi * c / pontos_por_onda)
                linha.append(bm.verts.new((x, y + 0.1 + amplitude + 0.004 + onda, z)))
            linhas.append(linha)
        for a, b in zip(linhas, linhas[1:]):
            for c in range(colunas - 1):
                face = (a[c], a[c + 1], b[c + 1], b[c]) if lado == 1 else (a[c], b[c], b[c + 1], a[c + 1])
                bm.faces.new(face)
        g.add(Peca(bm), m['telha'], vinco=55)
        # Forro liso por baixo das telhas, com a espessura da água do telhado
        forro = extrusao(
            [
                (lado * beiral_z, beiral_y + 0.1),
                (0, cumeeira_y + 0.1),
                (0, cumeeira_y - 0.02),
                (lado * beiral_z, beiral_y - 0.02),
            ]
            if lado == 1
            else [
                (lado * beiral_z, beiral_y - 0.02),
                (0, cumeeira_y - 0.02),
                (0, cumeeira_y + 0.1),
                (lado * beiral_z, beiral_y + 0.1),
            ],
            -meio_x + 0.03,
            meio_x - 0.03,
        )
        g.add(forro.girar('Y', math.pi / 2), m['telha_escura'])
        # Testeira branca no beiral
        g.add(caixa(2 * meio_x, 0.14, 0.04).mover(0, beiral_y + 0.04, lado * (beiral_z + 0.005)), m['empena'])

    # Cumeeira: uma fileira de capas arredondadas
    capas = 13
    for i in range(capas):
        x = -meio_x + 2 * meio_x * (i + 0.5) / capas
        capa = cilindro(0.13, 0.115, 2 * meio_x / capas + 0.03, 10).girar('Z', -math.pi / 2)
        g.add(capa.escalar(1, 0.8, 1).mover(x - meio_x / capas - 0.015, cumeeira_y + 0.14, 0), m['telha_escura'])

    # Empenas: os triângulos de parede nas duas pontas, com um óculo redondo
    for lado in (-1, 1):
        triangulo = extrusao([(-3.57, ALTURA_PAREDE), (3.57, ALTURA_PAREDE), (0, cumeeira_y - 0.16)], -0.07, 0.07)
        g.add(triangulo.girar('Y', math.pi / 2).mover(lado * 5.0, 0, 0), m['empena'], vinco=30)
        oculo = toro(0.24, 0.035, 18, 6).girar('Z', math.pi / 2).mover(lado * 5.08, ALTURA_PAREDE + 0.6, 0)
        g.add(oculo, m['telha_escura'])
        vidro = cilindro(0.24, 0.24, 0.02, 18).girar('Z', math.pi / 2).mover(lado * 5.09 + 0.01, ALTURA_PAREDE + 0.6, 0)
        g.add(vidro, m['tinta'])

    # Chaminé
    cx, cz = 3.1, -1.7
    base_y = beiral_y + (cumeeira_y - beiral_y) * (1 - abs(cz) / beiral_z)
    g.add(caixa(0.6, 1.0, 0.6, 0.015, 1).mover(cx, base_y + 0.4, cz), m['empena'])
    g.add(caixa(0.72, 0.1, 0.72, 0.02, 1).mover(cx, base_y + 0.93, cz), m['telha_escura'])
    g.add(caixa(0.4, 0.08, 0.4).mover(cx, base_y + 1.0, cz), m['tinta'])
    return g.criar()


# ---------- Pontos elétricos e quadro ----------


def criar_pontos(m):
    branco, indicador, tinta = m['branco'], m['indicador'], m['tinta']

    # Lâmpada pendente: o fio é desenhado pelo site, que sabe a altura do teto
    g = Grupo('ponto_lampada')
    bocal = torno([(0, 0.0), (0.045, 0.0), (0.06, -0.02), (0.09, -0.1), (0.075, -0.105), (0, -0.105)], 16)
    g.add(bocal, branco)
    bulbo = torno(
        [(0, -0.07), (0.06, -0.07), (0.075, -0.11), (0.125, -0.16), (0.165, -0.22), (0.17, -0.26), (0.15, -0.32), (0.1, -0.37), (0.04, -0.395), (0, -0.4)],
        18,
    )
    g.add(bulbo, indicador)
    g.criar()

    def espelho_de_parede():
        return placa(0.24, 0.36, 0.035, 0.035, 0.012, 4, 2)

    g = Grupo('ponto_interruptor')
    g.add(espelho_de_parede(), branco)
    g.add(caixa(0.11, 0.19, 0.03, 0.012, 2).girar('X', -0.12).mover(0, 0, 0.045), indicador)
    g.criar()

    g = Grupo('ponto_tomada')
    g.add(espelho_de_parede(), branco)
    miolo = cilindro(0.085, 0.085, 0.022, 6, 0.008, 1).girar('X', math.pi / 2).mover(0, 0, 0.034)
    g.add(miolo, indicador)
    for dx, dy in ((-0.034, 0), (0.034, 0), (0, 0.018)):
        g.add(cilindro(0.011, 0.011, 0.004, 8).girar('X', math.pi / 2).mover(dx, dy, 0.056), tinta)
    g.criar()

    g = Grupo('ponto_chuveiro')
    g.add(cilindro(0.055, 0.045, 0.02, 14).girar('X', math.pi / 2), branco)
    braco = tubo([(0, 0, 0), (0, 0.02, 0.2), (0, 0.03, 0.36), (0, 0.0, 0.4), (0, -0.03, 0.4)], 0.024, 8)
    g.add(braco, branco)
    ducha = torno([(0, -0.02), (0.05, -0.02), (0.06, -0.04), (0.17, -0.085), (0.175, -0.105), (0.16, -0.115), (0, -0.115)], 20)
    g.add(ducha.mover(0, 0, 0.4), indicador)
    g.add(cilindro(0.13, 0.13, 0.004, 16).mover(0, -0.12, 0.4), branco)
    g.criar()

    g = Grupo('ponto_ar')
    corpo = caixa(1.05, 0.34, 0.24, 0.05, 3).mover(0, 0, 0.12)
    g.add(corpo, branco)
    g.add(caixa(0.98, 0.012, 0.16).mover(0, 0.172, 0.11), tinta)
    aleta = caixa(0.96, 0.02, 0.1, 0.008, 1).girar('X', 0.5).mover(0, -0.155, 0.185)
    g.add(aleta, branco)
    g.add(caixa(0.85, 0.045, 0.02, 0.008, 1).mover(0, -0.075, 0.245), indicador)
    g.criar()

    g = Grupo('ponto_abajur')
    pe = torno([(0, 0), (0.09, 0), (0.09, 0.02), (0.03, 0.045), (0.018, 0.1), (0.018, 0.24), (0.035, 0.26), (0, 0.27)], 14)
    g.add(pe, branco)
    cupula = torno([(0.2, 0.25), (0.105, 0.47), (0.093, 0.47), (0.188, 0.25), (0.2, 0.25)], 20)
    g.add(cupula, indicador)
    g.criar()


def criar_quadro(m):
    """Quadro de distribuição, de frente para +z, com o fundo encostado na parede."""
    g = Grupo('quadro')
    g.add(placa(0.78, 0.96, 0.13, 0.05, 0.02, 5, 2), m['quadro_caixa'])
    g.add(placa(0.66, 0.84, 0.02, 0.03, 0.006, 4, 1).mover(0, 0, 0.13), m['tinta'])
    # Trilho com os cinco disjuntores; a alavanca de cada um acende com o circuito
    g.add(caixa(0.58, 0.34, 0.012).mover(0, 0.1, 0.152), m['quadro_caixa'])
    for i in range(5):
        x = (i - 2) * 0.1
        g.add(caixa(0.088, 0.3, 0.03, 0.006, 1).mover(x, 0.1, 0.165), m['branco'])
        g.add(caixa(0.07, 0.15, 0.05, 0.012, 2).girar('X', -0.25).mover(x, 0.12, 0.19), m[f'chave_{i}'])
    # Etiquetas dos circuitos e fechadura
    for i in range(5):
        g.add(caixa(0.07, 0.035, 0.004).mover((i - 2) * 0.1, -0.13, 0.152), m['quadro_caixa'])
    g.add(caixa(0.4, 0.05, 0.006).mover(0, -0.27, 0.152), m['amarelo'])
    return g.criar()


# ---------- Montagem ----------


def montar():
    m = materiais()
    g = Grupo('cenario')
    criar_ilha(g, m)
    criar_caminho(g, m)
    arvores = [(-7.1, 3.1, 1.15), (7.2, -2.9, 1.25), (-6.9, -3.4, 0.95), (6.6, 3.6, 0.85)]
    for i, (x, z, escala) in enumerate(arvores):
        criar_arvore(g, x, z, escala, i + 2, m)
    for i, (x, z, raio) in enumerate(
        [(-4.4, 4.1, 0.42), (-3.65, 4.2, 0.32), (3.2, 4.1, 0.4), (4.1, 4.2, 0.46), (5.75, 0.4, 0.4), (-5.8, -2.2, 0.38)]
    ):
        criar_arbusto(g, x, z, raio, i, m)
    sorteio = Sorteio(7)
    criar_canteiro(g, -3.0, -0.5, 4.15, 11, sorteio, m)
    criar_canteiro(g, 2.05, 2.65, 4.15, 3, sorteio, m)
    criar_cerca(g, -5.6, -5.2, 5.6, -5.2, m)
    criar_cerca(g, -7.3, -3.0, -5.6, -5.2, m)
    criar_cerca(g, 5.6, -5.2, 7.3, -3.0, m)
    criar_lago(g, m)
    criar_correio_e_poste(g, m)
    criar_pisos(g, m)
    criar_esquadrias(g, m)
    criar_sala(g, m)
    criar_cozinha(g, m)
    criar_quarto(g, m)
    criar_banheiro(g, m)
    criar_plantas(g, m)
    g.criar()

    criar_paredes(m)
    criar_telhado(m)
    for i, (x, z, escala) in enumerate(arvores):
        copa(f'copa_{i}', x, z, escala, i + 2, m)
    nuvem('nuvem_0', -3.6, 6.3, -4.2, 1.0, 1, m)
    nuvem('nuvem_1', 3.2, 7.2, -3.6, 1.2, 2, m)
    nuvem('nuvem_2', -5.2, 5.4, 2.6, 0.8, 3, m)
    criar_pontos(m)
    criar_quadro(m)


def previas(pasta: str):
    """Imagens para conferir a casa: de longe, por dentro e com o telhado."""
    import os

    import bpy
    from comum import previa

    telhado = bpy.data.objects['telhado']
    previa(os.path.join(pasta, 'casa-telhado.png'), (13.5, 15.5, 16.6), (0, 0.9, 0), lente=62)
    telhado.hide_render = True
    previa(os.path.join(pasta, 'casa-aberta.png'), (13.5, 15.5, 16.6), (0, 0.9, 0), lente=62)
    previa(os.path.join(pasta, 'casa-sala.png'), (-0.5, 6.5, 9.5), (-2.2, 0.4, 1.2), lente=45)
    previa(os.path.join(pasta, 'casa-fundo.png'), (2.0, 6.5, 4.5), (0.5, 0.5, -2.0), lente=40)
    previa(os.path.join(pasta, 'casa-cozinha.png'), (-1.0, 5.0, 6.5), (3.4, 0.6, 1.3), lente=45)
    telhado.hide_render = False
