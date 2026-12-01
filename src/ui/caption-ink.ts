const rounded = (value:number) => Math.round(value * 100) / 100

function paintedLines(caption:HTMLElement) {
  const text = caption.firstChild
  const marker = caption.querySelector('.caption-baseline')
  if (!(text instanceof Text) || !marker) return []
  const baseline = marker.getBoundingClientRect().top
  const range = document.createRange()
  range.selectNode(text)
  const rectangles = range.getClientRects()
  if (rectangles.length <= 1) return [{text:text.data,baseline}]

  // Wrapped settings labels use the same line spacing as their DOM text.
  const lastTop = rectangles[rectangles.length - 1].top
  const lines = new Map<number,string>()
  let offset = 0
  for (const character of text.data) {
    range.setStart(text,offset)
    offset += character.length
    range.setEnd(text,offset)
    const rect = range.getBoundingClientRect()
    if (rect.width) lines.set(rect.top,(lines.get(rect.top) ?? '') + character)
  }
  return [...lines].map(([top, value])=>({text:value,baseline:baseline + top - lastTop}))
}

export function createCaptionInkAlignment(host:HTMLElement): () => void {
  const canvasContext = document.createElement('canvas').getContext('2d')
  if (!canvasContext) return () => {}
  const context = canvasContext
  let pending = 0

  function align() {
    pending = 0
    const offsets = new Map<HTMLElement,number>()
    for (const group of host.querySelectorAll<HTMLElement>('[data-ink-group]')) {
      if (!group.getClientRects().length) continue
      const control = group.closest('button,.setting-language-face,label')
      if (!control) continue
      const captions = group.matches('[data-ink-caption]')
        ? [group] : [...group.querySelectorAll<HTMLElement>('[data-ink-caption]')]
      let top = Infinity
      let bottom = -Infinity
      for (const caption of captions) {
        const style = getComputedStyle(caption)
        context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const stroke = (parseFloat(style.webkitTextStrokeWidth) || 0) / 2
        for (const line of paintedLines(caption)) {
          const ink = context.measureText(line.text)
          top = Math.min(top,line.baseline - ink.actualBoundingBoxAscent - stroke)
          bottom = Math.max(bottom,line.baseline + ink.actualBoundingBoxDescent + stroke)
        }
      }
      if (!Number.isFinite(top + bottom)) continue
      const bounds = control.getBoundingClientRect()
      const previous = parseFloat(group.style.getPropertyValue('--caption-ink-y')) || 0
      const shift = previous + (bounds.top + bounds.bottom - top - bottom) / 2
      offsets.set(group,rounded(shift))
    }
    for (const [group,shift] of offsets) group.style.setProperty('--caption-ink-y',`${shift}px`)
  }

  function schedule() {
    if (!pending) pending = requestAnimationFrame(align)
  }
  window.addEventListener('resize',schedule)
  document.fonts.addEventListener('loadingdone',schedule)
  return schedule
}
