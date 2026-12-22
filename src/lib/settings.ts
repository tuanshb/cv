/** localStorage có thể bị chặn (chế độ riêng tư), nên mọi lần đọc/ghi đều có phương án lùi. */
export function readSetting<T>(key: string, fallback: T, isValid: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(`ea:${key}`)
    if (raw === null) return fallback
    const value: unknown = JSON.parse(raw)
    return isValid(value) ? value : fallback
  } catch {
    return fallback
  }
}

export function writeSetting(key: string, value: unknown): void {
  try {
    localStorage.setItem(`ea:${key}`, JSON.stringify(value))
  } catch {
    // Không lưu được thì lựa chọn vẫn có hiệu lực tới khi đóng trang.
  }
}
