'use client'

import { useState } from 'react'

const topics = [
  ['Find a European programme', 'Start with your subject, qualification country and preferred intake. Check eligibility and scholarship deadlines with each university. Programme research and planning are free.'],
  ['Explore learning', 'Use articles, chapter tutorials and public videos for free. A LogicMaple Academy course or bundle is a separate one-time purchase.'],
  ['Browse tools', 'Automation tools use one-time licences. For a recurring CSV task, list the columns you receive and the output you need before choosing a tool.'],
  ['Request a project', 'Prepare a brief for LogicMaple Studio with your business goal, intended users and deadline. Leave out passwords and private records. Custom work uses approved quotes and milestones.'],
]

export default function Home() {
  const [dark, setDark] = useState(false)
  return (
    <div data-theme={dark ? 'dark' : 'light'}>
      <header>
        <strong>Logic<span>Maple</span></strong>
        <button type="button" aria-pressed={dark} onClick={() => setDark(!dark)}>Dark mode</button>
      </header>
      <main>
        <section>
          <h1>Learn a skill. Automate a task. Build a website.</h1>
          <p>Explore European degrees, take practical courses, or work with LogicMaple to build software for your business.</p>
          <a href="#guide">Explore your options ↓</a>
        </section>
        <section id="guide" aria-labelledby="guide-title">
          <h2 id="guide-title">Where to start</h2>
          {topics.map(([title, description]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{description}</p>
            </details>
          ))}
        </section>
      </main>
      <footer><div role="img" aria-label="LogicMaple — Intelligent and sustainable growth" />
        <small>Intelligent and sustainable growth</small>
      </footer>
    </div>
  )
}
