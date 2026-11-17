import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

export type CspDirectives = Readonly<Record<string, readonly string[]>>;

interface CspConfigFile {
  readonly directives: CspDirectives;
}

const CHARSET_TAG = /<meta\s+charset=["']?utf-8["']?\s*\/?>/i;

/** Convierte el objeto de directivas en el valor de la cabecera/etiqueta CSP. */
export function serializeCsp(directives: CspDirectives): string {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');
}

export function readCspDirectives(file: URL | string): CspDirectives {
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as CspConfigFile;
  return parsed.directives;
}

/**
 * Inserta la etiqueta CSP justo después de <meta charset>, antes de cualquier script o estilo:
 * una política en <meta> no protege el contenido que aparece antes que ella.
 */
export function injectCspMeta(html: string, policy: string): string {
  const match = CHARSET_TAG.exec(html);
  if (!match) {
    throw new Error('index.html necesita <meta charset="UTF-8"> para ubicar la CSP');
  }
  const end = match.index + match[0].length;
  const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;
  return `${html.slice(0, end)}\n    ${tag}${html.slice(end)}`;
}

/** Solo en el build de producción: el servidor de desarrollo inyecta estilos en línea. */
export function cspPlugin(configFile: URL | string): Plugin {
  return {
    name: 'tdn-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => injectCspMeta(html, serializeCsp(readCspDirectives(configFile))),
    },
  };
}
