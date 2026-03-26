from __future__ import annotations

import wave
from pathlib import Path

def merge_wav_files(files: list[Path], output_path: Path, silence_ms: int = 300) -> Path:
    if not files:
        raise ValueError("No WAV chunks provided for merge")

    with wave.open(str(files[0]), "rb") as first:
        params = first.getparams()
        sample_width = first.getsampwidth()
        channels = first.getnchannels()
        frame_rate = first.getframerate()

    silence_frames = int((frame_rate * silence_ms) / 1000)
    silence = b"\x00" * silence_frames * sample_width * channels

    with wave.open(str(output_path), "wb") as out:
        out.setparams(params)

        for wav_file in files:
            with wave.open(str(wav_file), "rb") as src:
                if (
                    src.getsampwidth() != sample_width
                    or src.getnchannels() != channels
                    or src.getframerate() != frame_rate
                ):
                    raise ValueError("WAV chunks have mismatched audio format")
                out.writeframes(src.readframes(src.getnframes()))
                out.writeframes(silence)

    return output_path
