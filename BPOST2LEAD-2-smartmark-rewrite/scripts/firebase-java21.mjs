/**
 * Runs the Firebase CLI with a Java 21+ runtime on PATH.
 *   node scripts/firebase-java21.mjs emulators:start --project demo-smartmark
 * firebase-tools 15+ refuses to start the emulators on anything older than Java 21,
 * and it checks the plain `java` found on PATH (JAVA_HOME alone is not enough on
 * Windows, where the system PATH usually wins). This finds a JDK 21+ and puts its
 * bin directory first, then hands over to `firebase` with the given arguments.
 */
import { spawnSync, spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join, delimiter } from 'node:path'
import { homedir } from 'node:os'

const isWindows = process.platform === 'win32'
const javaBin = isWindows ? 'java.exe' : 'java'

/** Major version of a java binary, or 0 if it does not run. */
function majorVersion(java) {
  const out = spawnSync(java, ['-version'], { encoding: 'utf8' })
  const text = `${out.stdout || ''}${out.stderr || ''}`
  const match = /version "(\d+)/.exec(text)
  return match ? Number(match[1]) : 0
}

/** Every JDK home we are willing to look inside, best guesses first. */
function candidates() {
  const roots = [
    join(homedir(), '.jdks'),
    'C:/Program Files/Java',
    'C:/Program Files/Eclipse Adoptium',
    'C:/Program Files/Microsoft',
    '/usr/lib/jvm',
    '/Library/Java/JavaVirtualMachines',
  ]
  const homes = []
  if (process.env.JAVA_HOME) homes.push(process.env.JAVA_HOME)
  for (const root of roots) {
    if (!existsSync(root)) continue
    for (const name of readdirSync(root)) {
      homes.push(join(root, name))
      homes.push(join(root, name, 'Contents/Home')) // macOS layout
    }
  }
  return homes.filter((home) => existsSync(join(home, 'bin', javaBin)))
}

const args = process.argv.slice(2)
const env = { ...process.env }

if (majorVersion('java') < 21) {
  const home = candidates().find((h) => majorVersion(join(h, 'bin', javaBin)) >= 21)
  if (!home) {
    console.error(
      'No Java 21+ runtime found. Install one (e.g. https://aka.ms/download-jdk/microsoft-jdk-21-windows-x64.zip),\n' +
        'then set JAVA_HOME to it or unpack it under ~/.jdks and run this again.'
    )
    process.exit(1)
  }
  env.JAVA_HOME = home
  env.PATH = join(home, 'bin') + delimiter + env.PATH
  console.log(`using Java 21+ from ${home}`)
}

// `firebase` is a .cmd shim on Windows, so it needs a shell. Build the command line
// ourselves (instead of passing an args array) to keep Node from warning about it.
const quote = (arg) => (/[\s"]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg)
const command = ['firebase', ...args.map(quote)].join(' ')
const child = spawn(command, { stdio: 'inherit', env, shell: true })
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)))
