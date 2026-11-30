const { spawn } = require('child_process')
const path = require('path')

const root = path.resolve(__dirname, '..')
let nextBin
try {
  nextBin = require.resolve('next/dist/bin/next', {
    paths: [path.join(root, 'frontend')],
  })
} catch (err) {
  console.error('\n❌ [dev] Error: Next.js CLI binary not found in frontend/node_modules.')
  console.error('👉 To fix this, run in PowerShell/Terminal:')
  console.error('   cd CRMadyapan\\frontend')
  console.error('   npm.cmd install next@14.2.5\n')
  process.exit(1)
}

const services = [
  {
    name: 'backend',
    child: spawn(process.execPath, [path.join(root, 'backend', 'server.js')], {
      cwd: root,
      env: Object.assign({}, process.env, { PORT: process.env.BACKEND_PORT || process.env.PORT }),
      stdio: 'inherit',
    }),
  },
  {
    name: 'frontend',
    child: spawn(process.execPath, [nextBin, 'dev'], {
      cwd: path.join(root, 'frontend'),
      stdio: 'inherit',
    }),
  },
]

let stopping = false

function stop(exitCode = 0) {
  if (stopping) return
  stopping = true

  for (const { child } of services) {
    if (!child.killed) child.kill()
  }

  process.exitCode = exitCode
}

for (const { name, child } of services) {
  child.on('error', error => {
    console.error(`[dev] ${name} failed to start:`, error)
    stop(1)
  })

  child.on('exit', code => {
    if (stopping) return
    console.error(`[dev] ${name} exited with code ${code ?? 1}`)
    stop(code ?? 1)
  })
}

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
