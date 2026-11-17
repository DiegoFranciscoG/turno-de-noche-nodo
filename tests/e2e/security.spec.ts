import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Las peticiones externas, las cookies y las violaciones de CSP en ejecución se prueban en
// night.spec.ts; aquí se revisa el HTML publicado.
test('el HTML publicado declara la CSP antes de todo script y no tiene código en línea', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const csp = html.indexOf('http-equiv="Content-Security-Policy"');
  expect(csp).toBeGreaterThan(html.indexOf('charset'));
  expect(csp).toBeLessThan(html.indexOf('<script'));
  expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
  expect(html).not.toMatch(/<style|\sstyle=/);
  expect(html).not.toMatch(/unsafe-inline|unsafe-eval/);
});
