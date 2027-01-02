"""Ferramentas comuns para modelar as peças do site no Blender, por script.

As medidas seguem o código do site (Three.js): metros, x para a direita, y para cima e z para a frente.
Só na hora de criar o objeto a malha é virada para o Blender, que usa z para cima. O exportador de glTF
desfaz essa virada, então o GLB chega ao site com os mesmos números usados aqui.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

PARA_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))


# ---------- Materiais ----------


def _linear(canal: float) -> float:
    return canal / 12.92 if canal <= 0.04045 else ((canal + 0.055) / 1.055) ** 2.4


def cor(hexa: int, alfa: float = 1.0):
    """Cor do site (0xRRGGBB, sRGB) no espaço linear que o Blender usa."""
    r, g, b = (hexa >> 16) & 255, (hexa >> 8) & 255, hexa & 255
    return (_linear(r / 255), _linear(g / 255), _linear(b / 255), alfa)


def material(nome: str, hexa: int, aspereza=0.6, metal=0.0, alfa=1.0, emissao: int | None = None, forca=1.0):
    """Cria (ou devolve) um material PBR. Nome começado por "f_" vira sombreamento facetado no site."""
    existente = bpy.data.materials.get(nome)
    if existente:
        return existente
    mat = bpy.data.materials.new(nome)
    if not mat.node_tree:
        mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = cor(hexa)
    bsdf.inputs['Roughness'].default_value = aspereza
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Alpha'].default_value = alfa
    if emissao is not None:
        bsdf.inputs['Emission Color'].default_value = cor(emissao)
        bsdf.inputs['Emission Strength'].default_value = forca
    if alfa < 1:
        mat.surface_render_method = 'BLENDED'
    mat.diffuse_color = cor(hexa, alfa)
    # Sem isto o GLB sai com as duas faces ligadas, o que custa mais para desenhar
    mat.use_backface_culling = True
    return mat


# ---------- Peças ----------


class Peca:
    """Uma malha em construção, com operações encadeáveis."""

    def __init__(self, bm: bmesh.types.BMesh | None = None):
        self.bm = bm or bmesh.new()

    # Transformações
    def mover(self, x=0.0, y=0.0, z=0.0):
        bmesh.ops.translate(self.bm, verts=self.bm.verts, vec=(x, y, z))
        return self

    def girar(self, eixo: str, angulo: float):
        bmesh.ops.rotate(self.bm, verts=self.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(angulo, 3, eixo))
        return self

    def escalar(self, x: float, y: float | None = None, z: float | None = None):
        y = x if y is None else y
        z = x if z is None else z
        bmesh.ops.scale(self.bm, verts=self.bm.verts, vec=(x, y, z))
        if x * y * z < 0:
            bmesh.ops.reverse_faces(self.bm, faces=self.bm.faces)
        return self

    def transformar(self, matriz: Matrix):
        self.bm.transform(matriz)
        return self

    def copia(self):
        return Peca(self.bm.copy())

    def juntar(self, *outras: 'Peca'):
        for outra in outras:
            temp = bpy.data.meshes.new('temp')
            outra.bm.to_mesh(temp)
            self.bm.from_mesh(temp)
            bpy.data.meshes.remove(temp)
        return self

    # Acabamento
    def chanfrar(self, raio: float, seg=2, minimo=25.0, filtro=None):
        """Arredonda as quinas. `filtro` recebe a aresta e diz se ela entra."""
        limite = math.radians(minimo)
        arestas = [
            e
            for e in self.bm.edges
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > limite and (filtro is None or filtro(e))
        ]
        if arestas and raio > 0:
            bmesh.ops.bevel(
                self.bm,
                geom=arestas,
                offset=raio,
                offset_type='OFFSET',
                segments=seg,
                profile=0.5,
                affect='EDGES',
                clamp_overlap=True,
            )
        return self

    def sacudir(self, quanto: float, semente=1):
        """Desloca cada vértice um pouco, sempre do mesmo jeito: tira a cara de forma perfeita."""
        for v in self.bm.verts:
            p = v.co
            s = semente * 12.9898
            dx = math.sin(p.x * 37.1 + p.y * 17.3 + p.z * 51.7 + s) * 43758.5453
            dy = math.sin(p.x * 23.7 + p.y * 61.1 + p.z * 13.9 + s * 1.7) * 24634.6345
            dz = math.sin(p.x * 71.3 + p.y * 29.9 + p.z * 43.3 + s * 2.3) * 35412.1237
            v.co = p + Vector((dx % 1 - 0.5, dy % 1 - 0.5, dz % 1 - 0.5)) * (2 * quanto)
        return self

    def limites(self):
        xs = [v.co.x for v in self.bm.verts]
        ys = [v.co.y for v in self.bm.verts]
        zs = [v.co.z for v in self.bm.verts]
        return (min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))


def caixa(largura: float, altura: float, fundo: float, chanfro=0.0, seg=2) -> Peca:
    """Caixa centrada na origem: largura em x, altura em y, fundo em z."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(largura, altura, fundo))
    peca = Peca(bm)
    if chanfro > 0:
        peca.chanfrar(min(chanfro, min(largura, altura, fundo) * 0.49), seg)
    return peca


