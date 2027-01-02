"""Os produtos do catálogo: tomadas, interruptores, disjuntores, DR, quadro, lâmpada e eletroduto.

As medidas e a posição de cada peça repetem as dos modelos antigos de src/produtos/modelos.ts, que
continuam lá como reserva. Cada produto é um nó do GLB, na origem; o site copia o nó pelo nome,
centraliza e ajusta a escala. Os rolos de cabo não estão aqui: mudam de cor e de bitola, e por isso
seguem desenhados por código.
"""

import math

import bmesh
import bpy
from comum import (
    PARA_BLENDER,
    Grupo,
    Peca,
    booleana,
    caixa,
    cilindro,
    extrusao,
    instancia,
    material,
    placa,
    retangulo_arredondado,
    toro,
    torno,
    tubo,
)
from mathutils import Vector

FRENTE = math.pi / 2  # gira uma peça de pé (eixo y) para ela apontar para a frente (+z)


def materiais():
    m = {}

    def novo(nome, hexa, aspereza=0.5, **extra):
        m[nome] = material(nome, hexa, aspereza, **extra)

    novo('branco', 0xFAFBFC, 0.38)
    novo('branco_fosco', 0xEEF1F5, 0.5)
    novo('corpo', 0xF3F5F8, 0.5)
    novo('cinza', 0xDDE3EA, 0.7)
    novo('rebaixo', 0xCDD5DE, 0.6)
    novo('fresta', 0xAEB9C6, 0.7)
    novo('cinza_escuro', 0x8793A3, 0.6)
    novo('escuro', 0x1C2638, 0.55)
    novo('fundo', 0x10182A, 0.9)
    novo('metal', 0xC3CAD3, 0.28, metal=0.9)
    novo('latao', 0xC9A04E, 0.35, metal=0.9)
    novo('azul', 0x2F7FD6, 0.45)
    novo('amarelo', 0xF2C21A, 0.5)
    novo('verde', 0x2E9E5B, 0.5)
    novo('vermelho', 0xD8362B, 0.45)
    novo('roxo', 0x7A4FD6, 0.45)
    novo('laranja', 0xF2A900, 0.45)
    novo('painel', 0xE1E7EE, 0.6)
    novo('tampa', 0xCBD4DE, 0.55)
    novo('papel', 0xFFFFFF, 0.9)
    novo('fume', 0x3E5170, 0.15, alfa=0.38)
    novo('bulbo', 0xFFFFFF, 0.35, emissao=0xFFF1CF, forca=0.55)
    novo('plastico_lampada', 0xF1F3F6, 0.5)
    novo('vidro_preto', 0x1C2638, 0.25)
    return m


def de_frente(peca: Peca) -> Peca:
    return peca.girar('X', FRENTE)


def parafuso(raio: float, altura: float, cruz=True) -> Peca:
    """Cabeça de parafuso apontada para +z, com a fenda escavada."""
    cabeca = cilindro(raio, raio * 0.92, altura, 16, altura * 0.3, 1)
    fendas = [caixa(raio * 1.5, altura, raio * 0.26).mover(0, altura, 0)]
    if cruz:
        fendas.append(caixa(raio * 0.26, altura, raio * 1.5).mover(0, altura, 0))
    return de_frente(booleana(cabeca, fendas))


# ---------- Tomadas e interruptores ----------


def espelho(g: Grupo, m, escavar=None):
    """Placa 4×2 com o suporte de metal e os parafusos de fixação por trás."""
    peca = placa(0.78, 1.2, 0.075, 0.075, 0.028, 6, 3).mover(0, 0, -0.035)
    if escavar:
        peca = booleana(peca, escavar)
    g.add(peca, m['branco'])
    # Suporte: a chapa que prende o mecanismo na caixa da parede, com os rasgos dos parafusos
    suporte = placa(0.62, 1.1, 0.014, 0.05, 0, 3).mover(0, 0, -0.05)
    rasgos = [extrusao(retangulo_arredondado(0.16, 0.06, 0.028, 3), -0.1, 0.1).mover(0, y, 0) for y in (-0.48, 0.48)]
    g.add(booleana(suporte, rasgos), m['metal'])
    for y in (-0.48, 0.48):
        g.add(parafuso(0.04, 0.02, cruz=False).girar('Z', 0.5).girar('X', math.pi).mover(0.03, y, -0.05), m['metal'])


