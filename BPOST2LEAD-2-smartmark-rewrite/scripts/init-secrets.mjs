/**
 * Creates the randomly generated production secrets in Google Secret Manager.
 *   npm run secrets:init
 * Secrets that already exist are left alone. This matters most for TOKEN_ENC_KEY:
 * changing it would make every stored Facebook/WhatsApp token unreadable.
 *
 * The secrets that come from other services must be set by hand (the CLI asks for the value):
 *   firebase functions:secrets:set META_APP_ID --project production
 *   firebase functions:secrets:set META_APP_SECRET --project production
 *   firebase functions:secrets:set ANTHROPIC_API_KEY --project production
 */
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PROJECT = process.argv[2] || 'production'
const GENERATED = {
  TOKEN_ENC_KEY: () => randomBytes(32).toString('base64'),
  OAUTH_STATE_SECRET: () => randomBytes(32).toString('hex'),
  WHATSAPP_VERIFY_TOKEN: () => `smartmark-${randomBytes(12).toString('hex')}`,
}

const firebase = (args, opts = {}) =>
  spawnSync(`firebase ${args.join(' ')}`, { shell: true, encoding: 'utf8', ...opts })

const dir = mkdtempSync(join(tmpdir(), 'smartmark-secrets-'))
try {
  for (const [name, make] of Object.entries(GENERATED)) {
    const exists = firebase(['functions:secrets:get', name, '--project', PROJECT])
    if (exists.status === 0) {
      console.log(`skip  ${name} (already set)`)
      continue
    }
    const file = join(dir, name)
    writeFileSync(file, make(), { mode: 0o600 })
    const res = firebase(['functions:secrets:set', name, '--data-file', `"${file}"`, '--project', PROJECT], { stdio: 'inherit' })
    rmSync(file, { force: true })
    if (res.status !== 0) {
      console.error(`\nCould not set ${name}. Is the project on the Blaze plan and are you logged in (firebase login)?`)
      process.exit(1)
    }
    console.log(`set   ${name}`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log(`
Done. Still to set by hand (the CLI will ask for each value):
  firebase functions:secrets:set META_APP_ID --project ${PROJECT}
  firebase functions:secrets:set META_APP_SECRET --project ${PROJECT}
  firebase functions:secrets:set ANTHROPIC_API_KEY --project ${PROJECT}

To see the WhatsApp verify token (you paste it into the Meta app's WhatsApp webhook settings):
  firebase functions:secrets:access WHATSAPP_VERIFY_TOKEN --project ${PROJECT}`)
