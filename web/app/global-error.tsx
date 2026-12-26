'use client'

// Replaces the whole document, so the store is not available: both languages are shown.
export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><head><title>Page unavailable | LogicMaple</title></head>
    <body><main><h1>LogicMaple</h1><p role="alert">The page couldn’t load. <span lang="bn">পৃষ্ঠাটি লোড হয়নি।</span></p>
      <button onClick={reset}>Try again · <span lang="bn">আবার চেষ্টা</span></button> <a href="/">Back to home · <span lang="bn">হোমে ফিরুন</span></a>
    </main></body></html>
}
