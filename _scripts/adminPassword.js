const { pbkdf2Sync, randomBytes } = require('crypto')
const { readFileSync } = require('fs')
const path = require('path')

// Must match src/renderer/helpers/passwords.js so its verifyPassword()
// can check the admin PIN without the plaintext ever entering the bundle.
const HASH_PREFIX = 'pbkdf2-sha256'
const HASH_ITERATIONS = 210000
const SALT_BYTES = 16
const KEY_BYTES = 32

function parseEnvFile(filePath) {
  const values = {}
  let contents
  try {
    contents = readFileSync(filePath, 'utf8')
  } catch {
    return values
  }
  for (const line of contents.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line)
    if (!match || match[1].startsWith('#')) continue
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return values
}

function getAdminPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD
  const env = {
    ...parseEnvFile(path.join(__dirname, '..', '.env')),
    ...parseEnvFile(path.join(__dirname, '..', '.env.local')),
  }
  return env.ADMIN_PASSWORD ?? ''
}

let cachedHash = null

// Returns a pbkdf2-sha256$iterations$salt$hash string, or '' when no
// ADMIN_PASSWORD is configured, which disables the admin page.
function getAdminPasswordHash() {
  if (cachedHash === null) {
    const password = getAdminPassword()
    if (!password) {
      cachedHash = ''
    } else {
      const salt = randomBytes(SALT_BYTES)
      const hash = pbkdf2Sync(password, salt, HASH_ITERATIONS, KEY_BYTES, 'sha256')
      cachedHash = [
        HASH_PREFIX,
        HASH_ITERATIONS,
        salt.toString('base64'),
        hash.toString('base64'),
      ].join('$')
    }
  }
  return cachedHash
}

module.exports = { getAdminPasswordHash }
