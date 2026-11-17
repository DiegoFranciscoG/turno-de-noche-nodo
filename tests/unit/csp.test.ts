import { describe, expect, it } from 'vitest';
import { injectCspMeta, readCspDirectives, serializeCsp } from '../../vite-plugins/csp';

const directives = readCspDirectives(new URL('../../config/csp.json', import.meta.url));

describe('CSP del build de producción', () => {
  it('serializa las directivas en el orden declarado', () => {
    expect(serializeCsp({ 'default-src': ["'self'"], 'img-src': ["'self'", 'data:'] })).toBe(
      "default-src 'self'; img-src 'self' data:",
    );
  });

  it('no permite código en línea, eval ni dominios externos', () => {
    const policy = serializeCsp(directives);
    expect(policy).not.toMatch(/unsafe-inline|unsafe-eval|unsafe-hashes|wasm-unsafe-eval/);
    expect(policy).not.toMatch(/https?:|\*/);
    expect(directives['default-src']).toEqual(["'self'"]);
    expect(directives['script-src']).toEqual(["'self'"]);
    expect(directives['connect-src']).toEqual(["'self'"]);
    expect(directives['object-src']).toEqual(["'none'"]);
  });

  it('no declara directivas que una etiqueta meta ignora', () => {
    for (const ignored of ['frame-ancestors', 'report-uri', 'sandbox']) {
      expect(directives).not.toHaveProperty(ignored);
    }
  });

  it('ubica la etiqueta después de charset y antes de cualquier script', () => {
    const html =
      '<!doctype html><html><head>\n<meta charset="UTF-8" />\n<title>x</title>' +
      '<script type="module" src="./a.js"></script></head></html>';
    const out = injectCspMeta(html, "default-src 'self'");
    const csp = out.indexOf('Content-Security-Policy');
    expect(csp).toBeGreaterThan(out.indexOf('charset'));
    expect(csp).toBeLessThan(out.indexOf('<script'));
  });

  it('falla si el HTML no declara charset', () => {
    expect(() => injectCspMeta('<html><head></head></html>', "default-src 'self'")).toThrow(
      /charset/,
    );
  });
});
