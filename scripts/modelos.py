"""Gera os modelos 3D do site (GLB em public/modelos) com o Blender, sem abrir a janela.

    blender -b -P scripts/modelos.py -- [casa] [produtos] [--previa PASTA]

Sem nomes, gera os dois arquivos. Com --previa, grava também imagens PNG para conferir as formas.
No dia a dia: `pnpm modelos`.
"""

import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, 'modelos'))

import casa  # noqa: E402
import comum  # noqa: E402
import produtos  # noqa: E402

SAIDA = os.path.join(os.path.dirname(AQUI), 'public', 'modelos')


def main():
    argumentos = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    pasta_da_previa = None
    if '--previa' in argumentos:
        i = argumentos.index('--previa')
        pasta_da_previa = os.path.abspath(argumentos[i + 1])
        del argumentos[i : i + 2]
        os.makedirs(pasta_da_previa, exist_ok=True)
    quais = argumentos or ['casa', 'produtos']
    os.makedirs(SAIDA, exist_ok=True)

    for nome in quais:
        modulo = {'casa': casa, 'produtos': produtos}[nome]
        comum.limpar_cena()
        modulo.montar()
        caminho = os.path.join(SAIDA, f'{nome}.glb')
        comum.exportar(caminho)
        bruto = os.path.getsize(caminho)
        comum.compactar(caminho)
        print(f'{nome}.glb: {os.path.getsize(caminho) / 1024:.0f} KB (antes de compactar, {bruto / 1024:.0f} KB)')
        if pasta_da_previa:
            modulo.previas(pasta_da_previa)


main()
