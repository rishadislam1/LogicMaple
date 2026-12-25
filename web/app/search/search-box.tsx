'use client'
import { go } from '../go'

import { Search } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { createDirectoryClient } from '../api/client'
import { useSettings } from '../store'
import { names, type SearchFields, type SearchResult } from './model'
import './search.css'

const api = createDirectoryClient()

export function SearchBox({ fields = {}, programme = false }: { fields?: SearchFields; programme?: boolean }) {
  const bn = useSettings().language === 'bn'
  const title = programme ? (bn ? 'প্রোগ্রাম খুঁজুন' : 'Find a programme') : (bn ? 'ক্যাটালগ খুঁজুন' : 'Search the catalogue')
  const [query, setQuery] = useState(fields.q ?? '')
  const [suggestions, setSuggestions] = useState<SearchResult[]>([])
  const [selected, setSelected] = useState(-1)
  const [focused, setFocused] = useState(false)
  const id = useId()
  const list = focused && suggestions.length > 0
  const kind = programme ? 'programmes' : fields.kind

  useEffect(() => {
    if (!focused || query.trim().length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      api.GET('/v1/search/suggest', { params: { query: { q: query.trim(), locale: bn ? 'bn' : 'en', kind } }, signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setSuggestions(data ?? []) })
        .catch(() => { if (!controller.signal.aborted) setSuggestions([]) })
    }, 220)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [query, focused, bn, kind])

  return <form action="/search" role="search" aria-label={title} className="catalogue-query" onSubmit={event => {
    if (list && suggestions[selected]) { event.preventDefault(); go(suggestions[selected].url) }
  }}>
    {Object.entries({ ...fields, kind }).map(([key, value]) => key !== 'q' && key !== 'after' && value &&
      <input key={key} type="hidden" name={key} value={value}/>) }
    <div className="searchField">
      <Search aria-hidden size={20}/>
      <input name="q" type="search" role="combobox" aria-label={title} aria-autocomplete="list"
        aria-expanded={list} aria-controls={list ? id : undefined} aria-activedescendant={list && selected >= 0 ? `${id}-${selected}` : undefined}
        placeholder={programme ? (bn ? 'বিষয় বা বিশ্ববিদ্যালয়' : 'Subject or university') : title}
        maxLength={120} value={query} onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setSelected(-1) }}
        onChange={event => { setQuery(event.target.value); setSuggestions([]); setSelected(-1); setFocused(true) }}
        onKeyDown={event => {
          if (!list) return
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSuggestions([]); setSelected(-1) }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setSelected(value => event.key === 'ArrowDown' ? (value + 1) % suggestions.length :
              (value < 0 ? suggestions.length - 1 : (value - 1 + suggestions.length) % suggestions.length))
          }
        }}/>
      <button type="submit" className="action">{bn ? 'খুঁজুন' : 'Search'}</button>
    </div>
    {list && <ul role="listbox" id={id} aria-label={bn ? 'পরামর্শ' : 'Suggestions'}>
      {suggestions.map((item, index) => <li role="option" aria-selected={selected === index} id={`${id}-${index}`} key={`${item.kind}:${item.id}`}
        onMouseDown={event => event.preventDefault()} onClick={() => go(item.url)}>
        <span>{item.title}</span><small>{names[item.kind]?.[bn ? 1 : 0]}</small>
      </li>)}
    </ul>}
  </form>
}
