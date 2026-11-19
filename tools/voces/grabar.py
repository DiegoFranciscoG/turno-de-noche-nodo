"""Graba cada frase con Kokoro (onnx) y la guarda como MP3 mono.

Uso: python voice-generate.py <trabajos.json> <modelo.onnx> <voces.bin> <carpeta de salida>
"""

import json
import os
import sys

import soundfile as sf
from kokoro_onnx import Kokoro


def main() -> None:
    jobs_path, model_path, voices_path, out_dir = sys.argv[1:5]
    with open(jobs_path, encoding="utf-8") as handle:
        jobs = json.load(handle)
    os.makedirs(out_dir, exist_ok=True)
    kokoro = Kokoro(model_path, voices_path)
    done = 0
    for job in jobs:
        out = os.path.join(out_dir, f"{job['id']}.mp3")
        if os.path.exists(out):
            continue
        samples, rate = kokoro.create(job["text"], voice=job["voice"], speed=job["speed"], lang="es")
        sf.write(out, samples, rate, format="MP3")
        done += 1
        print(f"{done}/{len(jobs)} {job['speaker']}: {job['text'][:50]}", flush=True)
    print("listo", flush=True)


if __name__ == "__main__":
    main()