def mecanismo(g: Grupo, m, y: float, altura: float, bornes=3):
    """A caixa do mecanismo atrás da placa, com os bornes de ligação dos fios."""
    g.add(caixa(0.5, altura, 0.21, 0.025, 2).mover(0, y, -0.155), m['cinza'])
    for i in range(bornes):
        x = (i - (bornes - 1) / 2) * 0.15
        g.add(caixa(0.1, 0.1, 0.02).mover(x, y, -0.262), m['cinza_escuro'])
        g.add(parafuso(0.034, 0.02, cruz=False).girar('X', math.pi).girar('Z', i * 0.7).mover(x, y, -0.27), m['latao'])


def criar_tomada(nome: str, modulos: int, corrente: int, m):
    g = Grupo(nome)
    furo = 0.03 if corrente == 20 else 0.023
    alturas = [0.26, -0.26] if modulos == 2 else [0]
    sextavado = [(-0.21, 0), (-0.13, -0.105), (0.13, -0.105), (0.21, 0), (0.13, 0.105), (-0.13, 0.105)]
    pinos = [(-0.1, 0), (0.1, 0), (0, 0.04)]

    def sextavado_com(folga: float, z0: float, z1: float, y: float) -> Peca:
        fator_x, fator_y = (0.21 + folga) / 0.21, (0.105 + folga) / 0.105
        return extrusao([(px * fator_x, py * fator_y) for px, py in sextavado], z0, z1).mover(0, y, 0)

    def furos(y: float, z0: float, comprimento: float) -> list[Peca]:
        return [de_frente(cilindro(furo, furo, comprimento, 14)).mover(dx, y + dy, z0) for dx, dy in pinos]

    # O rebaixo sextavado e os três furos atravessam o módulo e a placa
    def cortes():
        pecas = []
        for y in alturas:
            pecas.append(sextavado_com(0, -0.012, 0.2, y))
            pecas.extend(furos(y, -0.3, 0.4))
        return pecas

    espelho(g, m, cortes())
    for y in alturas:
        # Uma fresta escura em volta do módulo marca onde ele encaixa na placa
        g.add(booleana(placa(0.535, 0.475, 0.003, 0.045, 0, 4).mover(0, y, 0.0385), cortes()), m['fresta'])
        modulo = placa(0.5, 0.44, 0.032, 0.035, 0.012, 4, 2).mover(0, y, 0.038)
        g.add(booleana(modulo, cortes()), m['branco_fosco'])
        # Copo do rebaixo, um tom abaixo do branco, para o fundo parecer fundo
        g.add(booleana(sextavado_com(0, -0.0125, -0.004, y), furos(y, -0.05, 0.1)), m['rebaixo'])
        g.add(booleana(sextavado_com(0, -0.004, 0.0695, y), [sextavado_com(-0.012, -0.1, 0.2, y)]), m['rebaixo'])
        # Contatos de latão dentro dos furos
        for dx, dy in pinos:
            contato = torno([(furo * 0.5, 0), (furo * 0.99, 0), (furo * 0.99, 0.016), (furo * 0.5, 0.016), (furo * 0.5, 0)], 10)
            g.add(de_frente(contato).mover(dx, y + dy, -0.031), m['latao'])
            g.add(de_frente(cilindro(furo * 0.99, furo * 0.99, 0.002, 10)).mover(dx, y + dy, -0.034), m['fundo'])
        mecanismo(g, m, y, 0.42)
    if corrente == 20:
        # As tomadas de 20 A levam uma marca vermelha no canto do módulo
        for y in alturas:
            g.add(de_frente(cilindro(0.022, 0.022, 0.006, 12)).mover(0.2, y + 0.17, 0.069), m['vermelho'])
    return g.criar()


