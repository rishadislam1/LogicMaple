'use client'

import Image from 'next/image'
import { useSyncExternalStore } from 'react'
import flat from '../../src/assets/images/LogicMaple-2D.png'
import dimensional from '../../src/assets/images/LogicMaple-3D.png'
import { useSettings } from './store'

const wide = '(min-width: 560px)'
function subscribe(change: () => void) {
  const media = matchMedia(wide)
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}

export function Brand({ full = false }: { full?: boolean }) {
  const { language, theme } = useSettings()
  const showArtwork = useSyncExternalStore(subscribe, () => matchMedia(wide).matches, () => false)
  const name = <strong className="wordmark">Logic<span>Maple</span></strong>
  if (!full) return <a href="/" aria-label={language === 'en' ? 'LogicMaple home' : 'LogicMaple হোম'}>{name}</a>
  return <div className="brand">
    <div className="master">{showArtwork && <Image src={theme === 'light' ? dimensional : flat}
      unoptimized loading="eager" width={480} height={160} alt="LogicMaple — Intelligent and sustainable growth" />}</div>
    <div className="signature">{name}<small>Intelligent and sustainable growth</small></div>
  </div>
}

export function HeroArtwork() {
  const { language, theme } = useSettings()
  return <a className="hero-artwork" href="/" aria-label={language === 'en' ? 'LogicMaple home' : 'LogicMaple হোম'}>
    <Image src={theme === 'light' ? dimensional : flat} unoptimized width={540} height={180} alt="" sizes="(min-width: 1100px) 540px, 1px"/>
  </a>
}
