import Dexie, { type EntityTable } from 'dexie'

export interface StarRow {
  /** `<bộ>:<id cụm>`, để sao của các bộ không lẫn nhau. */
  key: string
  collection: string
  phraseId: number
  starredAt: number
}

export const db = new Dexie('everyday-american') as Dexie & {
  stars: EntityTable<StarRow, 'key'>
}

db.version(1).stores({ stars: 'key, collection' })
