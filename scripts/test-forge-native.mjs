import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {delimiter, isAbsolute, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {forgeRuntimeLock} from '../shared/forge-runtime-lock.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const suites = [
  'forge', 'forge-decisions', 'forge-combat', 'forge-costs', 'forge-commander',
  'forge-payments', 'forge-deck-mechanics', 'forge-ai', 'forge-ai-interactions',
  'forge-p0', 'forge-reveals', 'forge-automation', 'forge-rule-effects', 'forge-effect-payments',
];
const requested = process.argv.slice(2);
const selected = requested.length ? [...new Set(requested)] : suites;
const env = {...process.env};

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {cwd: root, env, stdio: 'inherit', timeout: 180_000, ...options});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with ${result.signal ?? result.status}`);
  return result;
}

function javaSources(dir) {
  return readdirSync(join(root, dir)).filter(name => name.endsWith('.java')).sort().map(name => join(dir, name));
}

let scratch;
try {
  if (requested.includes('--help')) {
    console.log(`Usage: node scripts/test-forge-native.mjs [suite ...]\nSet FORGE_RUNTIME to the absolute path of the unpacked Forge ${forgeRuntimeLock.forgeVersion} release.\nUse JAVA_HOME to select a JDK ${forgeRuntimeLock.javaMajor}, or put java and javac on PATH.\nSuites: ${suites.join(', ')}`);
  } else {
    const unknown = selected.filter(suite => !suites.includes(suite));
    if (unknown.length) throw new Error(`Unknown suite: ${unknown.join(', ')} (see --help)`);
    if (!env.FORGE_RUNTIME || !isAbsolute(env.FORGE_RUNTIME)) {
      throw new Error('Set FORGE_RUNTIME to the absolute path of the unpacked Forge release.');
    }
    if (existsSync(join(env.FORGE_RUNTIME, 'forge.profile.properties'))) {
      throw new Error('Use a clean Forge release without forge.profile.properties; a custom profile can redirect test writes.');
    }
    for (const key of ['FORGE_AI_DECK', 'FORGE_AI_LEVEL', 'FORGE_AUTOMATION_FAILURE_ONLY', 'FORGE_MECHANIC', 'FORGE_REVEAL_CASE', 'FORGE_TEST_CASE']) {
      delete env[key];
    }
    const binary = name => env.JAVA_HOME ? resolve(env.JAVA_HOME, 'bin', name + (process.platform === 'win32' ? '.exe' : '')) : name;
    for (const name of ['java', 'javac']) {
      const version = run(binary(name), ['-version'], {encoding: 'utf8', stdio: 'pipe'});
      const output = (version.stdout + version.stderr).trim();
      if (Number(output.match(/(?:version "|javac )(\d+)/)?.[1]) !== forgeRuntimeLock.javaMajor) {
        throw new Error(`Expected JDK ${forgeRuntimeLock.javaMajor} (${name}), got ${output}`);
      }
      console.log(output.split(/\r?\n/)[0]);
    }
    console.log(`Node ${process.version}`);
    run(process.execPath, ['scripts/check-forge-runtime.mjs']);
    scratch = mkdtempSync(join(tmpdir(), 'batus-forge-native-'));
    env.FORGE_JAVA = binary('java');
    env.FORGE_CLASSES = join(scratch, 'classes');
    env.FORGE_TEST_CLASSES = join(scratch, 'test-classes');
    const home = join(scratch, 'home');
    for (const dir of [env.FORGE_CLASSES, env.FORGE_TEST_CLASSES, home]) mkdirSync(dir);
    if (process.platform === 'win32') env.APPDATA = env.LOCALAPPDATA = home;
    env.JAVA_TOOL_OPTIONS = [env.JAVA_TOOL_OPTIONS, `-Duser.home="${home}"`].filter(Boolean).join(' ');
    const jar = join(env.FORGE_RUNTIME, `forge-gui-desktop-${forgeRuntimeLock.forgeVersion}-jar-with-dependencies.jar`);
    run(binary('javac'), ['-encoding', 'UTF-8', '-cp', jar, '-d', env.FORGE_CLASSES, ...javaSources('forge-bridge')]);
    run(binary('javac'), ['-encoding', 'UTF-8', '-cp', [jar, env.FORGE_CLASSES].join(delimiter), '-d', env.FORGE_TEST_CLASSES, ...javaSources('forge-bridge/tests')]);

    const failed = [];
    for (const suite of selected) {
      console.log(`\n=== ${suite} ===`);
      try { run(process.execPath, [`scripts/test-${suite}.mjs`], {timeout: 600_000}); }
      catch (error) { failed.push(suite); console.error(`FAIL ${suite}: ${error.message}`); }
    }
    console.log(`\nForge native suites: ${selected.length - failed.length}/${selected.length} passed`);
    if (failed.length) throw new Error(`Failed suites: ${failed.join(', ')}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (scratch) rmSync(scratch, {recursive: true, force: true});
}
