'use client'

export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><head><title>Page unavailable | LogicMaple</title></head>
    <body><main><h1>LogicMaple</h1><p role="alert">The page couldn’t load.</p>
      <button onClick={reset}>Try again</button> <a href="/">Back to home</a>
    </main></body></html>
}
