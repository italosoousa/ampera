# Ampera

Loja fictícia de materiais elétricos, feita para demonstrar um site de vendas com modelos 3D interativos.

No ar em https://italosoousa.github.io/ampera/

## O que tem

- **Casa em 3D** na página inicial: ligue os disjuntores do quadro e veja os fios correrem até as lâmpadas, os interruptores e as tomadas de cada um dos cinco circuitos.
- **Catálogo** com doze produtos, cada um com o seu modelo 3D, filtro por categoria e página própria com ficha técnica.
- **Carrinho simulado**, guardado no navegador, e **página de pagamento de demonstração** com cartão, Pix e boleto. Nenhum pagamento é feito e nenhum dado sai do navegador.
- Kits prontos por circuito, depoimentos, dúvidas frequentes e as demais seções de uma loja.

Os produtos, os preços, o endereço, os telefones, os depoimentos e os pedidos não são reais.

## Como foi feito

React 19, TypeScript e Vite. Os modelos 3D da casa e dos produtos são feitos no Blender, por scripts em `scripts/`, e chegam ao site como dois arquivos GLB em `public/modelos/`, carregados depois da página com Three.js. Os fios dos circuitos e os rolos de cabo, que mudam de cor e de bitola, continuam desenhados por código, e a versão antiga dos modelos, toda por código, fica de reserva se os arquivos não carregarem. As animações usam GSAP. As fotos da seção "Da prateleira para a obra" vêm do Unsplash, com crédito ao lado de cada uma.

## Rodar no computador

```bash
pnpm install
pnpm dev      # abre o site em modo de desenvolvimento
pnpm build    # confere os tipos e gera a pasta dist
pnpm lint     # oxlint
pnpm modelos  # refaz os arquivos de public/modelos (precisa do Blender 5 no PATH)
```

A publicação no GitHub Pages é automática a cada push na `main` (`.github/workflows/pages.yml`), com o site servido em `/ampera/`.
