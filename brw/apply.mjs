// Applies the BRW changes to LearnHouse 2.0.1. Run inside apps/web. Stops if the source changed.
import fs from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as lucide from 'lucide-react'

const edit = (file, ...pairs) => {
  let s = fs.readFileSync(file, 'utf8')
  for (const [from, to] of pairs) {
    const next = s.replace(from, to)
    if (next === s) throw new Error(`${file}: not found: ${from}`)
    s = next
  }
  fs.writeFileSync(file, s)
}
const inner = (n) => renderToStaticMarkup(createElement(lucide[n])).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/><\/(path|circle|rect|line|polyline)>/g, '/>')
const open = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`

edit('package.json',
  ['"@phosphor-icons/react": "^2.1.10",', '"@phosphor-icons/react": "file:./vendor/lucide-bridge",'],
  [/("lucide-react": "[^"]*",)/, '$1\n    "phosphor-original": "npm:@phosphor-icons/react@2.1.10",'])

// Menus: Portuguese, Spanish and English. The other languages stay in the system, hidden.
edit('lib/languages.ts',
  ['export const AVAILABLE_LANGUAGES: Language[] = [', 'export const ALL_LANGUAGES: Language[] = ['],
  ["nativeName: 'Português'", "nativeName: 'Português (Brasil)'"],
  ['export const getLanguageByCode', "const SHOWN_LANGUAGES = ['pt', 'es', 'en']\n\nexport const AVAILABLE_LANGUAGES: Language[] = SHOWN_LANGUAGES.flatMap((code) =>\n  ALL_LANGUAGES.filter((language) => language.code === code)\n)\n\nexport const getLanguageByCode"],
  ['return AVAILABLE_LANGUAGES.find', 'return ALL_LANGUAGES.find'])
for (const f of ['components/Security/HeaderProfileBox.tsx', 'app/home/home.tsx'])
  edit(f, ['{t(language.translationKey)} ({language.nativeName})', '{language.nativeName}'])

// Icons drawn by hand in the source.
const handle = ['Plus', 'GripVertical', 'RotateCcw', 'Copy', 'Clipboard', 'Trash2']
edit('components/Objects/Editor/Extensions/DragHandle/DragHandle.tsx',
  [/<svg width="14" height="14" viewBox="0 0 256 256" fill="currentColor">[\s\S]*?<\/svg>/g, () => open(14) + inner(handle.shift()) + '</svg>'])
edit('components/Objects/Editor/Blocks/media/mediaDropPlugin.ts',
  ...Object.entries({ image: 'Image', video: 'Video', audio: 'Headphones', pdf: 'FileText' }).map(([k, n]) => [new RegExp(`^  ${k}: '[^']*',?$`, 'm'), `  ${k}: '${inner(n)}',`]),
  [/return `<svg width="20"[^`]*`/, () => 'return `' + open(20) + '${ICONS[kind]}</svg>`'])
edit('components/Dashboard/Pages/Users/OrgUsers/OrgUsers.tsx',
  [/viewBox='0 0 256 256'%3E%3Cpath fill='%23a3a3a3' d='[^']*'\/%3E/, "viewBox='0 0 24 24' fill='none' stroke='%23a3a3a3' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E"])

// Typeface: Google Sans Flex everywhere, served by the app itself (next/font).
edit('app/layout.tsx', [/Wix_Madefor_Text/g, 'Google_Sans_Flex'], ["subsets: ['latin'],", "subsets: ['latin', 'latin-ext'],"])
edit('lib/fonts.ts', ["DEFAULT_FONT = 'Wix Madefor Text'", "DEFAULT_FONT = 'Google Sans Flex'"], ["  'IBM Plex Sans',", "  'Google Sans Flex',\n  'IBM Plex Sans',"])
edit('styles/globals.css', [/'Wix Madefor Text'/g, "'Google Sans Flex'"])

// Weight: nothing heavier than 500. Share images (og) keep theirs: they load a fixed font file.
edit('styles/globals.css', ['@theme {', '@layer base {\n  b, strong { font-weight: 500; }\n}\n@theme {\n  --font-weight-semibold: 500;\n  --font-weight-bold: 500;\n  --font-weight-extrabold: 500;\n  --font-weight-black: 500;'])
let light = 0
for (const f of ['components', 'app', 'styles'].flatMap((d) => fs.readdirSync(d, { recursive: true }).map((n) => d + '/' + n))) {
  if (!/\.(tsx?|css)$/.test(f) || /\/og\/|\.test\./.test(f)) continue
  const from = fs.readFileSync(f, 'utf8')
  const to = from.replace(/((?:font-weight|fontWeight):\s*['"]?)(?:[6-9]00|bold)\b/g, (_, a) => a + '500')
  if (to !== from) { fs.writeFileSync(f, to); light++ }
}
if (light < 10) throw new Error('weight: only ' + light + ' files changed')

// Brazilian Portuguese: rewrites the texts that came in European Portuguese (pt-br.txt), web and emails.
const texts = { web: {}, email: {} }
let section, prefix = ''
for (const line of fs.readFileSync('vendor/pt-br.txt', 'utf8').split('\n')) {
  if (!line || line[0] === '#') continue
  if (line[0] === '[') section = texts[line.slice(1, -1)]
  else if (line[0] === '@') prefix = line.slice(1)
  else section[prefix + line.slice(0, line.indexOf(' = '))] = line.slice(line.indexOf(' = ') + 3)
}
const vars = (s) => (s.match(/\{+\w+\}+|<\/?\w+>/g) || []).sort().join()
const pt = JSON.parse(fs.readFileSync('locales/pt.json', 'utf8'))
for (const [key, text] of Object.entries(texts.web)) {
  const path = key.split('.'), last = path.pop()
  const parent = path.reduce((o, k) => o?.[k], pt)
  if (typeof parent?.[last] !== 'string' || vars(parent[last]) !== vars(text)) throw new Error('pt-br web: ' + key)
  parent[last] = text
}
fs.writeFileSync('locales/pt.json', JSON.stringify(pt, null, 2) + '\n')
const mail = '../api/src/services/email/translations.py'
const py = fs.readFileSync(mail, 'utf8')
const start = py.indexOf('\n    "pt": {\n        "account_creation'), end = py.indexOf('\n    },', start) + 1
if (start < 0) throw new Error('pt-br email: block not found')
let block = py.slice(start, end)
for (const [key, text] of Object.entries(texts.email)) {
  const at = block.indexOf(`"${key}": "`), to = block.indexOf('\n', at)
  const old = block.slice(at, to)
  if (at < 0 || !old.endsWith('",') || vars(old) !== vars(text)) throw new Error('pt-br email: ' + key)
  block = block.slice(0, at) + `"${key}": ${JSON.stringify(text)},` + block.slice(to)
}
fs.writeFileSync(mail, py.slice(0, start) + block + py.slice(end))
