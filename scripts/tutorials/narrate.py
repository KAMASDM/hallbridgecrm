"""Generate tutorial speech locally with kokoro-onnx 0.6.1 and its v1.0 model files.

Set KOKORO_MODEL_DIR to the directory containing kokoro-v1.0.onnx and
voices-v1.0.bin from the kokoro-onnx model-files-v1.0 release.
"""
import json
import os
import re
import sys
import wave
from pathlib import Path

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro


def spoken_text(text):
    # Keep the displayed CRM labels intact while making the spoken abbreviations clear.
    pronunciations = {"CAS": "Cass", "PCI": "P C I", "GWF": "G W F", "HR": "H R",
                      "TB": "T B", "YSJ": "Y S J", "CSV": "C S V", "PDF": "P D F",
                      "CRM": "C R M"}
    return re.sub(r"\b[A-Z]{2,}\b", lambda match: pronunciations.get(match[0], match[0]), text)


def main():
    plan, output = map(Path, sys.argv[1:])
    models = Path(os.environ["KOKORO_MODEL_DIR"])
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(models / "kokoro-v1.0.onnx"), sess_options=options,
                                   providers=["CPUExecutionProvider"])
    narrator = Kokoro.from_session(session, str(models / "voices-v1.0.bin"))
    for lesson in json.loads(plan.read_text()):
        folder = output / lesson["id"]
        folder.mkdir(parents=True, exist_ok=True)
        for i, chapter in enumerate(lesson["chapters"]):
            samples, rate = narrator.create(spoken_text(chapter["text"]), voice="af_heart",
                                             speed=0.97, lang="en-us")
            if not len(samples) or not np.all(np.isfinite(samples)) or np.max(np.abs(samples)) < 0.01:
                raise ValueError(f"Invalid narration for {lesson['id']} chapter {i + 1}")
            with wave.open(str(folder / f"{i}.wav"), "wb") as audio:
                audio.setparams((1, 2, rate, 0, "NONE", "not compressed"))
                audio.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
        print(lesson["id"], flush=True)


if __name__ == "__main__":
    main()
