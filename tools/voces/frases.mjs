// Reúne cada frase que el juego dice en voz alta y decide con qué voz se graba.
// Uso: node voice-jobs.mjs <raíz del proyecto> <archivo de trabajos>
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [root, jobsFile] = process.argv.slice(2);
const read = (file) => readFileSync(path.join(root, file), 'utf8');

/** Voces de Kokoro v1.0 en español: ef_dora (mujer), em_alex y em_santa (hombres). */
const VOICES = {
  ROSA: { voice: 'ef_dora', speed: 1.0 },
  CARMEN: { voice: 'ef_dora', speed: 1.08 },
  WILSON: { voice: 'em_santa', speed: 1.05 },
  ANDRES: { voice: 'em_alex', speed: 1.0 },
  HOSPITAL: { voice: 'em_alex', speed: 0.95 },
  MAURICIO: { voice: 'em_santa', speed: 1.0 },
  NARRADOR: { voice: 'em_santa', speed: 0.92 },
};

const lines = [];
const add = (speaker, text) => lines.push({ speaker, text: text.trim() });

// Guion: "PERSONAJE: texto" (el límite térmico ya calculado: 26,5 °C a 2550 m).
for (const raw of read('story/shift-01.ink').split('\n')) {
  const match = /^\s*([A-ZÁÉÍÓÚÑ]+):\s*(.+)$/.exec(raw);
  if (match) add(match[1], match[2].replaceAll('{limite_max}', '26,5'));
}

// Narración de la interfaz (las mismas cadenas que arma el juego).
const { texts } = JSON.parse(read('data/ui/night-texts.es.json'));
for (const key of ['opening1', 'opening2', 'opening3', 'darknessWarning'])
  add('NARRADOR', texts[key]);
add('NARRADOR', [texts.briefingText1, texts.briefingText2, texts.briefingText3].join(' '));
const shift = JSON.parse(read('data/shifts/shift-01.json'));
for (const mission of shift.missions) {
  add('NARRADOR', texts.voiceCompleted.replace('{title}', mission.title));
  add('NARRADOR', texts.voiceFailed.replace('{title}', mission.title));
}

const jobs = lines.map(({ speaker, text }) => {
  const voice = VOICES[speaker] ?? VOICES.NARRADOR;
  const id = createHash('sha1')
    .update(`${voice.voice}|${voice.speed}|${text}`)
    .digest('hex')
    .slice(0, 12);
  return { id, speaker, text, ...voice };
});
writeFileSync(jobsFile, JSON.stringify(jobs, null, 2));

// Manifiesto para el juego: "PERSONAJE|texto" → archivo de audio.
const manifest = {
  schemaVersion: 1,
  description:
    'Voces generadas con Kokoro-82M v1.0 (Apache-2.0) mediante kokoro-onnx. Clave: "PERSONAJE|texto"; el narrador es NARRADOR.',
  lines: Object.fromEntries(
    jobs.map((job) => [`${job.speaker}|${job.text}`, `voice/${job.id}.mp3`]),
  ),
};
writeFileSync(
  path.join(root, 'data/audio/voice-lines.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(`${jobs.length} frases`);
