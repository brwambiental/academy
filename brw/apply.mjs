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

// Buttons: pill shape, 40px tall. Tabs, cards, small chips and the editor's formatting bar keep their shape.
edit('components/Dashboard/Shared/DashKit/buttons.ts',
  ["sm: 'h-7 px-2.5 rounded-lg", "sm: 'h-10 px-4 rounded-full"], ["md: 'h-8 px-3.5 rounded-xl", "md: 'h-10 px-4 rounded-full"],
  ["lg: 'h-9 px-4 rounded-xl", "lg: 'h-10 px-5 rounded-full"], ["icon: 'h-7 w-7 rounded-lg", "icon: 'h-10 w-10 rounded-full"])
edit('components/ui/button.tsx', ['whitespace-nowrap rounded-md', 'whitespace-nowrap rounded-full'],
  ['sm: "h-8 rounded-md px-3 ', 'sm: "h-10 px-4 '], ['lg: "h-10 rounded-md px-8"', 'lg: "h-10 px-6"'], ['default: "h-9 px-4 py-2"', 'default: "h-10 px-4"'], ['icon: "h-9 w-9"', 'icon: "h-10 w-10"'])
edit('components/Auth/AuthUI.tsx', [".replace(' h-9 ', ' h-10 ')", ''])
edit('components/Objects/AI/AIBrand.tsx', ['select-none rounded-lg', 'select-none rounded-full'], ["sm: 'h-7 ", "sm: 'h-10 "], ["md: 'h-8 ", "md: 'h-10 "], ["lg: 'h-9 ", "lg: 'h-10 "])
edit('components/Objects/StyledElements/Error/ErrorShell.tsx', ['gap-2 h-10 px-4 rounded-xl', 'gap-2 h-10 px-4 rounded-full'])
edit('components/Pages/Activity/ActivityNavBar.tsx', ["'h-10 rounded-xl px-3.5", "'h-10 rounded-full px-4"], ['inline-flex h-10 min-w-0 items-center gap-1.5 rounded-xl', 'inline-flex h-10 min-w-0 items-center gap-1.5 rounded-full'])
edit('components/Objects/Editor/Header/headerStyles.ts', ["'inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg", "'inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full"])
edit('components/Security/HeaderProfileBox.tsx', ['<li className={`rounded-lg shadow-sm transition-colors px-4 py-2', '<li className={`inline-flex h-10 items-center rounded-full shadow-sm transition-colors px-4'])
edit('components/Objects/Menus/OrgMenu.tsx', ['`lh-press rounded-full px-4 py-2 text-sm', '`lh-press inline-flex h-10 items-center rounded-full px-4 text-sm'])
for (const f of ['NewCourseButton', 'NewPodcastButton'])
  edit(`components/Objects/StyledElements/Buttons/${f}.tsx`, [/rounded-lg bg-black([^`]*?) p-2 px-5/, 'h-10 rounded-full bg-black$1 px-5'])
edit('components/LandingPages/render/baseCss.ts', ['{height:44px;padding:0 20px;font-size:.9375rem}', '{height:40px;padding:0 18px;font-size:.875rem}'], ['{height:52px;padding:0 26px;font-size:1rem}', '{height:40px;padding:0 20px;font-size:.875rem}'])

edit('app/orgs/[orgslug]/dash/paths/path/[pathuuid]/[subpage]/page.tsx', ['max-sm:h-9', 'max-sm:h-10'])

const OPEN = /<(button|Link|a|motion\.button|Button)(?=[\s>])/g
const SHAPE = /^(?:[\w-]+:)*!?(?:rounded(?:-(?:sm|md|lg|xl|2xl|full|\[.*\]))?|h-(?:\d[\d.]*|\[.*\])|py-.+|p-.+)!?$/
let pills = 0
for (const f of ['components', 'app'].flatMap((d) => fs.readdirSync(d, { recursive: true }).map((n) => d + '/' + n))) {
  if (!f.endsWith('.tsx') || /\/og\/|\.test\./.test(f)) continue
  const s = fs.readFileSync(f, 'utf8')
  let out = '', last = 0, m
  OPEN.lastIndex = 0
  while ((m = OPEN.exec(s))) {
    let i = OPEN.lastIndex
    for (let depth = 0; i < s.length; i++) {
      if (s[i] === '{') depth++
      else if (s[i] === '}') depth--
      else if (s[i] === '>' && !depth) break
    }
    const c = s.slice(m.index, i).match(/className=(?:"([^"]*)"|\{`([^`]*)`|\{(?:cn|clsx|twMerge)\(\s*(['"`])((?:(?!\3)[^])*)\3)/)
    if (!c) continue
    const v = c[1] ?? c[2] ?? c[4]
    const all = v.match(/\$\{[^}]*\}|\S+/g) || []
    const own = all.filter((x) => !x.includes(':') && !x.startsWith('$'))
    const has = (re) => own.some((x) => re.test(x))
    if (has(/^(text-start|text-left|flex-col|grid|block|absolute|justify-between|justify-start|min-w-0|h-auto|h-full|p-0|size-.+)$/)) continue
    let keep
    if (m[1] === 'Button') {
      if (has(/^w-(\d|\[)/) || !has(/^(rounded|h-|py-)/)) continue
      keep = all.filter((x) => !SHAPE.test(x))
    } else {
      if (!has(/^(bg-(black|white|neutral|gray|primary|red|green|blue|emerald|indigo|amber|rose|sky|violet|purple|orange)|border$|ring-1$)/)) continue
      if (!has(/^px-([3-9]|2\.5|\[)/) || has(/^(h-[56]|py-0\.5|py-1|text-\[1[01]px\])$/) || (has(/^rounded-full$/) && has(/^text-(xs|\[12px\])$/)) || (has(/^rounded-2xl$/) && !has(/^justify-center$/))) continue
      keep = ['h-10 rounded-full', ...all.filter((x) => !SHAPE.test(x))]
      if (!has(/^(inline-)?flex$/) && m[1] !== 'button') keep.unshift('inline-flex items-center justify-center')
      else if (has(/^(inline-)?flex$/) && !has(/^items-/)) keep.unshift('items-center')
    }
    const at = m.index + c.index + c[0].lastIndexOf(v)
    out += s.slice(last, at) + keep.join(' ')
    last = at + v.length
    pills++
  }
  if (last) fs.writeFileSync(f, out + s.slice(last))
}
if (pills < 120) throw new Error('buttons: only ' + pills + ' changed')

// Sidebar: the label leads and the icon steps back (label 95% white, icon 50%). The active row keeps a full icon.
edit('components/Dashboard/Menus/DashLeftMenu.tsx',
  ["'text-white/60 hover:bg-white/[0.04] hover:text-white/90'", "'text-white/95 hover:bg-white/[0.04] hover:text-white'"],
  ['<Icon size={18} weight="duotone" className="shrink-0" />', "<Icon size={18} weight=\"duotone\" className={cn('shrink-0 transition-opacity', !active && (collapsed ? 'opacity-70 group-hover/row:opacity-100' : 'opacity-50 group-hover/row:opacity-80'))} />"],
  ['text-white/35 hover:text-white/70 hover:bg-white/[0.04]', 'text-white/95 hover:text-white hover:bg-white/[0.04]'],
  ['<DotsThree size={18} weight="bold" className="shrink-0" />', '<DotsThree size={18} weight="bold" className="shrink-0 opacity-50 transition-opacity group-hover/row:opacity-80" />'],
  ['text-[11px] font-medium text-white/35 truncate', 'text-[11px] font-medium text-white/55 truncate'],
  ["quiet && 'opacity-50 transition-opacity hover:opacity-100 focus-within:opacity-100'", "quiet && ''"])
edit('components/Dashboard/Menus/DashMobileMenu.tsx',
  ['rounded-lg bg-white/[0.06] text-white/70">', 'rounded-lg bg-white/[0.06] text-white/50">'], ['text-[15px] font-medium text-white/85">', 'text-[15px] font-medium text-white/95">'])
edit('components/LandingPages/render/baseCss.ts', ['{height:36px;padding:0 14px;font-size:.875rem}', '{height:40px;padding:0 18px;font-size:.875rem}'])

// Phones: action buttons match the 52px fields. The top bar's button stays at 40px.
edit('components/Objects/Menus/OrgMenu.tsx', ['`lh-press inline-flex h-10 items-center rounded-full', '`lh-nav-action lh-press inline-flex h-10 items-center rounded-full'])
edit('styles/globals.css', [/$/, '\n@media (max-width: 767px) {\n  :is(button, a).h-10.rounded-full:not(.w-10, .min-w-10, .lh-nav-action) { height: 52px; }\n}\n'])
edit('components/LandingPages/render/baseCss.ts', ['text-decoration:underline;text-underline-offset:3px}', 'text-decoration:underline;text-underline-offset:3px}\n@container lhp (max-width:639px){:where(.lhp-btn:not([data-variant=link])){height:52px}}'])

// Signup rules: no account without an invitation, and no code or links in people's names.
edit('../api/src/routers/users.py',
  [/^    return await create_user_without_org\(.*$/m, '    raise HTTPException(status_code=403, detail="You need an invite to join this organization")'])
const check = `    _plain_names = field_validator("username", "first_name", "last_name")(_plain_name)

`
edit('../api/src/db/users.py',
  ['from pydantic import BaseModel', 'from fastapi import HTTPException\nfrom pydantic import BaseModel'],
  ['class UserCreate(UserBase):', `def _plain_name(value):
    if value and (any(c in "<>" or ord(c) < 32 for c in value) or "://" in value):
        raise HTTPException(status_code=400, detail="Nome inválido: não use links nem os sinais < e >.")
    return value


class UserCreate(UserBase):`],
  ['class UserUpdate(UserBase):', check.trimEnd() + '\n\n\nclass UserUpdate(UserBase):'],
  ['class UserUpdatePassword(SQLModel):', check.trimEnd() + '\n\n\nclass UserUpdatePassword(SQLModel):'])

// Wrong passwords: the account pauses after 3, even when they all come from one address.
edit('../api/src/services/security/account_lockout.py',
  ['MAX_FAILED_ATTEMPTS = 10', 'MAX_FAILED_ATTEMPTS = 3'],
  ['MIN_DISTINCT_IPS_FOR_LOCK = 2', 'MIN_DISTINCT_IPS_FOR_LOCK = 1'])
