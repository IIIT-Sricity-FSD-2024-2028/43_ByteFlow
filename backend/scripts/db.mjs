// Project-local PostgreSQL 17 cluster in backend/.pgdata. No system service, no sudo.
// Adapted from the original FarmOps scripts/pg-local.mjs, on its own port and database.
import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {chmodSync, existsSync, readFileSync, writeFileSync, appendFileSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const data = join(root, '.pgdata'), secret = join(root, '.pgpassword'), env = join(root, '.env')
const port = '55433', user = 'farmops', database = 'farmops_dev'
const exe = process.platform === 'win32' ? '.exe' : ''

const bin = [
  process.env.PGBIN,
  'C:/Program Files/PostgreSQL/17/bin',
  '/opt/homebrew/opt/postgresql@17/bin',
  '/usr/local/opt/postgresql@17/bin',
  '/usr/lib/postgresql/17/bin'
].find(dir => dir && existsSync(join(dir, 'initdb' + exe)))
if (!bin) fail('PostgreSQL 17 not found. Install it (brew install postgresql@17) or set PGBIN.')

function fail(message) { console.error(message); process.exit(1) }
function run(tool, args, options = {}) {
  // LC_ALL avoids the macOS "postmaster became multithreaded" startup failure.
  const result = spawnSync(join(bin, tool + exe), args, {encoding: 'utf8', ...options, env: {...(options.env ?? process.env), LC_ALL: 'C'}})
  if (result.status !== 0 && !options.allowFailure) fail(`${tool} failed:\n${result.stderr || result.stdout || result.error?.message}`)
  return result
}
const running = () => run('pg_ctl', ['-D', data, 'status'], {allowFailure: true}).status === 0

function start() {
  if (!existsSync(join(data, 'PG_VERSION'))) fail('No database yet. Run: npm run db:setup')
  if (!running()) run('pg_ctl', ['-D', data, '-l', join(data, 'server.log'), '-w', 'start'], {stdio: 'ignore'})
  console.log(`PostgreSQL running on 127.0.0.1:${port}`)
}

function setup() {
  if (!existsSync(secret)) writeFileSync(secret, randomBytes(24).toString('base64url'), {mode: 0o600})
  const password = readFileSync(secret, 'utf8').trim()
  if (!existsSync(join(data, 'PG_VERSION'))) {
    run('initdb', ['-D', data, '-U', user, '--auth=scram-sha-256', '--pwfile', secret, '--encoding=UTF8', '--locale=C'])
    appendFileSync(join(data, 'postgresql.conf'), `\nport = ${port}\nlisten_addresses = '127.0.0.1'\nunix_socket_directories = ''\n`)
  }
  start()
  const psql = sql => run('psql', ['-h', '127.0.0.1', '-p', port, '-U', user, '-d', 'postgres', '-tAc', sql],
    {env: {...process.env, PGPASSWORD: password}}).stdout.trim()
  if (psql(`SELECT 1 FROM pg_database WHERE datname='${database}'`) !== '1') psql(`CREATE DATABASE ${database}`)
  if (!existsSync(env)) {
    // The password placeholder is replaced first; the signing secret below.
    writeFileSync(env, readFileSync(join(root, '.env.example'), 'utf8').replace('CHANGE_ME', password), {mode: 0o600})
    console.log('Wrote backend/.env')
  }
  // Each installation gets its own signing secret.
  const current = readFileSync(env, 'utf8')
  const secretLine = `JWT_SECRET=${randomBytes(48).toString('base64url')}`
  if (!/^JWT_SECRET=/m.test(current)) appendFileSync(env, `\n${secretLine}\n`)
  else if (current.includes('CHANGE_ME_SECRET')) writeFileSync(env, current.replace(/^JWT_SECRET=.*$/m, secretLine))
  chmodSync(env, 0o600)
  console.log(`Database ${database} is ready`)
}

const command = process.argv[2]
if (command === 'setup') setup()
else if (command === 'start') start()
else if (command === 'stop') { if (running()) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']); console.log('PostgreSQL stopped') }
else if (command === 'status') console.log(running() ? `running on port ${port}` : 'not running')
else fail('Usage: node scripts/db.mjs setup|start|stop|status')
