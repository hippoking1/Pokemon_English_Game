import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildClozeMatcher(word, lang) {
  const escaped = escapeRegExp(word.trim());
  if (lang === 'ja') return new RegExp(escaped);
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu');
}

const LANGUAGES = ['ja', 'it', 'de'];
let totalErrors = 0;

for (const lang of LANGUAGES) {
  const seenWords = new Map();
  const seenIds = new Set();
  let langTotal = 0;
  const langErrors = [];

  for (let tier = 1; tier <= 10; tier++) {
    const filePath = path.join(rootDir, 'src', 'data', 'packs', lang, `lv${tier}.json`);
    if (!fs.existsSync(filePath)) {
      langErrors.push(`Missing file: ${filePath}`);
      continue;
    }

    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      langErrors.push(`Invalid JSON in ${lang}/lv${tier}.json: ${err.message}`);
      continue;
    }

    if (!Array.isArray(parsed.entries)) {
      langErrors.push(`${lang}/lv${tier}.json: entries is not an array`);
      continue;
    }
    if (parsed.entries.length !== 100) {
      langErrors.push(`${lang}/lv${tier}.json: expected 100 entries, got ${parsed.entries.length}`);
    }

    parsed.entries.forEach((entry, idx) => {
      langTotal += 1;
      const loc = `${lang}/lv${tier}.json[${idx}] (${entry.word ?? '?'})`;

      if (!entry.id || seenIds.has(entry.id)) {
        langErrors.push(`${loc}: missing or duplicate id "${entry.id}"`);
      } else {
        seenIds.add(entry.id);
      }

      const wordKey = (entry.word ?? '').trim().toLowerCase();
      if (!wordKey) {
        langErrors.push(`${loc}: empty word`);
      } else if (seenWords.has(wordKey)) {
        langErrors.push(`${loc}: duplicate word "${entry.word}" (first seen in ${seenWords.get(wordKey)})`);
      } else {
        seenWords.set(wordKey, `lv${tier}`);
      }

      if (!entry.answer || !entry.translation) {
        langErrors.push(`${loc}: missing answer or translation`);
      }

      if (!Array.isArray(entry.distractors) || entry.distractors.length !== 3) {
        langErrors.push(`${loc}: distractors must have 3 items`);
      } else {
        const dSet = new Set(entry.distractors);
        if (dSet.size !== 3 || dSet.has(entry.answer)) {
          langErrors.push(`${loc}: distractors must be 3 unique values different from answer`);
        }
      }

      if (lang === 'ja' && !entry.reading) {
        langErrors.push(`${loc}: Japanese entry missing reading`);
      }

      if ((lang === 'de' || lang === 'it') && entry.partOfSpeech === 'n.') {
        if (!entry.gender || !entry.article) {
          langErrors.push(`${loc}: noun missing gender or article`);
        }
      }

      if (!entry.example || !buildClozeMatcher(entry.word, lang).test(entry.example)) {
        langErrors.push(`${loc}: example does not match cloze regex -> "${entry.example}"`);
      }
    });
  }

  console.log(`[${lang.toUpperCase()}] total=${langTotal}, uniqueWords=${seenWords.size}, errors=${langErrors.length}`);
  if (langErrors.length > 0) {
    langErrors.slice(0, 25).forEach((e) => console.error(`  - ${e}`));
    if (langErrors.length > 25) {
      console.error(`  ... and ${langErrors.length - 25} more errors`);
    }
    totalErrors += langErrors.length;
  }
}

if (totalErrors > 0) {
  process.exit(1);
}
console.log('ALL VOCAB PACKS PASSED VALIDATION!');
