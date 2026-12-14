// Release signing that survives `expo prebuild` (android/ is generated and gitignored).
//
// The template signs release builds with the debug key. This plugin adds a `release` signing config that
// reads the keystore from environment variables, and uses it only when they are set:
//
//   TAILLIGHT_UPLOAD_STORE_FILE      absolute path to the .jks (kept outside the repo)
//   TAILLIGHT_UPLOAD_KEY_ALIAS
//   TAILLIGHT_UPLOAD_STORE_PASSWORD
//   TAILLIGHT_UPLOAD_KEY_PASSWORD
//
// Without them a release build is still debug-signed, so anyone can build the repo; the APK we publish is
// built with them set (check with `apksigner verify --print-certs`).
const { withAppBuildGradle } = require('expo/config-plugins')

const MARK = '// taillight: release signing'

function applySigning(src) {
  if (src.includes(MARK)) return src
  src = src.replace(
    /signingConfigs \{\n(\s+)debug \{/,
    (m, indent) =>
      `signingConfigs {\n${indent}${MARK}\n${indent}if (System.getenv('TAILLIGHT_UPLOAD_STORE_FILE')) {\n` +
      `${indent}    release {\n` +
      `${indent}        storeFile file(System.getenv('TAILLIGHT_UPLOAD_STORE_FILE'))\n` +
      `${indent}        storePassword System.getenv('TAILLIGHT_UPLOAD_STORE_PASSWORD')\n` +
      `${indent}        keyAlias System.getenv('TAILLIGHT_UPLOAD_KEY_ALIAS')\n` +
      `${indent}        keyPassword System.getenv('TAILLIGHT_UPLOAD_KEY_PASSWORD')\n` +
      `${indent}    }\n${indent}}\n${indent}debug {`,
  )
  src = src.replace(
    /(release \{\n(?:\s+\/\/.*\n)*\s+)signingConfig signingConfigs\.debug/,
    "$1signingConfig System.getenv('TAILLIGHT_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
  )
  return src
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (c) => {
    c.modResults.contents = applySigning(c.modResults.contents)
    return c
  })

module.exports = withReleaseSigning
module.exports.applySigning = applySigning
