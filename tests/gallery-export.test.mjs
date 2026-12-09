import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const context = { window: {}, Blob, TextEncoder, Uint8Array, Uint32Array, DataView, Date };
vm.runInNewContext(await readFile(new URL('../gallery-export.js', import.meta.url), 'utf8'), context);

test('ZIP survives independent extraction with UTF-8 filenames and binary images', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'birthday-zip-'));
  const config = 'window.birthdayContent = { name: "Дима", photos: [] };\n';
  const binary = new Uint8Array(Array.from({ length: 1024 }, (_, index) => index % 256));
  try {
    const archive = await context.window.createGalleryArchive([
      { name: 'content.js', blob: new Blob([config]) },
      { name: 'photos/наш-момент.jpg', blob: new Blob([binary]) },
      { name: 'empty.txt', blob: new Blob([]) },
    ]);
    assert.equal(archive.type, 'application/zip');
    const archivePath = join(directory, 'gallery.zip');
    await writeFile(archivePath, new Uint8Array(await archive.arrayBuffer()));
    const result = execFileSync('python3', ['-c', `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None
    assert archive.namelist() == ['content.js', 'photos/наш-момент.jpg', 'empty.txt']
    assert archive.read('content.js').decode() == ${JSON.stringify(config)}
    assert archive.read('photos/наш-момент.jpg') == bytes(range(256)) * 4
    assert archive.read('empty.txt') == b''
print('ZIP contents and CRC verified')
`, archivePath], { encoding: 'utf8' });
    assert.match(result, /verified/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
