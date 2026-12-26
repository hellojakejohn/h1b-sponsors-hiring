// Rebuilds README.md and h1b-sponsors-hiring.csv from ReWork's daily list. No dependencies.
import { readFile, writeFile } from 'node:fs/promises'

const SOURCE = process.env.LIST_URL ?? 'https://rework.careers/h1b-sponsors-hiring/list.csv'
const TAG = '?ref=github'

export function parseCsv(text) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (ch !== '\r') cell += ch
  }
  return rows
}

const md = (s) => s.replace(/^'/, '').replace(/[\\|[\]<>*_`]/g, '\\$&')
const num = (n) => Number(n).toLocaleString('en-US')

const res = await fetch(SOURCE)
if (!res.ok) throw new Error(`list answered ${res.status}`)
const csv = await res.text()
const [head, ...rows] = parseCsv(csv)
// Keep yesterday's list rather than publish a broken one.
if (head.join() !== 'company,open_us_jobs,h1b_approvals,jobs_url' || rows.length < 50) throw new Error(`unexpected list: ${rows.length} rows`)

const jobs = rows.reduce((n, r) => n + Number(r[1]), 0)
const today = new Date().toISOString().slice(0, 10)
const table = rows.map(([company, open, h1b, url]) => `| [${md(company)}](${url}${TAG}) | ${num(open)} | ${num(h1b)} |`).join('\n')
const template = await readFile(new URL('./README.template.md', import.meta.url), 'utf8')
const readme = template
  .replaceAll('{{companies}}', num(rows.length))
  .replaceAll('{{jobs}}', num(jobs))
  .replaceAll('{{date}}', today)
  .replace('{{table}}', () => table)
await writeFile(new URL('./README.md', import.meta.url), readme)
await writeFile(new URL('./h1b-sponsors-hiring.csv', import.meta.url), csv)
console.log(`${rows.length} companies, ${jobs} open US jobs`)