def criar_interruptor(nome: str, teclas: int, m):
    g = Grupo(nome)
    espelho(g, m)
    # Moldura do módulo, com o vão onde as teclas balançam
    moldura = placa(0.52, 0.64, 0.03, 0.035, 0.012, 4, 2).mover(0, 0, 0.038)
    g.add(booleana(moldura, [caixa(0.44, 0.56, 0.2, 0.02, 1).mover(0, 0, 0.1)]), m['branco_fosco'])
    g.add(placa(0.555, 0.675, 0.003, 0.045, 0, 4).mover(0, 0, 0.0385), m['fresta'])
    g.add(caixa(0.44, 0.56, 0.01).mover(0, 0, 0.042), m['fresta'])
    largura = 0.205 if teclas == 2 else 0.42
    posicoes = [-0.1075, 0.1075] if teclas == 2 else [0]
    for x in posicoes:
        # Tecla levemente abaulada, inclinada como um interruptor desligado
        tecla = caixa(largura, 0.54, 0.09, 0.022, 3)
        for v in tecla.bm.verts:
            if v.co.z > 0:
                v.co.z -= 0.035 * (v.co.y / 0.27) ** 2
        tecla.girar('X', -0.12).mover(x, 0, 0.062)
        g.add(tecla, m['branco'])
        marca = caixa(largura * 0.36, 0.016, 0.006).girar('X', -0.12 - 0.13).mover(x, 0.19, 0.118)
        g.add(marca, m['azul'])
    mecanismo(g, m, 0, 0.6, bornes=teclas + 1)
    return g.criar()


# ---------- Disjuntores ----------

MODULO = 0.36


def perfil_do_disjuntor():
    """Silhueta de lado de um disjuntor de trilho DIN: (profundidade, altura)."""
    return [
        (-0.45, -0.85),
        (0.45, -0.85),
        (0.45, -0.5),
        (0.52, -0.45),
        (0.73, -0.45),
        (0.73, 0.45),
        (0.52, 0.45),
        (0.45, 0.5),
        (0.45, 0.85),
        (-0.45, 0.85),
        # Encaixe do trilho, atrás
        (-0.45, 0.4),
        (-0.36, 0.35),
        (-0.36, -0.33),
        (-0.42, -0.33),
        (-0.45, -0.4),
    ]


def criar_disjuntor(nome: str, polos: int, m, dr=False):
    g = Grupo(nome)
    largura = MODULO * polos
    cor_da_alavanca = m['azul'] if dr else m['escuro']

    for p in range(polos):
        x = (p - (polos - 1) / 2) * MODULO
        corpo = extrusao(perfil_do_disjuntor(), -MODULO / 2 + 0.003, MODULO / 2 - 0.003).girar('Y', -math.pi / 2)
        corpo.chanfrar(0.014, 1, minimo=20)
        cortes = []
        for lado in (-1, 1):
            # Poço do parafuso do borne, na frente, e entrada do fio, em cima e embaixo
            cortes.append(de_frente(cilindro(0.085, 0.085, 0.3, 18)).mover(0, lado * 0.67, 0.3))
            cortes.append(caixa(0.22, 0.3, 0.26).mover(0, lado * 0.85, 0.12))
        # Rasgo por onde a alavanca sai
        cortes.append(caixa(0.19, 0.5, 0.2).mover(0, 0.1, 0.72))
        corpo = booleana(corpo, cortes)
        g.add(corpo.mover(x, 0, 0), m['corpo'])

        for lado in (-1, 1):
            g.add(parafuso(0.07, 0.03).girar('Z', 0.3 + p).mover(x, lado * 0.67, 0.31), m['metal'])
            # Borne: a gaiola de metal que aperta o fio
            g.add(caixa(0.2, 0.16, 0.24).mover(x, lado * 0.72, 0.12), m['metal'])
            g.add(caixa(0.14, 0.1, 0.18).mover(x, lado * 0.765, 0.12), m['fundo'])
        g.add(caixa(0.185, 0.49, 0.02).mover(x, 0.1, 0.63), m['fundo'])
        # Rebites na lateral de fora
        for lado_x in (-1, 1):
            externo = (p == 0 and lado_x == -1) or (p == polos - 1 and lado_x == 1)
            if not externo:
                continue
            for y, z in ((0.62, -0.2), (-0.62, -0.2), (0.3, 0.55), (-0.3, 0.55)):
                rebite = cilindro(0.035, 0.03, 0.012, 12).girar('Z', -lado_x * math.pi / 2)
                g.add(rebite.mover(x + lado_x * (MODULO / 2 - 0.004), y, z), m['metal'])
        # Respiros no degrau de cima
        for i in range(3):
            g.add(caixa(0.2, 0.012, 0.025).mover(x, 0.452, 0.58 + i * 0.045), m['fundo'])
        # Trava do trilho, embaixo
        g.add(caixa(0.16, 0.07, 0.2, 0.012, 1).mover(x, -0.87, -0.3), m['cinza_escuro'])
        g.add(caixa(0.1, 0.03, 0.06).mover(x, -0.9, -0.22), m['cinza_escuro'])
        # Janela que mostra se está ligado
        if not dr:
            g.add(caixa(0.09, 0.05, 0.01).mover(x, 0.385, 0.73), m['verde'])

    # Alavanca, para cima: ligado. Nos bipolares, uma só peça une os dois polos.
    lado = [(0.0, -0.09), (0.22, -0.1), (0.3, -0.07), (0.32, 0.0), (0.3, 0.07), (0.22, 0.1), (0.0, 0.09), (-0.08, 0.0)]
    largura_da_alavanca = 0.17 + MODULO * (polos - 1)
    alavanca = extrusao(lado, -largura_da_alavanca / 2, largura_da_alavanca / 2).girar('Y', -math.pi / 2)
    alavanca.chanfrar(0.018, 2, minimo=20)
    g.add(alavanca.girar('X', -0.62).mover(0, 0.1, 0.7), cor_da_alavanca)
    eixo = cilindro(0.06, 0.06, largura_da_alavanca, 14).girar('Z', math.pi / 2).mover(largura_da_alavanca / 2, 0.1, 0.7)
    g.add(eixo, cor_da_alavanca)

    if dr:
        # Botão de teste
        botao = placa(0.13, 0.13, 0.05, 0.03, 0.012, 3, 1).mover(largura * 0.24, 0.3, 0.725)
        g.add(botao, m['amarelo'])
        g.add(caixa(0.28, 0.05, 0.01).mover(-largura * 0.2, 0.385, 0.73), m['azul'])
    return g.criar()


