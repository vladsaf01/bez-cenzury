// Запускает каждый тестовый файл в отдельном процессе node --test.
// Нужно из-за особенностей окружения: node --test с несколькими файлами
// в текущей обвязке выполняет только первый; отдельные процессы к тому же
// изолируют глобальные моки (document, localStorage, indexedDB) между файлами.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsDir = path.join(root, 'tests');
const files = fs
  .readdirSync(testsDir)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort();

if (!files.length) {
  console.error('Не найдено тестовых файлов tests/*.test.mjs');
  process.exit(1);
}

let failed = 0;
for (const file of files) {
  const res = spawnSync(
    process.execPath,
    ['--import', './tests/setup.mjs', '--test', path.join('tests', file)],
    { cwd: root, stdio: 'inherit' },
  );
  if (res.status !== 0) {
    failed += 1;
    console.error(`\n✖ ${file} завершился с кодом ${res.status ?? res.signal}`);
  }
}

if (failed) {
  console.error(`\nПровалено тестовых файлов: ${failed} из ${files.length}`);
  process.exit(1);
}
console.log(`\nПройдено тестовых файлов: ${files.length}`);
