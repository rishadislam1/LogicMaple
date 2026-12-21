import { mkdir, copyFile, readdir } from 'node:fs/promises'

const out = 'public/grade-ocr'
await mkdir(out, { recursive: true })
await copyFile('node_modules/tesseract.js/dist/worker.min.js', out + '/worker.min.js')
await copyFile('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', out + '/eng.traineddata.gz')
for (const file of await readdir('node_modules/tesseract.js-core')) {
  if (file.endsWith('-lstm.wasm.js')) await copyFile('node_modules/tesseract.js-core/' + file, out + '/' + file)
}
for (const pkg of ['tesseract.js', 'tesseract.js-core']) {
  await copyFile('node_modules/' + pkg + (pkg === 'tesseract.js' ? '/LICENSE.md' : '/LICENSE'), out + '/' + pkg + '-LICENSE.txt')
}