def caixa_no_chao(largura, altura, fundo, chanfro=0.0, seg=2) -> Peca:
    """Caixa apoiada em y = 0."""
    return caixa(largura, altura, fundo, chanfro, seg).mover(0, altura / 2, 0)


def torno(perfil: list[tuple[float, float]], lados=24) -> Peca:
    """Gira um perfil (raio, altura) em volta do eixo y. Raio zero nas pontas fecha a peça."""
    bm = bmesh.new()
    aneis = []
    for raio, y in perfil:
        if raio <= 1e-6:
            aneis.append([bm.verts.new((0, y, 0))])
        else:
            aneis.append(
                [
                    bm.verts.new((raio * math.cos(2 * math.pi * j / lados), y, raio * math.sin(2 * math.pi * j / lados)))
                    for j in range(lados)
                ]
            )
    for a, b in zip(aneis, aneis[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for j in range(lados):
            k = (j + 1) % lados
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[k]))
            elif len(b) == 1:
                bm.faces.new((a[j], b[0], a[k]))
            else:
                bm.faces.new((a[j], b[j], b[k], a[k]))
    # O perfil pode subir ou descer: as faces são viradas para fora de qualquer jeito
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Peca(bm)


def cilindro(raio_base: float, raio_topo: float, altura: float, lados=20, chanfro=0.0, seg=2) -> Peca:
    """Cilindro (ou tronco de cone) de pé, com a base em y = 0."""
    peca = torno([(0, 0), (raio_base, 0), (raio_topo, altura), (0, altura)], lados)
    if chanfro > 0:
        peca.chanfrar(chanfro, seg, minimo=50)
    return peca


def esfera(raio: float, lados=20, aneis=12) -> Peca:
    perfil = [(raio * math.sin(math.pi * i / aneis), -raio * math.cos(math.pi * i / aneis)) for i in range(aneis + 1)]
    perfil[0] = (0, -raio)
    perfil[-1] = (0, raio)
    return torno(perfil, lados)


def ico(raio: float, divisoes=2) -> Peca:
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=divisoes, radius=raio)
    return Peca(bm)


def toro(raio: float, raio_do_tubo: float, seg=40, lados=8) -> Peca:
    """Anel deitado no plano xz."""
    bm = bmesh.new()
    aneis = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        anel = []
        for j in range(lados):
            b = 2 * math.pi * j / lados
            r = raio + raio_do_tubo * math.cos(b)
            anel.append(bm.verts.new((r * math.cos(a), raio_do_tubo * math.sin(b), r * math.sin(a))))
        aneis.append(anel)
    for i in range(seg):
        a, b = aneis[i], aneis[(i + 1) % seg]
        for j in range(lados):
            k = (j + 1) % lados
            bm.faces.new((a[j], a[k], b[k], b[j]))
    return Peca(bm)


