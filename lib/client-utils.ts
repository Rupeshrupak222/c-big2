export function suppressHydrationWarning() {
  if (typeof window !== 'undefined') {
    const style = document.createElement('style')
    style.innerHTML = `
      /* Suppress hydration warnings from browser extensions */
      [bis_register],
      [bis_skin_checked] {
        /* Browser extension attributes - ignore for hydration */
      }
    `
    document.head.appendChild(style)
  }
}