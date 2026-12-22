import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { buildCollection } from './lib/build'
import { checkSource } from './lib/checks'
import { OUT_DIR, readCollection, readCollections } from './lib/source'

const built = readCollections().map((info) => {
  if (info.status !== 'ready') return { info, files: {} }
  const src = readCollection(info.id)
  const errors = checkSource(src)
  if (errors.length > 0) {
    console.error(`Dữ liệu ${info.id} có ${errors.length} lỗi:\n${errors.join('\n')}`)
    process.exit(1)
  }
  console.log(`${info.id}: ${src.phrases.length} cụm, ${src.lessons.length} bài học`)
  return { info: { ...info, total: src.phrases.length }, files: buildCollection(src) }
})

// Chỉ ghi sau khi mọi bộ đều hợp lệ, để không để lại dữ liệu dở dang.
rmSync(OUT_DIR, { recursive: true, force: true })
const write = (path: string, content: string) => {
  const full = join(OUT_DIR, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}
for (const { info, files } of built)
  for (const [name, content] of Object.entries(files)) write(`${info.id}/${name}`, content)
write('collections.json', `${JSON.stringify(built.map((b) => b.info), null, 2)}\n`)
