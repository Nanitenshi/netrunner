import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const runner = fileURLToPath(new URL('../scripts/test-forge-native.mjs', import.meta.url));
const launch = (...args: string[]) => spawnSync(process.execPath, [runner, ...args], {
  env: {...process.env, FORGE_RUNTIME: '', JAVA_HOME: ''}, encoding: 'utf8',
});

test('native Forge runner lists requirements and suites without a configured runtime', () => {
  const result = launch('--help');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /JDK 17/);
  assert.match(result.stdout, /forge-commander/);
});

test('native Forge runner refuses unrecognized suites rather than silently skipping them', () => {
  const result = launch('forge-unknown');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown suite: forge-unknown/);
});

test('native Forge runner fails clearly without a runtime', () => {
  const result = launch('forge');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Set FORGE_RUNTIME to the absolute path/);
});

test('native Forge runner rejects a custom profile before Java can write to it', () => {
  const runtime = mkdtempSync(join(tmpdir(), 'batus-native-config-'));
  try {
    writeFileSync(join(runtime, 'forge.profile.properties'), 'userDir=outside-test-profile\n');
    const result = spawnSync(process.execPath, [runner, 'forge'], {
      env: {...process.env, FORGE_RUNTIME: runtime}, encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /clean Forge release without forge\.profile\.properties/);
  } finally {
    rmSync(runtime, {recursive: true, force: true});
  }
});
