import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { finishDialogue, startShift } from './support';

declare global {
  interface Window {
    __cspViolations?: string[];
  }
}

test('cero peticiones externas, sin cookies ni violaciones de CSP (T-06, T-07)', async ({
  page,
  context,
  baseURL,
}) => {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations?.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  await startShift(page);
  await finishDialogue(page);
  await page.getByRole('button', { name: 'Nueva semilla' }).click();

  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const external = requests.filter(
    (url) => !url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:'),
  );
  expect(external).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(await page.evaluate(() => Object.keys(window.localStorage))).toEqual([]);
});

for (const page of ['index.html', 'fila-c.html']) {
  test(`${page} publicado declara la CSP antes de todo script y no tiene código en línea`, () => {
    const html = readFileSync(`dist/${page}`, 'utf8');
    const csp = html.indexOf('http-equiv="Content-Security-Policy"');
    expect(csp).toBeGreaterThan(html.indexOf('charset'));
    expect(csp).toBeLessThan(html.indexOf('<script'));
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
    expect(html).not.toMatch(/<style|\sstyle=/);
    expect(html).not.toMatch(/unsafe-inline|unsafe-eval/);
  });
}
