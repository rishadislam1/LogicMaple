import {search,type Content} from './model'

export function Reading({content:a,preview=false}:{content:Content;preview?:boolean}){
  const bn=a.language==='bn'
  return <article className="reading" lang={a.language}>
    <p className="kicker">{a.topic} {a.series&&' / '+a.series}</p>
    {a.title&&(preview?<h2>{a.title}</h2>:<h1>{a.title}</h1>)}
    <p className="standfirst">{a.summary}</p>
    <p><strong>{a.author.name}</strong> {a.readMinutes&&<> · {a.readMinutes} {bn?'মিনিট':'min read'}</>}</p>
    {a.blocks.map((b,i)=>{
      switch(b.kind){
        case 'heading':return b.text.trim()?<h2 key={i}>{b.text}</h2>:null
        case 'callout':return <aside key={i}>{b.text}</aside>
        case 'code':return <pre key={i} tabIndex={0}><code>{b.text}</code></pre>
        case 'math':return <p key={i} role="math" aria-label={b.label||b.text}>{b.text}</p>
        case 'table':{
          const [head,...rows]=b.text.trim().split('\n').map(row=>row.split('|'))
          return <div className="scroll-table" role="region" aria-label={b.label||'Table'} key={i} tabIndex={0}>
            <table><caption>{b.label}</caption><thead><tr>{head.map((x,j)=><th scope="col" key={j}>{x}</th>)}</tr></thead>
            <tbody>{rows.map((row,n)=><tr key={n}>{row.map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div>
        }
        case 'related':case 'citation':return <p key={i}>{b.kind==='citation'?(bn?'সূত্র':'Source'):(bn?'আরও পড়ুন':'Related')} · {' '}
          {b.url?.startsWith('https://')?<a href={b.url} rel="noreferrer">{b.text}</a>:b.text}</p>
        default:return <p key={i}>{b.text}</p>
      }
    })}
    <section className="byline">{a.author.name.trim()&&<h2>{a.author.name}</h2>}<p>{a.author.bio}</p>
      {!preview&&<div className="cat-nav">{[a.author.name,a.topic,a.series,...a.tags.split(',')].map(x=>x.trim()).filter(Boolean).map((x,i)=>
        <a href={search(x)} key={i}>{x}</a>)}</div>}
    </section>
  </article>
}