# ---------- Quadro de distribuição ----------


def criar_quadro(nome: str, modulos: int, m):
    g = Grupo(nome)
    caixa_do_quadro = placa(1.75, 1.25, 0.4, 0.09, 0.035, 6, 3).mover(0, 0, -0.2)
    rebaixo = extrusao(retangulo_arredondado(1.5, 0.98, 0.05, 4), 0.15, 0.4)
    g.add(booleana(caixa_do_quadro, [rebaixo]), m['branco'])
    g.add(extrusao(retangulo_arredondado(1.5, 0.98, 0.05, 4), 0.149, 0.152), m['painel'])
    # Tampa interna, com a janela por onde aparecem os disjuntores
    tampa = placa(1.44, 0.74, 0.035, 0.03, 0.01, 3, 1).mover(0, 0, 0.152)
    g.add(booleana(tampa, [caixa(1.36, 0.46, 0.2).mover(0, 0.02, 0.2)]), m['tampa'])
    g.add(caixa(1.36, 0.46, 0.006).mover(0, 0.02, 0.158), m['cinza_escuro'])
    g.add(caixa(1.34, 0.07, 0.004).mover(0, -0.29, 0.189), m['papel'])

    passo = 1.34 / modulos
    cores = ['laranja', 'azul', 'verde', 'vermelho', 'roxo']
    for i in range(modulos):
        x = (i - (modulos - 1) / 2) * passo
        g.add(caixa(passo * 0.93, 0.44, 0.1, 0.01, 1).mover(x, 0.02, 0.2), m['branco_fosco'])
        g.add(caixa(passo * 0.93, 0.2, 0.06, 0.01, 1).mover(x, 0.02, 0.27), m['branco_fosco'])
        nome_da_cor = cores[i] if i < len(cores) else 'escuro'
        alavanca = caixa(passo * 0.5, 0.1, 0.08, 0.012, 2).girar('X', -0.5)
        g.add(alavanca.mover(x, 0.055, 0.31), m[nome_da_cor])
        g.add(caixa(passo * 0.4, 0.02, 0.004).mover(x, -0.05, 0.301), m['escuro'])

    # Parafusos nos quatro cantos e os pré-furos de cima, por onde entram os eletrodutos
    for x in (-0.79, 0.79):
        for y in (-0.54, 0.54):
            g.add(parafuso(0.028, 0.012).girar('Z', x + y).mover(x, y, 0.2), m['metal'])
    for x in (-0.5, 0, 0.5):
        g.add(toro(0.1, 0.008, 18, 4).mover(x, 0.626, -0.02), m['cinza'])

    # Porta fumê entreaberta, presa pela dobradiça da esquerda
    pecas = [
        (placa(1.56, 1.04, 0.03, 0.05, 0.01, 4, 1).mover(0.78, 0, -0.015), 'fume'),
        (caixa(0.05, 0.16, 0.02, 0.006, 1).mover(1.5, 0, 0.022), 'branco'),
    ]
    for y in (-0.36, 0.36):
        pecas.append((cilindro(0.022, 0.022, 0.16, 10).mover(0, y - 0.08, 0), 'branco'))
    for peca, nome_do_material in pecas:
        g.add(peca.girar('Y', 0.75).mover(-0.78, 0, 0.225), m[nome_do_material])
    return g.criar()


