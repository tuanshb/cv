import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { CollectionInfo } from '../src/lib/types'
import { buildCollection } from './lib/build'
import { checkSource } from './lib/checks'
import { foreignFor } from './lib/foreign'
import { buildGrammar, checkGrammar, packFigure, readGrammar } from './lib/grammar'
import { OUT_DIR, readCollection, readCollections } from './lib/source'
import { buildWords, checkWords, IMAGE_DIR, packImages, readWords } from './lib/words'

function build(info: CollectionInfo) {
  if (info.kind === 'words') {
    const src = readWords(info.id)
    return {
      errors: checkWords(src),
      total: src.words.length,
      lessons: src.lessons.length,
      files: () => buildWords(src, foreignFor(info.id)),
      images: () => src.lessons.flatMap((l) => packImages(l, src.images) ?? []),
    }
  }
  if (info.kind === 'grammar') {
    const src = readGrammar(info.id)
    return {
      errors: checkGrammar(src),
      total: src.topics.length,
      lessons: src.lessons.length,
      files: () => buildGrammar(src, foreignFor(info.id)),
      images: () => src.lessons.flatMap((l) => packFigure(l.id, src.images) ?? []),
    }
  }
  const src = readCollection(info.id)
  return {
    errors: checkSource(src),
    total: src.phrases.length,
    lessons: src.lessons.length,
    files: () => buildCollection(src, foreignFor(info.id)),
  }
}

const built = readCollections().map((info) => {
  if (info.status !== 'ready') return { info, files: {}, images: [] }
  const { errors, total, lessons, files, images } = build(info)
  if (errors.length > 0) {
    console.error(`Dữ liệu ${info.id} có ${errors.length} lỗi:\n${errors.join('\n')}`)
    process.exit(1)
  }
  console.log(`${info.id}: ${total} mục, ${lessons} bài học`)
  return { info: { ...info, total }, files: files(), images: images?.() ?? [] }
})

// Chỉ ghi sau khi mọi bộ đều hợp lệ, để không để lại dữ liệu dở dang.
for (const dir of [OUT_DIR, IMAGE_DIR]) rmSync(dir, { recursive: true, force: true })
const write = (path: string, content: string) => {
  const full = join(OUT_DIR, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}
for (const { info, files } of built)
  for (const [name, content] of Object.entries(files)) write(`${info.id}/${name}`, content)
for (const { info, images } of built) {
  if (images.length > 0) mkdirSync(join(IMAGE_DIR, info.id), { recursive: true })
  for (const { name, content } of images) writeFileSync(join(IMAGE_DIR, info.id, name), content)
}
write('collections.json', `${JSON.stringify(built.map((b) => b.info), null, 2)}\n`)
