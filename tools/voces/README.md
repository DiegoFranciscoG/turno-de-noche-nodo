# Voces del juego

Las frases del guion y de la narración se graban de antemano con **Kokoro-82M v1.0** (Apache-2.0) usando **kokoro-onnx** (MIT) y quedan como MP3 en `public/voice/`. El juego solo reproduce esos archivos; el modelo no se distribuye.

Si cambias el guion (`story/shift-01.ink`) o los textos narrados, vuelve a grabar:

```bash
python -m venv .venv-voces
.venv-voces/Scripts/python -m pip install -r tools/voces/requirements.txt
# Modelo (unos 115 MB) desde https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0:
#   kokoro-v1.0.int8.onnx y voices-v1.0.bin, en una carpeta fuera del repositorio.
node tools/voces/frases.mjs . frases.json
.venv-voces/Scripts/python tools/voces/grabar.py frases.json <ruta>/kokoro-v1.0.int8.onnx <ruta>/voices-v1.0.bin public/voice
```

`frases.mjs` también actualiza `data/audio/voice-lines.json`. La prueba `tests/unit/voice.test.ts` falla si alguna línea del guion queda sin grabación. espeak-ng (GPL-3.0), que kokoro-onnx usa para la pronunciación, solo corre en la máquina que graba y no forma parte del juego.

La publicación del modelo no trae sumas de verificación; estas son las de los archivos con los que se grabaron las voces actuales (SHA-256):

| Archivo | Tamaño | SHA-256 |
|---|---|---|
| `kokoro-v1.0.int8.onnx` | 92 361 271 bytes | `6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb` |
| `voices-v1.0.bin` | 28 214 398 bytes | `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` |