def tubo(pontos, raio, lados=8, tampas=True, fechado=False) -> Peca:
    """Tubo que segue uma lista de pontos. `raio` pode ser um número ou uma função de t (0 a 1)."""
    pontos = [Vector(p) for p in pontos]
    n = len(pontos)
    tangentes = []
    for i in range(n):
        if fechado:
            t = pontos[(i + 1) % n] - pontos[i - 1]
        else:
            t = pontos[min(i + 1, n - 1)] - pontos[max(i - 1, 0)]
        tangentes.append(t.normalized())
    # Transporte paralelo: o anel não torce ao longo do caminho
    normal = tangentes[0].orthogonal().normalized()
    bm = bmesh.new()
    aneis = []
    for i in range(n):
        if i > 0:
            eixo = tangentes[i - 1].cross(tangentes[i])
            if eixo.length > 1e-8:
                angulo = tangentes[i - 1].angle(tangentes[i])
                normal = Matrix.Rotation(angulo, 3, eixo.normalized()) @ normal
        binormal = tangentes[i].cross(normal).normalized()
        r = raio(i / (n - 1)) if callable(raio) else raio
        aneis.append(
            [
                bm.verts.new(
                    pontos[i]
                    + (normal * math.cos(2 * math.pi * j / lados) + binormal * math.sin(2 * math.pi * j / lados)) * r
                )
                for j in range(lados)
            ]
        )
    ultimo = n if fechado else n - 1
    for i in range(ultimo):
        a, b = aneis[i], aneis[(i + 1) % n]
        for j in range(lados):
            k = (j + 1) % lados
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if tampas and not fechado:
        bm.faces.new(list(reversed(aneis[0])))
        bm.faces.new(aneis[-1])
    return Peca(bm)


def extrusao(contorno: list[tuple[float, float]], z0: float, z1: float) -> Peca:
    """Prisma: um contorno no plano xy esticado em z."""
    area = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(contorno, contorno[1:] + contorno[:1]))
    if area < 0:
        contorno = list(reversed(contorno))
    bm = bmesh.new()
    frente = [bm.verts.new((x, y, z1)) for x, y in contorno]
    tras = [bm.verts.new((x, y, z0)) for x, y in contorno]
    bm.faces.new(frente)
    bm.faces.new(list(reversed(tras)))
    n = len(contorno)
    for i in range(n):
        k = (i + 1) % n
        bm.faces.new((frente[i], tras[i], tras[k], frente[k]))
    return Peca(bm)


def retangulo_arredondado(largura: float, altura: float, raio: float, seg=5) -> list[tuple[float, float]]:
    """Contorno de um retângulo de cantos redondos, centrado na origem."""
    pontos = []
    cantos = [
        (largura / 2 - raio, altura / 2 - raio, 0),
        (-largura / 2 + raio, altura / 2 - raio, 90),
        (-largura / 2 + raio, -altura / 2 + raio, 180),
        (largura / 2 - raio, -altura / 2 + raio, 270),
    ]
    for cx, cy, inicio in cantos:
        for i in range(seg + 1):
            a = math.radians(inicio + 90 * i / seg)
            pontos.append((cx + raio * math.cos(a), cy + raio * math.sin(a)))
    return pontos


def placa(largura: float, altura: float, espessura: float, raio: float, chanfro=0.0, seg_canto=5, seg=2) -> Peca:
    """Chapa de cantos redondos, de frente para +z, com a face de trás em z = 0."""
    peca = extrusao(retangulo_arredondado(largura, altura, raio, seg_canto), 0, espessura)
    if chanfro > 0:
        # Só a borda da frente é arredondada; a de trás fica encostada na parede
        peca.chanfrar(chanfro, seg, minimo=60, filtro=lambda e: all(v.co.z > espessura - 1e-6 for v in e.verts))
    return peca


