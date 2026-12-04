// Adds translations to all three language files at once.
// Usage (from apps/mobile): node scripts/merge-locales.cjs path/to/additions.json
// additions.json: { "uz-Latn": { "section": { "key": "..." } }, "uz-Cyrl": {...}, "ru": {...} }
/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script (CommonJS) */
const fs = require('fs');
const path = require('path');

const additions = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const merge = (target, source) => {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      target[key] = merge(target[key] && typeof target[key] === 'object' ? target[key] : {}, value);
    } else {
      target[key] = value;
    }
  }
  return target;
};
for (const [lang, values] of Object.entries(additions)) {
  const file = path.join(__dirname, '..', 'src', 'i18n', 'locales', `${lang}.json`);
  const current = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(merge(current, values), null, 2) + '\n');
}
console.log('merged');
