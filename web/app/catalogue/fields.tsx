import { initial, type Value, type Model, type FormSchema, type Field } from './field-model'

export function Fields({ schema, model, bn, onChange }: {
  schema: FormSchema; model: Model; bn: boolean; onChange: (model: Model) => void
}) {
  const label = (field: Field) => field.label[bn ? 1 : 0]
  function editor(field: Field, value: Value, set: (value: Value) => void, name: string) {
    if (field.type === 'id') return null
    if (field.schema) return <Fields schema={field.schema} model={(value ?? {}) as Model} bn={bn} onChange={set} />
    if (field.options) return <label>{label(field)}
      <select value={String(value ?? '')} required={!field.optional}
        onChange={event=>set(field.options?.find(option=>String(option.value)===event.target.value)?.value ?? null)}>
        <option value="">{bn?'নির্বাচন করুন':'Select'}</option>
        {field.options.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    if (field.type === 'checkbox') return <label className="cat-checkbox">
      <input type="checkbox" checked={Boolean(value)} onChange={event => set(event.target.checked)} />{label(field)}
    </label>
    return <label>{label(field)}<input type={field.type || 'text'} value={String(value ?? '')}
      maxLength={field.maxLength ?? (field.type === 'url' ? 1024 : 200)} required={name !== 'until' && !field.optional}
      step={field.type === 'number' ? 'any' : field.type === 'datetime-local' ? 1 : undefined}
      onChange={event => set(field.type==='number' ? event.target.value === '' ? null : Number(event.target.value)
        : event.target.value || (field.type === 'date' || field.optional ? null : ''))} /></label>
  }

  return <div className="cat-fields">{Object.entries(schema).map(([name, field]) => {
    if (field.visible && !field.visible(model)) return null
    const set = (value: Value) => onChange({ ...model, [name]: value })
    if (!field.many && !field.schema) return <div key={name}>{editor(field, model[name], set, name)}</div>
    if (!field.many) return <fieldset key={name}><legend>{label(field)}</legend>{editor(field, model[name], set, name)}</fieldset>
    const values = model[name] as Value[]
    const item = { ...field, many: false }
    return <fieldset key={name}><legend>{label(field)}</legend>
      {values.map((value, index) => <div className="cat-nested" key={index}>
        {editor(item, value, next => set(values.map((old, i) => i === index ? next : old)), name)}
        <button type="button" onClick={() => set(values.filter((_, i) => i !== index))}
          aria-label={(bn ? 'সরান ' : 'Remove ') + label(field) + ' ' + (index + 1)}>{bn ? 'সরান' : 'Remove'}</button>
      </div>)}
      <button type="button" disabled={values.length >= 100} onClick={() => set([...values, initial(item)])}>
        {bn ? 'যোগ করুন ' : 'Add '}{label(field)}
      </button>
    </fieldset>
  })}</div>
}