def disco(raio: float, lados=24) -> Peca:
    """Círculo deitado em y = 0, virado para cima."""
    bm = bmesh.new()
    verts = [bm.verts.new((raio * math.cos(2 * math.pi * j / lados), 0, -raio * math.sin(2 * math.pi * j / lados))) for j in range(lados)]
    bm.faces.new(verts)
    return Peca(bm)


def mancha(raio: float, lados=14, variacao=0.18, semente=1.0) -> Peca:
    """Mancha de contorno irregular deitada em y = 0, virada para cima."""
    bm = bmesh.new()
    verts = []
    for j in range(lados):
        a = 2 * math.pi * j / lados
        r = raio * (1 + variacao * math.sin(a * 2 + semente) + variacao * 0.5 * math.sin(a * 3 + semente * 2.1))
        verts.append(bm.verts.new((r * math.cos(a), 0, -r * math.sin(a))))
    bm.faces.new(verts)
    return Peca(bm)


# ---------- Operações entre sólidos ----------


def _objeto_temporario(peca: Peca, nome: str):
    malha = bpy.data.meshes.new(nome)
    peca.bm.to_mesh(malha)
    objeto = bpy.data.objects.new(nome, malha)
    bpy.context.scene.collection.objects.link(objeto)
    return objeto


def booleana(base: Peca, ferramentas: list[Peca], operacao='DIFFERENCE') -> Peca:
    """Une ('UNION') ou escava ('DIFFERENCE') sólidos fechados."""
    objeto = _objeto_temporario(base, 'base')
    temporarios = []
    for i, ferramenta in enumerate(ferramentas):
        outro = _objeto_temporario(ferramenta, f'ferramenta{i}')
        temporarios.append(outro)
        mod = objeto.modifiers.new(f'bool{i}', 'BOOLEAN')
        mod.operation = operacao
        mod.solver = 'EXACT'
        mod.object = outro
    avaliado = objeto.evaluated_get(bpy.context.evaluated_depsgraph_get())
    resultado = bmesh.new()
    resultado.from_mesh(avaliado.to_mesh())
    avaliado.to_mesh_clear()
    for temporario in [objeto, *temporarios]:
        malha = temporario.data
        bpy.data.objects.remove(temporario)
        bpy.data.meshes.remove(malha)
    # Junta as faces que ficaram no mesmo plano, para as arestas do site saírem limpas
    bmesh.ops.dissolve_limit(resultado, angle_limit=math.radians(0.5), verts=resultado.verts, edges=resultado.edges)
    return Peca(resultado)


# ---------- Objetos ----------


class Grupo:
    """Junta peças de vários materiais num objeto só (um nó do GLB)."""

    def __init__(self, nome: str, pivo=(0.0, 0.0, 0.0)):
        self.nome = nome
        self.pivo = Vector(pivo)
        self.bm = bmesh.new()
        self.materiais: list[bpy.types.Material] = []

    def add(self, peca: Peca, mat: bpy.types.Material, vinco=40.0):
        """Acrescenta a peça. Quinas mais fechadas que `vinco` graus ficam marcadas; as outras, lisas."""
        if mat not in self.materiais:
            self.materiais.append(mat)
        indice = self.materiais.index(mat)
        limite = math.radians(vinco)
        for face in peca.bm.faces:
            face.material_index = indice
            face.smooth = True
        facetado = mat.name.startswith('f_')
        for aresta in peca.bm.edges:
            duas = len(aresta.link_faces) == 2
            aresta.smooth = facetado or not duas or aresta.calc_face_angle(0) <= limite
        temp = bpy.data.meshes.new('temp')
        peca.bm.to_mesh(temp)
        self.bm.from_mesh(temp)
        bpy.data.meshes.remove(temp)
        return self

    def criar(self, ponderar=True, colecao=None):
        """Cria o objeto na cena. O ponto de apoio (pivô) vira a posição do nó."""
        bmesh.ops.translate(self.bm, verts=self.bm.verts, vec=-self.pivo)
        self.bm.transform(PARA_BLENDER)
        malha = bpy.data.meshes.new(self.nome)
        self.bm.to_mesh(malha)
        self.bm.free()
        for mat in self.materiais:
            malha.materials.append(mat)
        objeto = bpy.data.objects.new(self.nome, malha)
        objeto.location = PARA_BLENDER @ self.pivo
        (colecao or bpy.context.scene.collection).objects.link(objeto)
        if ponderar and any(not m.name.startswith('f_') for m in self.materiais):
            # Normais pesadas pela área: as faces grandes ficam planas e só o chanfro faz a curva
            mod = objeto.modifiers.new('normais', 'WEIGHTED_NORMAL')
            mod.keep_sharp = True
            mod.weight = 100
            avaliado = objeto.evaluated_get(bpy.context.evaluated_depsgraph_get())
            nova = bpy.data.meshes.new_from_object(avaliado)
            objeto.modifiers.clear()
            objeto.data = nova
            nova.name = self.nome
            bpy.data.meshes.remove(malha)
        return objeto