# ---------- Lâmpada ----------


def criar_lampada(nome: str, m):
    g = Grupo(nome)
    # Bulbo leitoso
    perfil = [(0.462, -0.05)]
    for i in range(13):
        a = math.radians(-22 + (90 + 22) * i / 12)
        perfil.append((0.5 * math.cos(a), 0.14 + 0.5 * math.sin(a)))
    perfil[-1] = (0, 0.64)
    g.add(torno(perfil, 36), m['bulbo'])
    # Corpo de plástico que esconde o circuito, com um friso onde encontra o bulbo
    corpo = [(0, -0.05), (0.468, -0.05), (0.474, -0.062), (0.468, -0.08), (0.452, -0.1), (0.425, -0.17), (0.34, -0.31), (0.25, -0.425), (0.222, -0.455), (0.215, -0.475), (0, -0.475)]
    g.add(torno(corpo, 36), m['plastico_lampada'])

    # Rosca E27 de verdade: o filete dá a volta subindo, como num parafuso
    raio, filete, passo = 0.188, 0.017, 0.072
    topo, base = -0.47, -0.765
    lados, linhas = 28, 33
    bm = bmesh.new()
    aneis = []
    for i in range(linhas + 1):
        t = i / linhas
        y = topo + (base - topo) * t
        suavizar = min(1, t * 6, (1 - t) * 6)
        anel = []
        for j in range(lados):
            a = 2 * math.pi * j / lados
            r = raio + filete * suavizar * math.sin(2 * math.pi * (topo - y) / passo + a)
            anel.append(bm.verts.new((r * math.cos(a), y, r * math.sin(a))))
        aneis.append(anel)
    for a, b in zip(aneis, aneis[1:]):
        for j in range(lados):
            k = (j + 1) % lados
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(aneis[0])))
    bm.faces.new(aneis[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    g.add(Peca(bm), m['metal'], vinco=60)
    g.add(torno([(0, -0.462), (0.212, -0.462), (0.212, -0.478), (0, -0.478)], 28), m['metal'])
    # Isolante de vidro e o contato da ponta
    g.add(torno([(0, -0.76), (0.186, -0.76), (0.13, -0.8), (0.07, -0.825), (0, -0.825)], 24), m['vidro_preto'])
    g.add(torno([(0, -0.82), (0.062, -0.82), (0.05, -0.848), (0, -0.855)], 16), m['metal'])
    return g.criar()


# ---------- Eletroduto ----------


def anel_corrugado(raio: float, raio_do_tubo: float, gomos: int, lados=7) -> Peca:
    """Uma volta de eletroduto: o tubo engrossa e afina a cada gomo."""
    passos = gomos * 4
    bm = bmesh.new()
    aneis = []
    for i in range(passos):
        a = 2 * math.pi * i / passos
        r = raio_do_tubo * (1 + 0.14 * math.sin(2 * math.pi * i / 4))
        anel = []
        for j in range(lados):
            b = 2 * math.pi * j / lados
            d = raio + r * math.cos(b)
            anel.append(bm.verts.new((d * math.cos(a), r * math.sin(b), d * math.sin(a))))
        aneis.append(anel)
    for i in range(passos):
        a, b = aneis[i], aneis[(i + 1) % passos]
        for j in range(lados):
            k = (j + 1) % lados
            bm.faces.new((a[j], a[k], b[k], b[j]))
    return Peca(bm)


def criar_eletroduto(nome: str, m):
    """Rolo de eletroduto corrugado. As voltas repetem duas malhas, para o arquivo ficar leve."""
    raiz = bpy.data.objects.new(nome, None)
    bpy.context.scene.collection.objects.link(raiz)
    # O rolo fica deitado, um pouco inclinado para quem olha
    raiz.rotation_euler = (0.5, 0, 0)

    r = 0.085
    passo = r * 1.96
    raios = [0.46, 0.46 + passo]
    voltas = []
    for i, raio in enumerate(raios):
        g = Grupo(f'{nome}_volta_{i}')
        g.add(anel_corrugado(raio, r, round(2 * math.pi * raio / 0.066)), m['amarelo'], vinco=75)
        voltas.append(g.criar(ponderar=False))
    camadas = 4
    for c in range(camadas):
        y = (c - (camadas - 1) / 2) * passo
        for i, volta in enumerate(voltas):
            objeto = volta if c == 0 else instancia(f'{nome}_volta_{i}_{c}', volta)
            objeto.parent = raiz
            objeto.location = PARA_BLENDER @ Vector((0, y, 0))
            objeto.rotation_euler = (0, 0, c * 1.3 + i * 0.4)
            # As camadas ímpares ficam um pouco mais abertas, como num rolo de verdade
            folga = 1.045 if c % 2 else 1.0
            objeto.scale = (folga, folga, 1)

    g = Grupo(f'{nome}_resto')
    # Ponta solta, que mostra o tubo oco
    externo = raios[-1] * 1.045
    topo = (camadas - 1) / 2 * passo
    caminho = []
    for i in range(25):
        t = i / 24
        a = -0.5 + t * 1.25
        raio = externo + 0.3 * t * t
        caminho.append((raio * math.cos(a), topo + 0.07 * t, raio * math.sin(a)))
    ponta = tubo(caminho, lambda t: r * (1 + 0.14 * math.sin(2 * math.pi * t * 6)), 8, tampas=False)
    g.add(ponta, m['amarelo'], vinco=75)
    fim = Vector(caminho[-1])
    direcao = (fim - Vector(caminho[-2])).normalized()
    giro = Vector((0, 1, 0)).rotation_difference(direcao).to_matrix().to_4x4()
    boca = torno([(r * 0.78, 0), (r, 0), (r, 0.012), (r * 0.78, 0.012), (r * 0.78, 0)], 10)
    oco = cilindro(r * 0.8, r * 0.8, 0.004, 10)
    for peca, nome_do_material in ((boca, 'amarelo'), (oco, 'fundo')):
        g.add(peca.transformar(giro).mover(*fim), m[nome_do_material])

    # Abraçadeiras que seguram o rolo
    meio = (raios[0] + raios[-1]) / 2
    meia_largura = (raios[-1] - raios[0]) / 2 + r * 1.3
    meia_altura = topo + r * 1.25
    for i in range(3):
        a = i * 2 * math.pi / 3 + 0.9
        contorno = retangulo_arredondado(meia_largura * 2, meia_altura * 2, r * 0.9, 3)
        fita = tubo([(x + meio, y, 0) for x, y in contorno], 0.016, 5, fechado=True)
        g.add(fita.girar('Y', a), m['escuro'])
        trava = caixa(0.07, 0.035, 0.05, 0.008, 1).mover(meio, meia_altura + 0.01, 0)
        g.add(trava.girar('Y', a), m['escuro'])
    resto = g.criar()
    resto.parent = raiz
    return raiz


# ---------- Montagem ----------

NOMES = [
    'tomada_1_10',
    'tomada_2_20',
    'interruptor_1',
    'interruptor_2',
    'disjuntor_1',
    'disjuntor_2',
    'dr',
    'quadro_12',
    'lampada',
    'eletroduto',
]


def montar():
    m = materiais()
    criar_tomada('tomada_1_10', 1, 10, m)
    criar_tomada('tomada_2_20', 2, 20, m)
    criar_interruptor('interruptor_1', 1, m)
    criar_interruptor('interruptor_2', 2, m)
    criar_disjuntor('disjuntor_1', 1, m)
    criar_disjuntor('disjuntor_2', 2, m)
    criar_disjuntor('dr', 2, m, dr=True)
    criar_quadro('quadro_12', 12, m)
    criar_lampada('lampada', m)
    criar_eletroduto('eletroduto', m)


def previas(pasta: str):
    """Duas imagens por produto (frente e costas), cada um sozinho na cena."""
    import os

    from comum import previa

    def familia(objeto):
        while objeto.parent:
            objeto = objeto.parent
        return objeto.name

    for nome in NOMES:
        for objeto in bpy.data.objects:
            objeto.hide_render = familia(objeto) != nome
        previa(os.path.join(pasta, f'produto-{nome}.png'), (1.7, 1.0, 3.0), (0, 0, 0), 700, 700, lente=60, fundo=0xEEF2F8)
        previa(os.path.join(pasta, f'produto-{nome}-tras.png'), (-2.2, 1.2, -2.4), (0, 0, 0), 700, 700, lente=60, fundo=0xEEF2F8)
    for objeto in bpy.data.objects:
        objeto.hide_render = False
