'use client'
import { useState } from 'react'
import { useCopy } from '../../assessments/copy'
import { clean, columns, rows, type Column } from './clean'
import '../../courses/academy.css'
import './demo.css'

export default function Page() {
  const t = useCopy()
  const [kept, setKept] = useState<Column[]>([...columns])
  const [key, setKey] = useState<Column | 'all'>('email')
  const [ignoreCase, setIgnoreCase] = useState(true)
  const result = clean(kept, key, ignoreCase)
  const title = t('CSV Cleanup demo', 'CSV পরিষ্কারের ডেমো')
  const toggle = (column: Column) => setKept(current =>
    columns.filter(x => x === column ? !current.includes(x) : current.includes(x)))
  const table = (caption: string, head: readonly string[], body: readonly (readonly string[])[]) =>
    <div className="demo-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table><caption>{caption}</caption>
        <thead><tr>{head.map(x => <th key={x} scope="col">{x}</th>)}</tr></thead>
        <tbody>{body.map((row, i) => <tr key={i}>{row.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody>
      </table>
    </div>

  return <section className="academy csv-demo"><title>{title + ' | LogicMaple'}</title>
    <header className="academy-hero"><strong>LogicMaple</strong><h1>{title}</h1>
      <p>{t('A free preview with made-up rows. There is nothing to upload: the real tool cleans your files on your own computer.',
        'কাল্পনিক তথ্য দিয়ে বিনামূল্যে প্রিভিউ। কিছু আপলোড করতে হয় না: আসল টুলটি আপনার নিজের কম্পিউটারেই ফাইল পরিষ্কার করে।')}</p>
    </header>
    {table(t('Sample input', 'নমুনা ইনপুট'), columns, rows)}
    <fieldset><legend>{t('Columns to keep', 'যেসব কলাম থাকবে')}</legend>
      {columns.map(column => <label key={column}>
        <input type="checkbox" checked={kept.includes(column)} disabled={kept.length === 1 && kept.includes(column)}
          onChange={() => toggle(column)} /> {column}
      </label>)}
    </fieldset>
    <p className="academy-bar">
      <label>{t('Find duplicates by', 'ডুপ্লিকেট খুঁজুন')}{' '}
        <select value={key === 'all' || kept.includes(key) ? key : 'all'} onChange={e => setKey(e.target.value as Column | 'all')}>
          <option value="all">{t('All kept columns', 'সব রাখা কলাম')}</option>
          {kept.map(column => <option key={column} value={column}>{column}</option>)}
        </select>
      </label>
      <label><input type="checkbox" checked={ignoreCase} onChange={e => setIgnoreCase(e.target.checked)} />{' '}
        {t('Ignore letter case', 'ছোট-বড় হাতের অক্ষর উপেক্ষা করুন')}</label>
    </p>
    <h2>{t('Validation report', 'যাচাই প্রতিবেদন')}</h2>
    <p role="status" data-testid="report">{t(
      `${rows.length} rows in, ${result.output.length} rows out, ${result.duplicates.length} duplicates removed, ${result.neutralized} formulas neutralized.`,
      `ইনপুট সারি ${rows.length}, আউটপুট সারি ${result.output.length}, বাদ পড়া ডুপ্লিকেট ${result.duplicates.length}, নিষ্ক্রিয় করা সূত্র ${result.neutralized}।`)}</p>
    {result.duplicates.length
      ? <ul>{result.duplicates.map(x => <li key={x.line}>{t(`Line ${x.line} repeats line ${x.of}`, `লাইন ${x.line} লাইন ${x.of}-এর পুনরাবৃত্তি`)}: {x.key.join(' · ')}</li>)}</ul>
      : <p>{t('No duplicates with these settings.', 'এই সেটিংসে কোনো ডুপ্লিকেট নেই।')}</p>}
    {table(t('Cleaned preview', 'পরিষ্কার করা প্রিভিউ'), kept, result.output)}
    <h2>{t('Cleaned CSV text', 'পরিষ্কার করা CSV')}</h2>
    <pre tabIndex={0} aria-label={t('Cleaned CSV text', 'পরিষ্কার করা CSV')}>{result.csv}</pre>
  </section>
}
