/**
 * The Google Fonts family in what someone typed or pasted: a family name
 * (`Cormorant Garamond`), its page (`fonts.google.com/specimen/Cormorant+Garamond`)
 * or a stylesheet link (`…/css2?family=Cormorant+Garamond:wght@400`).
 * `null` when there's no family name in it.
 */
export function parseGoogleFontInput(input: string): string | null {
  const text = input.trim()
  const specimen = /fonts\.google\.com\/specimen\/([^/?#]+)/.exec(text)
  const param = /[?&]family=([^:&]+)/.exec(text)
  const raw = specimen?.[1] ?? param?.[1] ?? text
  let family: string
  try {
    family = decodeURIComponent(raw.replaceAll('+', ' '))
  } catch {
    return null
  }
  family = family.replaceAll(/\s+/g, ' ').trim()
  return /^[a-z0-9][a-z0-9 ]{0,59}$/i.test(family) ? family : null
}

/**
 * Adds a Google Font's stylesheet to the page (once) and loads the font.
 * Whether it loaded — false for a family Google doesn't have.
 */
export async function loadGoogleFont(args: {
  family: string
  url: string
}): Promise<boolean> {
  let link = document.querySelector<HTMLLinkElement>(
    `link[data-google-font="${CSS.escape(args.family)}"]`,
  )
  if (!link) {
    const added = document.createElement('link')
    added.rel = 'stylesheet'
    added.href = args.url
    added.dataset.googleFont = args.family
    const loaded = new Promise<boolean>((resolve) => {
      added.addEventListener('load', () => resolve(true), { once: true })
      added.addEventListener('error', () => resolve(false), { once: true })
    })
    document.head.appendChild(added)
    link = added
    if (!(await loaded)) {
      link.remove()
      return false
    }
  }
  try {
    const faces = await document.fonts.load(`16px "${args.family}"`)
    return faces.length > 0
  } catch {
    return false
  }
}

/** The stylesheet for a family — the same URL the server stores. */
export function googleFontUrl(args: { family: string }): string {
  return `https://fonts.googleapis.com/css2?family=${args.family.replaceAll(' ', '+')}&display=swap`
}
