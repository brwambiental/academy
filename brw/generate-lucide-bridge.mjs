// Generates vendor/lucide-bridge: a drop-in replacement for @phosphor-icons/react
// that draws Lucide icons. Map: vendor/lucide-bridge.map.txt (Phosphor name, Lucide name).
// Run again after upgrading LearnHouse: node vendor/generate-lucide-bridge.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as lucide from 'lucide-react'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.dirname(here)
const out = path.join(here, 'lucide-bridge')
const map = Object.fromEntries(fs.readFileSync(path.join(here, 'lucide-bridge.map.txt'), 'utf8').split('\n').filter(Boolean).map((l) => l.split(' ')))
// Lucide has no brand logos: these keep the original drawing.
const brand = (n) => /Logo$/.test(n) && !map[n]
// Solid controls and on/off marks: weight="fill" must still look filled.
const solid = new Set(['Star', 'StarFour', 'Heart', 'BookmarkSimple', 'Play', 'Pause', 'Stop', 'Circle', 'FastForward', 'SkipBack', 'SkipForward', 'PushPin', 'ThumbsUp', 'Flag'])

const used = new Set()
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', '.next', 'vendor'].includes(e.name)) continue
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.(tsx?|m?js)$/.test(e.name)) {
      for (const m of fs.readFileSync(p, 'utf8').matchAll(/(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]@phosphor-icons\/react['"]/g))
        for (const x of m[1].replace(/\/\/[^\n]*/g, '').split(',')) {
          const n = x.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()
          if (n) used.add(n)
        }
    }
  }
}
walk(web)
for (const t of ['Icon', 'IconProps', 'IconWeight', 'IconContext']) used.delete(t)

const file = (n) => {
  const f = n.replace(/([a-z])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/([a-zA-Z])(\d)/g, '$1-$2').toLowerCase()
  return fs.existsSync(path.join(web, 'node_modules/lucide-react/dist/esm/icons', f + '.mjs')) ? f : null
}
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(path.join(out, 'icons'), { recursive: true })
const missing = []
const names = [...used].sort()
for (const n of names) {
  if (brand(n)) {
    fs.writeFileSync(path.join(out, 'icons', n + '.mjs'), `export { ${n} } from 'phosphor-original'\n`)
    continue
  }
  const target = map[n] || n
  const f = lucide[target] && file(target)
  if (!f) { missing.push(`${n} -> ${target}`); continue }
  fs.writeFileSync(path.join(out, 'icons', n + '.mjs'),
    `import L from 'lucide-react/icons/${f}'\nimport { bridge } from '../bridge.mjs'\nexport const ${n} = /*#__PURE__*/ bridge(L, '${n}'${solid.has(n) ? ', true' : ''})\n`)
}
if (missing.length) { console.error('No Lucide icon for:\n' + missing.join('\n')); process.exit(1) }

fs.writeFileSync(path.join(out, 'context.mjs'), `import { createContext } from 'react'\nexport const IconContext = /*#__PURE__*/ createContext({ size: '1em' })\n`)
fs.writeFileSync(path.join(out, 'bridge.mjs'), `import { createElement, forwardRef, useContext } from 'react'
import { IconContext } from './context.mjs'

const STROKE = { thin: 1.25, light: 1.5 }

/** Phosphor's props (weight, mirrored, alt, 1em default size) on a Lucide icon. */
export function bridge(L, name, solid) {
  const Icon = forwardRef(function Icon(props, ref) {
    const { weight = 'regular', mirrored, alt, size = '1em', color, style, children, ...rest } = { ...useContext(IconContext), ...props }
    const p = { strokeWidth: STROKE[weight] || 2, ...rest, ref, size }
    if (color) p.color = color
    if (solid && weight === 'fill' && !p.fill) p.fill = color || 'currentColor'
    if (style || mirrored) p.style = mirrored ? { transform: 'scale(-1, 1)', ...style } : style
    if (alt) p.role = p.role || 'img'
    const kids = [alt && createElement('title', { key: 'alt' }, alt), children].filter(Boolean)
    return createElement(L, p, ...kids)
  })
  Icon.displayName = name
  return Icon
}
`)
fs.writeFileSync(path.join(out, 'index.mjs'), `export { IconContext } from './context.mjs'\n` + names.map((n) => `export { ${n} } from './icons/${n}.mjs'`).join('\n') + '\n')
fs.writeFileSync(path.join(out, 'index.d.ts'), `import type { ComponentPropsWithoutRef, Context, ForwardRefExoticComponent, RefAttributes } from 'react'
export type IconWeight = 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone'
export interface IconProps extends ComponentPropsWithoutRef<'svg'> { alt?: string; color?: string; size?: string | number; weight?: IconWeight; mirrored?: boolean }
export type Icon = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>
export declare const IconContext: Context<IconProps>
` + names.map((n) => `export declare const ${n}: Icon`).join('\n') + '\n')
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify({
  name: '@phosphor-icons/react', version: '2.1.10-lucide.1', license: 'MIT', type: 'module', sideEffects: false,
  main: './index.mjs', module: './index.mjs', types: './index.d.ts',
  exports: { '.': { types: './index.d.ts', default: './index.mjs' } },
}, null, 2) + '\n')
console.log(`${names.length} icons: ${names.filter((n) => !brand(n)).length} Lucide, ${names.filter(brand).length} brand logos kept`)
