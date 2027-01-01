import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { RefObject } from 'react'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/** Faz os elementos marcados com data-revelar surgirem quando a rolagem chega neles.
    data-revelar="cresce" entra crescendo; os demais sobem. Quem pede menos movimento vê tudo parado no lugar. */
export function useRevelar(raiz: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const alvos = gsap.utils.toArray<HTMLElement>('[data-revelar]', raiz.current)
        if (alvos.length === 0) return
        const crescem = alvos.filter((alvo) => alvo.dataset.revelar === 'cresce')
        const sobem = alvos.filter((alvo) => alvo.dataset.revelar !== 'cresce')
        // Só a opacidade, sem visibility: hidden. Escondido de verdade, o botão sairia da ordem do Tab
        // e quem navega pelo teclado pularia as seções que ainda não apareceram.
        if (sobem.length > 0) gsap.set(sobem, { opacity: 0, y: 32 })
        if (crescem.length > 0) gsap.set(crescem, { opacity: 0, scale: 0.92, y: 16 })
        ScrollTrigger.batch(alvos, {
          start: 'top 90%',
          once: true,
          onEnter: (lote) =>
            gsap.to(lote, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.7,
              ease: 'power3.out',
              stagger: 0.07,
              overwrite: true,
            }),
        })
      })
    },
    { scope: raiz },
  )
}
