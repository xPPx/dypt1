import base64
import io
import json
import os
import sys
import wave

import numpy as np
from mira.model import MiraTTS

MODEL_ID = os.environ.get("MIRA_TTS_MODEL_ID", "YatharthS/MiraTTS")
SAMPLE_RATE = int(os.environ.get("MIRA_TTS_SAMPLE_RATE", "48000"))

mira = MiraTTS(MODEL_ID)
token_cache = {}


def _to_wav_bytes(audio_data: np.ndarray) -> bytes:
    if hasattr(audio_data, "detach"):
        audio_data = audio_data.detach()
    if hasattr(audio_data, "cpu"):
        audio_data = audio_data.cpu()
    audio = np.asarray(audio_data, dtype=np.float32).flatten()
    audio = np.clip(audio, -1.0, 1.0)
    pcm16 = (audio * 32767.0).astype(np.int16)
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(SAMPLE_RATE)
        wav_file.writeframes(pcm16.tobytes())
    return buffer.getvalue()


for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    request_id = None
    try:
        payload = json.loads(line)
        request_id = payload.get("id")
        text = payload.get("text")
        reference_path = payload.get("reference_path")
        if not text or not reference_path:
            raise ValueError("Missing text or reference_path.")

        if reference_path not in token_cache:
            token_cache[reference_path] = mira.encode_audio(reference_path)

        audio = mira.generate(text, token_cache[reference_path])
        wav_bytes = _to_wav_bytes(audio)
        audio_base64 = base64.b64encode(wav_bytes).decode("ascii")
        sys.stdout.write(
            json.dumps({"id": request_id, "audio_base64": audio_base64}) + "\n"
        )
        sys.stdout.flush()
    except Exception as error:
        error_payload = {
            "id": request_id,
            "error": f"{type(error).__name__}: {error}",
        }
        sys.stdout.write(json.dumps(error_payload) + "\n")
        sys.stdout.flush()
