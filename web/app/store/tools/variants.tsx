'use client'
import { useEffect, useState } from 'react'
import { api } from '../../eligibility/client'
import { useCopy } from '../../assessments/copy'
import type { Schema } from '../../articles/model'
import { cart, key } from '../../cart/model'

export function Variants({ tool }: { tool: string }) {
  const t = useCopy()
  const [offers, setOffers] = useState<Schema['OfferView'][]>()
  const [message, say] = useState('')
  useEffect(() => {
    api.GET('/v1/licensing/offers', { cache: 'no-store' })
      .then(r => setOffers((r.data ?? []).filter(x => x.offer.tool === tool)))
      .catch(() => setOffers([]))
  }, [tool])
  function add(offer: Schema['LicenceOffer']) {
    try {
      const items = cart()
      if (!items.some(x => x.id === offer.id)) {
        if (items.length >= 30) { say(t('Cart is full.', 'কার্ট পূর্ণ।')); return }
        sessionStorage.setItem(key, JSON.stringify([...items, { kind: offer.courses.length ? 2 : 3, id: offer.id }]))
      }
      say('added')
    } catch { say(t('Cart unavailable. Allow tab storage.', 'কার্ট খোলা যাচ্ছে না।')) }
  }
  return <section>
    <h2>{t('Buy a licence', 'লাইসেন্স কিনুন')}</h2>
    {!offers ? <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : !offers.length ? <p>{t('Not on sale at the moment.', 'এখন বিক্রি হচ্ছে না।')}</p> :
      <div className="tool-grid">{offers.map(({ offer }) => <div className="tool-card" key={offer.id}>
        <strong>{offer.title}</strong>
        <span>{t('Devices', 'ডিভাইস')}: {offer.seats}{offer.courses.length > 0 && ' · ' + t('Includes courses', 'কোর্সসহ') + ': ' + offer.courses.length}</span>
        <footer><b>৳{Number(offer.priceBdt).toLocaleString('en-BD')}</b><button onClick={() => add(offer)}>{t('Add to cart', 'কার্টে রাখুন')}</button></footer>
      </div>)}</div>}
    <p role="status">{message === 'added' ? <a href="/cart">{t('Added. Open the cart', 'যোগ হয়েছে। কার্ট দেখুন')} →</a> : message}</p>
  </section>
}
