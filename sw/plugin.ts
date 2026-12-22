import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'

/** Sinh dist/sw.js với danh sách file cần lưu sẵn; phiên bản đổi khi nội dung bất kỳ file nào đổi. */
export function serviceWorker(): Plugin {
  let outDir = 'dist'
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).split(sep).join('/'))
        .filter((f) => f !== 'sw.js' && !f.includes('/lessons/') && !/^(audio|images)\//.test(f))
        .sort()
      const template = readFileSync(join(import.meta.dirname, 'sw.js'), 'utf8')
      const hash = createHash('sha256').update(template)
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)))
      const urls = files.map((f) => (f === 'index.html' ? './' : `./${f}`))
      writeFileSync(
        join(outDir, 'sw.js'),
        template
          .replace("'__PRECACHE__'", JSON.stringify(urls))
          .replace('__VERSION__', hash.digest('hex').slice(0, 12)),
      )
    },
  }
}