def instancia(nome: str, original, posicao=(0.0, 0.0, 0.0), giro_y=0.0, escala=1.0):
    """Outro nó com a mesma malha: no GLB a geometria é gravada uma vez só."""
    objeto = bpy.data.objects.new(nome, original.data)
    objeto.location = PARA_BLENDER @ Vector(posicao)
    objeto.rotation_euler = (0, 0, giro_y)
    objeto.scale = (escala, escala, escala)
    bpy.context.scene.collection.objects.link(objeto)
    return objeto


# ---------- Cena, exportação e prévia ----------


def limpar_cena():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def exportar(caminho: str):
    bpy.ops.export_scene.gltf(
        filepath=caminho,
        export_format='GLB',
        export_texcoords=False,
        export_normals=True,
        export_tangents=False,
        export_vertex_color='NONE',
        export_materials='EXPORT',
        export_yup=True,
        export_apply=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_skins=False,
        export_morph=False,
    )


def previa(caminho: str, olho, alvo, largura=1400, altura=1000, lente=50.0, fundo=0x8fc4ff):
    """Desenha a cena num PNG, para conferir a forma sem abrir o site. Posições nas medidas do site."""
    cena = bpy.context.scene
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.lens = lente
    camera.location = PARA_BLENDER @ Vector(olho)
    direcao = (PARA_BLENDER @ Vector(alvo)) - camera.location
    camera.rotation_euler = direcao.to_track_quat('-Z', 'Y').to_euler()
    cena.collection.objects.link(camera)
    cena.camera = camera

    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy = 3.2
    sol.data.angle = math.radians(8)
    sol.rotation_euler = (math.radians(38), math.radians(12), math.radians(35))
    cena.collection.objects.link(sol)

    mundo = bpy.data.worlds.new('mundo')
    mundo.use_nodes = True
    fundo_no = next(n for n in mundo.node_tree.nodes if n.type == 'BACKGROUND')
    fundo_no.inputs['Color'].default_value = cor(fundo)
    fundo_no.inputs['Strength'].default_value = 1.1
    cena.world = mundo

    cena.render.engine = 'BLENDER_EEVEE'
    cena.render.resolution_x = largura
    cena.render.resolution_y = altura
    cena.render.filepath = caminho
    cena.render.image_settings.file_format = 'PNG'
    cena.view_settings.view_transform = 'Standard'
    bpy.ops.render.render(write_still=True)
    for extra in (camera, sol):
        bpy.data.objects.remove(extra)


