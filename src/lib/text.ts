/**
 * Chuẩn hoá để so khớp: bỏ hoa/thường, bỏ dấu tiếng Việt, đưa dấu nháy cong
 * và dấu ba chấm mà bàn phím iPhone tự chèn về dạng thường.
 */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[–—]/g, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const numberFormat = new Intl.NumberFormat('vi-VN')

export function formatNumber(n: number): string {
  return numberFormat.format(n)
}

/** Bỏ ký hiệu chỉ chỗ trống và ngoặc để giọng máy đọc tự nhiên. */
export function speakable(phrase: string): string {
  return phrase
    .replace(/\[blank\]/gi, ' ')
    .replace(/[~()"]/g, ' ')
    .replace(/\s+\/\s+/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .trim()
}
