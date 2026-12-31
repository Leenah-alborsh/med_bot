import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { directionOf, parseLang, translate } from '../src/lib/i18n';
import { en } from '../src/lib/translations-en';

const root = new URL('..', import.meta.url).pathname;
const arabic = /[\u{621}-\u{64a}]/u;
// The Arabic alphabet helpers of the search normalizer, and the language's own name.
const notInterfaceText = new Set(['ا', 'ي', 'العربية']);
const files = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && name !== 'translations-en.ts' ? [path] : [];
  });

function interfaceText(path: string) {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && arabic.test(node.text)) found.push(`untranslated: ${node.text}`);
    if (ts.isStringLiteralLike(node) && arabic.test(node.text)) found.push(node.text);
    if (ts.isTemplateExpression(node)) {
      const text =
        node.head.text +
        node.templateSpans.map((span, index) => `{${index}}${span.literal.text}`).join('');
      if (arabic.test(text)) found.push(text);
    }
    ts.forEachChild(node, visit);
  };
  visit(
    ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    ),
  );
  return found;
}

describe('English interface', () => {
  it('has a translation for every Arabic text in the dashboard', () => {
    const missing = [...files(join(root, 'app')), ...files(join(root, 'src'))]
      .flatMap(interfaceText)
      .filter((text) => !notInterfaceText.has(text) && !(text in en));
    expect(missing).toEqual([]);
  });
  it('keeps the same placeholders and leaves no Arabic in the English text', () => {
    for (const [key, text] of Object.entries(en)) {
      expect(text.match(/\{\d+\}/g)?.sort(), key).toEqual(key.match(/\{\d+\}/g)?.sort());
      expect(text, key).not.toMatch(arabic);
    }
  });
  it('falls back to Arabic and to the original text', () => {
    expect(parseLang(undefined)).toBe('ar');
    expect(parseLang('fr')).toBe('ar');
    expect(directionOf('ar')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
    expect(translate('ar', 'رفع {0}%', [40])).toBe('رفع 40%');
    expect(translate('en', 'رفع {0}%', [40])).toBe('Uploading 40%');
    expect(translate('en', 'اسم مادة')).toBe('اسم مادة');
  });
  it('translates messages that arrive with their values already filled in', () => {
    expect(translate('en', 'حجم الملف يتجاوز الحد المسموح: 50MB لكل ملف.')).toBe(
      'The file is larger than the allowed limit: 50MB per file.',
    );
  });
});