def compactar(caminho: str):
    """Reescreve o GLB mais leve, sem precisar de decodificador no site.

    As normais passam de três números de 32 bits para três bytes (extensão KHR_mesh_quantization, que o
    Three.js lê sozinho) e saem de vez das peças facetadas, em que o site calcula a face na hora.
    """
    import json
    import struct

    import numpy as np

    dados = open(caminho, 'rb').read()
    tamanho_json = struct.unpack_from('<I', dados, 12)[0]
    gltf = json.loads(dados[20 : 20 + tamanho_json])
    inicio = 20 + tamanho_json + 8
    binario = dados[inicio : inicio + struct.unpack_from('<I', dados, 20 + tamanho_json)[0]]

    acessores, vistas, mats = gltf['accessors'], gltf['bufferViews'], gltf.get('materials', [])
    formato = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}
    quantos = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

    def ler(indice):
        a = acessores[indice]
        vista = vistas[a['bufferView']]
        n = quantos[a['type']]
        comeco = vista.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(binario, np.dtype('<' + formato[a['componentType']]), a['count'] * n, comeco).reshape(-1, n)

    # Decide o destino de cada acessor: fica como está, vira normal em bytes ou some
    usados: dict[int, str] = {}
    for malha in gltf['meshes']:
        for primitiva in malha['primitives']:
            nome = mats[primitiva['material']]['name'] if 'material' in primitiva else ''
            atributos = primitiva['attributes']
            if 'NORMAL' in atributos and nome.startswith('f_'):
                del atributos['NORMAL']
            for atributo, indice in atributos.items():
                usados[indice] = 'normal' if atributo == 'NORMAL' else 'atributo'
            usados[primitiva['indices']] = 'indice'

    novo_binario = bytearray()
    novos_acessores, novas_vistas, troca = [], [], {}
    for indice in sorted(usados):
        tipo = usados[indice]
        acessor = dict(acessores[indice])
        acessor.pop('byteOffset', None)
        matriz = ler(indice)
        vista = {'buffer': 0, 'byteOffset': len(novo_binario), 'target': 34963 if tipo == 'indice' else 34962}
        if tipo == 'normal':
            bytes_ = np.zeros((len(matriz), 4), np.int8)
            bytes_[:, :3] = np.clip(np.round(matriz * 127), -127, 127)
            conteudo = bytes_.tobytes()
            acessor.update(componentType=5120, normalized=True)
            vista['byteStride'] = 4
        else:
            conteudo = matriz.tobytes()
        vista['byteLength'] = len(conteudo)
        novo_binario += conteudo
        novo_binario += b'\0' * (-len(novo_binario) % 4)
        acessor['bufferView'] = len(novas_vistas)
        troca[indice] = len(novos_acessores)
        novas_vistas.append(vista)
        novos_acessores.append(acessor)

    for malha in gltf['meshes']:
        for primitiva in malha['primitives']:
            primitiva['attributes'] = {nome: troca[i] for nome, i in primitiva['attributes'].items()}
            primitiva['indices'] = troca[primitiva['indices']]
    gltf['accessors'], gltf['bufferViews'] = novos_acessores, novas_vistas
    gltf['buffers'] = [{'byteLength': len(novo_binario)}]
    for chave in ('extensionsUsed', 'extensionsRequired'):
        gltf[chave] = sorted({*gltf.get(chave, []), 'KHR_mesh_quantization'})

    def arredondar(valor):
        if isinstance(valor, float):
            return round(valor, 5)
        if isinstance(valor, list):
            return [arredondar(v) for v in valor]
        if isinstance(valor, dict):
            return {k: arredondar(v) for k, v in valor.items()}
        return valor

    texto = json.dumps(arredondar(gltf), separators=(',', ':')).encode()
    texto += b' ' * (-len(texto) % 4)
    total = 12 + 8 + len(texto) + 8 + len(novo_binario)
    with open(caminho, 'wb') as arquivo:
        arquivo.write(struct.pack('<4sII', b'glTF', 2, total))
        arquivo.write(struct.pack('<I4s', len(texto), b'JSON') + texto)
        arquivo.write(struct.pack('<I4s', len(novo_binario), b'BIN\0') + bytes(novo_binario))
