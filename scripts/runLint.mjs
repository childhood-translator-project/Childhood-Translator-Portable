import {spawnSync} from 'node:child_process'

const packageManagerCli = process.env.npm_execpath

if (!packageManagerCli) {
  console.error('Unable to locate the pnpm CLI through npm_execpath.')
  process.exit(1)
}

function runPnpm(args, captureOutput = false) {
  const result = spawnSync(process.execPath, [packageManagerCli, ...args], {
    encoding: 'utf8',
    stdio: captureOutput ? 'pipe' : 'inherit'
  })

  if (result.error) {
    console.error(result.error.message)
    process.exit(1)
  }

  if (result.status !== 0) {
    if (captureOutput) {
      process.stdout.write(result.stdout ?? '')
      process.stderr.write(result.stderr ?? '')
    }
    process.exit(result.status ?? 1)
  }

  return result.stdout ?? ''
}

function requireNoMatches(rulePath, message) {
  const output = runPnpm(['exec', 'ast-grep', 'scan', '--rule', rulePath], true)
  if (!output.trim()) {
    return
  }

  console.error(message)
  process.stdout.write(output)
  process.exit(1)
}

runPnpm(['exec', 'biome', 'lint', '--diagnostic-level=error'])
runPnpm(['exec', 'tsgo', '-p', 'tsconfig.check.json'])

requireNoMatches(
  '.rules/navigateTo.yml',
  'Tab pages must use switchTab instead of navigateTo.'
)
requireNoMatches(
  '.rules/noAbsoluteIconPath.yml',
  'Tab bar icon paths must be relative paths.'
)
requireNoMatches(
  '.rules/noNestedRouteGuard.yml',
  'AuthProvider must not wrap RouteGuard.'
)

runPnpm(['exec', 'oxlint', '-c', '.oxlintrc.json'])
