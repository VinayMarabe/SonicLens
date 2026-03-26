"""
TTS Engine providers for the Multi-Voice Audiobook platform.

Supported engines (all lazy-loading model weights on first use):
  - kokoro   : Kokoro-82M (Apache 2.0) – CPU-optimised lightweight model
  - chatterbox: Chatterbox (MIT)       – emotion exaggeration, paralinguistic tags
  - xtts     : XTTS-v2 (Coqui)        – zero-shot voice cloning, 17+ langs (non-commercial)
  - bark     : Bark (MIT)             – transformer, supports [laugh], [sigh], music
  - fish     : Fish Speech            – cloud API, multilingual, ultra-HD quality
  - pyttsx3  : pyttsx3               – system fallback, always available

Voice identifiers use an  "engine:voice_id"  prefix scheme, e.g.:
    kokoro:af_bella
    bark:v2/en_speaker_0
    xtts:default
    chatterbox:default
    fish:abcd1234          (Fish Audio reference ID)
    pyttsx3:zira           (Windows system voice name)
"""
from __future__ import annotations

import logging
import os
import shutil
import time
from pathlib import Path
from typing import Dict, Optional, Protocol

import numpy as np
import soundfile as sf

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Protocol
# ---------------------------------------------------------------------------

class TTSProvider(Protocol):
    def synthesize_to_wav(
        self, text: str, voice: str, output_path: Path, speed: float = 1.0
    ) -> None:
        ...


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _silent_wav(output_path: Path, sample_rate: int = 24000, duration_s: float = 0.5) -> None:
    samples = np.zeros(int(sample_rate * duration_s), dtype="float32")
    sf.write(str(output_path), samples, sample_rate)


# ---------------------------------------------------------------------------
# Kokoro-82M  (Apache 2.0)
# ---------------------------------------------------------------------------

class KokoroProvider:
    """
    ONNX-based 82M-parameter model. Very fast on CPU.
    Uses kokoro-onnx + onnxruntime for Python 3.13 compatibility.
    """

    VOICES = [
        {"voice_id": "kokoro:af_bella",   "name": "Bella",   "gender": "Female", "tone": "Warm, Expressive",   "language": "en"},
        {"voice_id": "kokoro:af_sarah",   "name": "Sarah",   "gender": "Female", "tone": "Friendly, Clear",    "language": "en"},
        {"voice_id": "kokoro:af_sky",     "name": "Sky",     "gender": "Female", "tone": "Bright, Youthful",   "language": "en"},
        {"voice_id": "kokoro:am_adam",    "name": "Adam",    "gender": "Male",   "tone": "Deep, Confident",    "language": "en"},
        {"voice_id": "kokoro:am_michael", "name": "Michael", "gender": "Male",   "tone": "Calm, Authoritative","language": "en"},
        {"voice_id": "kokoro:bf_emma",    "name": "Emma",    "gender": "Female", "tone": "British, Polished",  "language": "en"},
        {"voice_id": "kokoro:bm_george",  "name": "George",  "gender": "Male",   "tone": "British, Warm",      "language": "en"},
    ]

    def __init__(self) -> None:
        self._kokoro = None
        self._model_path = Path("models/kokoro-v1.0.onnx")
        self._voices_path = Path("models/voices-v1.0.bin")

    def _ensure_models(self):
        """Downloads Kokoro ONNX model and voices if missing."""
        os.makedirs("models", exist_ok=True)
        from huggingface_hub import hf_hub_download  # type: ignore
        
        repo_id = "fastrtc/kokoro-onnx"
        
        if not self._model_path.exists() or self._model_path.stat().st_size < 1000:
            logger.info("Downloading Kokoro ONNX model (~300MB)...")
            path = hf_hub_download(repo_id=repo_id, filename="kokoro-v1.0.onnx", local_dir="models")
            if Path(path) != self._model_path:
                shutil.move(path, self._model_path)
        
        if not self._voices_path.exists() or self._voices_path.stat().st_size < 1000:
            logger.info("Downloading Kokoro voices (monolithic)...")
            path = hf_hub_download(repo_id=repo_id, filename="voices-v1.0.bin", local_dir="models")
            if Path(path) != self._voices_path:
                shutil.move(path, self._voices_path)

    def _load(self):
        if self._kokoro is not None:
            return
        try:
            self._ensure_models()
            from kokoro_onnx import Kokoro  # type: ignore
            
            # Patch np.load for NumPy 2.x compatibility (allow_pickle=True is needed for voices.bin)
            import numpy as _np
            orig_load = _np.load
            _np.load = lambda *args, **kwargs: orig_load(*args, **{**kwargs, "allow_pickle": True})
            try:
                self._kokoro = Kokoro(str(self._model_path), str(self._voices_path))
            finally:
                _np.load = orig_load
                
            logger.info("Kokoro-ONNX loaded successfully (with NumPy 2.x patch).")
        except Exception as e:
            logger.error(f"Kokoro-ONNX load error: {e}")
            raise

    def synthesize_to_wav(self, text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        voice_id = voice.removeprefix("kokoro:") if ":" in voice else voice
        try:
            self._load()
            samples, sample_rate = self._kokoro.create(text, voice=voice_id, speed=speed)
            sf.write(str(output_path), samples, sample_rate)
        except Exception as e:
            logger.error(f"Kokoro synthesis error: {e}")
            _silent_wav(output_path)


# ---------------------------------------------------------------------------
# Chatterbox  (MIT)
# ---------------------------------------------------------------------------

class ChatterboxProvider:
    """
    Resemble AI Chatterbox. MIT-licensed. Emotion exaggeration control.
    Supports [laugh], [cough], [breath] paralinguistic tags.
    voice IDs: chatterbox:default (uses built-in reference)
    """

    VOICES = [
        {"voice_id": "chatterbox:default",    "name": "Chatterbox Default", "gender": "Neutral", "tone": "Expressive, Dynamic",  "language": "en"},
        {"voice_id": "chatterbox:excited",    "name": "Chatterbox Excited", "gender": "Neutral", "tone": "High Energy, Bright",   "language": "en"},
        {"voice_id": "chatterbox:calm",       "name": "Chatterbox Calm",    "gender": "Neutral", "tone": "Relaxed, Steady",       "language": "en"},
        {"voice_id": "chatterbox:mysterious", "name": "Chatterbox Mystery", "gender": "Neutral", "tone": "Low, Dramatic",         "language": "en"},
    ]

    # emotion exaggeration per sub-voice
    _EXAGGERATION = {
        "default": 0.5,
        "excited": 0.8,
        "calm": 0.2,
        "mysterious": 0.7,
    }

    def __init__(self) -> None:
        self._model = None

    def _load(self):
        if self._model is not None:
            return
        try:
            import torch
            # Chatterbox often fails on Python 3.12+ due to distutils removal
            from chatterbox.tts import ChatterboxTTS  # type: ignore
            device = "cuda" if torch.cuda.is_available() else "cpu"
            self._model = ChatterboxTTS.from_pretrained(device=device)
            logger.info(f"Chatterbox loaded on {device}.")
        except ImportError as e:
            logger.error(f"Chatterbox not installed or incompatible with this Python version: {e}")
            raise RuntimeError("Chatterbox engine unavailable in this environment.")
        except Exception as e:
            logger.error(f"Chatterbox load error: {e}")
            raise

    def synthesize_to_wav(self, text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        sub = (voice.removeprefix("chatterbox:") if ":" in voice else voice).lower()
        exag = self._EXAGGERATION.get(sub, 0.5)
        try:
            self._load()
            import torchaudio
            wav = self._model.generate(text, exaggeration=exag)
            torchaudio.save(str(output_path), wav, self._model.sr)
        except Exception as e:
            logger.error(f"Chatterbox synthesis error: {e}")
            _silent_wav(output_path)


# ---------------------------------------------------------------------------
# XTTS-v2  (Coqui Public Model License — non-commercial)
# ---------------------------------------------------------------------------

class XTTSv2Provider:
    """
    Zero-shot voice cloning from a 6-second reference audio.
    Supports 17+ languages.
    voice IDs: xtts:default | xtts:<path/to/reference.wav>
    NOTE: Coqui Public Model License – not for commercial use.
    """

    VOICES = [
        {"voice_id": "xtts:default",  "name": "XTTS Default",    "gender": "Neutral", "tone": "Natural, Neutral",   "language": "en"},
        {"voice_id": "xtts:clone",    "name": "XTTS Voice Clone", "gender": "Neutral", "tone": "Cloned from sample", "language": "multi"},
    ]

    def __init__(self) -> None:
        self._tts = None

    def _load(self):
        if self._tts is not None:
            return
        try:
            # TTS/XTTS-v2 often fails on Python 3.12+ due to distutils removal
            from TTS.api import TTS  # type: ignore
            import torch
            gpu = torch.cuda.is_available()
            self._tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2", gpu=gpu)
            logger.info(f"XTTS-v2 loaded (gpu={gpu}).")
        except ImportError as e:
            logger.error(f"XTTS-v2 (package 'TTS') not installed or incompatible: {e}")
            raise RuntimeError("XTTS-v2 engine unavailable in this environment.")
        except Exception as e:
            logger.error(f"XTTS-v2 load error: {e}")
            raise

    def synthesize_to_wav(self, text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        ref = voice.removeprefix("xtts:") if ":" in voice else ""
        # Use a bundled short reference audio or the provided path
        ref_wav = ref if (ref and Path(ref).exists()) else None
        try:
            self._load()
            if ref_wav:
                self._tts.tts_to_file(
                    text=text,
                    speaker_wav=ref_wav,
                    language="en",
                    file_path=str(output_path),
                )
            else:
                # Use built-in speaker from model
                speakers = getattr(self._tts, "speakers", []) or []
                spk = speakers[0] if speakers else None
                self._tts.tts_to_file(
                    text=text,
                    speaker=spk,
                    language="en",
                    file_path=str(output_path),
                )
        except Exception as e:
            logger.error(f"XTTS-v2 synthesis error: {e}")
            _silent_wav(output_path)


# ---------------------------------------------------------------------------
# Bark  (MIT)
# ---------------------------------------------------------------------------

class BarkProvider:
    """
    Transformer-based generative audio. Can produce laughter, sighs, music.
    MIT licensed. Slow on CPU (~30-60s per sentence).
    voice IDs: bark:v2/en_speaker_0 … bark:v2/en_speaker_9
    Special tags in text: [laughs], [sighs], [music], [gasps], [clears throat]
    """

    VOICES = [
        {"voice_id": "bark:v2/en_speaker_0", "name": "Bark Speaker 0", "gender": "Male",   "tone": "Conversational", "language": "en"},
        {"voice_id": "bark:v2/en_speaker_1", "name": "Bark Speaker 1", "gender": "Female", "tone": "Narration, Clear","language": "en"},
        {"voice_id": "bark:v2/en_speaker_2", "name": "Bark Speaker 2", "gender": "Male",   "tone": "Dramatic",       "language": "en"},
        {"voice_id": "bark:v2/en_speaker_3", "name": "Bark Speaker 3", "gender": "Female", "tone": "Warm, Expressive","language": "en"},
        {"voice_id": "bark:v2/en_speaker_4", "name": "Bark Speaker 4", "gender": "Male",   "tone": "Deep, Calm",     "language": "en"},
        {"voice_id": "bark:v2/en_speaker_6", "name": "Bark Speaker 6", "gender": "Female", "tone": "Bright, Lively", "language": "en"},
        {"voice_id": "bark:v2/en_speaker_9", "name": "Bark Speaker 9 (Laugh)", "gender": "Male", "tone": "Expressive, Fun", "language": "en"},
    ]

    def __init__(self) -> None:
        self._preload = None

    def _load(self):
        if self._preload is not None:
            return
        try:
            from bark import preload_models  # type: ignore
            preload_models()
            self._preload = True
            logger.info("Bark models loaded.")
        except Exception as e:
            logger.error(f"Bark load error: {e}")
            raise

    def synthesize_to_wav(self, text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        history_prompt = voice.removeprefix("bark:") if ":" in voice else "v2/en_speaker_0"
        try:
            self._load()
            from bark import generate_audio, SAMPLE_RATE  # type: ignore
            audio_array = generate_audio(text, history_prompt=history_prompt)
            sf.write(str(output_path), audio_array.astype("float32"), SAMPLE_RATE)
        except Exception as e:
            logger.error(f"Bark synthesis error: {e}")
            _silent_wav(output_path)


# ---------------------------------------------------------------------------
# Fish Speech  (API-based)
# ---------------------------------------------------------------------------

class FishSpeechProvider:
    """
    Fish Audio cloud API. Ultra-HD multilingual quality.
    Needs FISH_SPEECH_API_KEY in environment.
    voice IDs: fish:<reference_id>  (Fish Audio model/voice reference ID)
    """

    VOICES = [
        {"voice_id": "fish:default",  "name": "Fish Default",  "gender": "Neutral", "tone": "Natural, HD", "language": "multi"},
        {"voice_id": "fish:male-en",  "name": "Fish Male EN",  "gender": "Male",    "tone": "Clear, Deep", "language": "en"},
        {"voice_id": "fish:female-en","name": "Fish Female EN", "gender": "Female",  "tone": "Smooth, HD",  "language": "en"},
    ]

    def __init__(self) -> None:
        self.api_key = os.environ.get("FISH_SPEECH_API_KEY", "")

    def synthesize_to_wav(self, text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        if not self.api_key:
            logger.warning("No FISH_SPEECH_API_KEY set. Writing silent WAV.")
            _silent_wav(output_path)
            return

        import httpx
        ref_id = voice.removeprefix("fish:") if ":" in voice else voice
        url = "https://api.fish.audio/v1/tts"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload: dict = {"text": text, "format": "wav"}
        if ref_id and ref_id not in ("default", "male-en", "female-en"):
            payload["reference_id"] = ref_id

        try:
            with httpx.Client(timeout=90.0) as client:
                resp = client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                output_path.write_bytes(resp.content)
        except Exception as e:
            logger.error(f"Fish Speech API error: {e}")
            _silent_wav(output_path)


# ---------------------------------------------------------------------------
# pyttsx3 fallback
# ---------------------------------------------------------------------------

class Pyttsx3Provider:
    """System TTS fallback — always available, basic quality."""

    VOICES: list[dict] = []  # populated dynamically in __init__

    def __init__(self) -> None:
        import pyttsx3  # type: ignore
        self.engine = pyttsx3.init()
        sys_voices = self.engine.getProperty("voices") or []
        self.VOICES = [
            {
                "voice_id": f"pyttsx3:{v.name}",
                "name": v.name,
                "gender": "Female" if "female" in (v.gender or "").lower() else "Male",
                "tone": "System TTS",
                "language": "en",
            }
            for v in sys_voices[:4]  # limit to first 4 system voices
        ]

    def synthesize_to_wav(self, text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        import pyttsx3  # type: ignore
        name_part = voice.removeprefix("pyttsx3:").lower() if ":" in voice else voice.lower()
        voices = self.engine.getProperty("voices") or []
        selected_id = None
        for v in voices:
            if name_part in str(v.name).lower():
                selected_id = v.id
                break
        if selected_id:
            self.engine.setProperty("voice", selected_id)
        base_rate = self.engine.getProperty("rate")
        self.engine.setProperty("rate", max(80, min(300, int(base_rate * speed))))
        self.engine.save_to_file(text, str(output_path))
        self.engine.runAndWait()


# ---------------------------------------------------------------------------
# Registry + engine-prefix routing
# ---------------------------------------------------------------------------

# All metadata about each engine for seeding the DB
ENGINE_METADATA = {
    "kokoro": {
        "display_name": "Kokoro-82M",
        "description": "Highly efficient 82M-parameter model, CPU-friendly, high naturalness.",
        "license": "Apache 2.0",
        "engine_type": "local",
    },
    "chatterbox": {
        "display_name": "Chatterbox",
        "description": "MIT-licensed model by Resemble AI with emotion exaggeration and paralinguistic tags [laugh], [cough].",
        "license": "MIT",
        "engine_type": "local",
    },
    "xtts": {
        "display_name": "XTTS-v2",
        "description": "Zero-shot voice cloning from 6-second sample. 17+ languages. Non-commercial license.",
        "license": "Coqui CPML (non-commercial)",
        "engine_type": "local",
    },
    "bark": {
        "display_name": "Bark",
        "description": "Transformer-based generation with non-verbal sounds: [laughs], [sighs], music. MIT licensed.",
        "license": "MIT",
        "engine_type": "local",
    },
    "fish": {
        "display_name": "Fish Speech",
        "description": "Cloud API by Fish Audio. Ultra-HD multilingual quality. Needs API key.",
        "license": "Proprietary (API)",
        "engine_type": "api",
    },
    "pyttsx3": {
        "display_name": "System TTS (pyttsx3)",
        "description": "System-level TTS fallback. Always available, lower quality.",
        "license": "LGPL",
        "engine_type": "local",
    },
}

ALL_VOICES: list[dict] = (
    KokoroProvider.VOICES
    + ChatterboxProvider.VOICES
    + XTTSv2Provider.VOICES
    + BarkProvider.VOICES
    + FishSpeechProvider.VOICES
)


class TTSRegistry:
    """
    Lazily instantiates TTS providers and routes voice IDs by engine prefix.
    Voice IDs must follow the format:  "engine_name:voice_id"
    """

    _ENGINE_CLASSES = {
        "kokoro":      KokoroProvider,
        "chatterbox":  ChatterboxProvider,
        "xtts":        XTTSv2Provider,
        "bark":        BarkProvider,
        "fish":        FishSpeechProvider,
        "pyttsx3":     Pyttsx3Provider,
    }

    def __init__(self) -> None:
        self._instances: Dict[str, object] = {}
        self._status: Dict[str, str] = {}

        # Probe if Kokoro is installed (fast probe, no model load)
        for engine_name in ("kokoro", "chatterbox", "xtts", "bark", "fish", "pyttsx3"):
            self._status[engine_name] = "ready"  # assume ready; will fail on first use if not

    def _get_instance(self, engine_name: str) -> Optional[object]:
        if engine_name in self._instances:
            return self._instances[engine_name]
        cls = self._ENGINE_CLASSES.get(engine_name)
        if cls is None:
            return None
        try:
            inst = cls()
            self._instances[engine_name] = inst
            self._status[engine_name] = "ready"
            return inst
        except Exception as e:
            logger.error(f"Failed to initialise {engine_name}: {e}")
            self._status[engine_name] = "unavailable"
            return None

    def get_provider_for_voice(self, voice: str) -> TTSProvider:
        engine_name = voice.split(":")[0] if ":" in voice else "pyttsx3"
        provider = self._get_instance(engine_name)
        if provider is None:
            logger.warning(f"Engine '{engine_name}' unavailable; falling back to pyttsx3.")
            provider = self._get_instance("pyttsx3")
        return provider  # type: ignore[return-value]

    def engine_statuses(self) -> Dict[str, str]:
        return dict(self._status)


def build_tts_provider() -> TTSProvider:
    registry = TTSRegistry()

    class DelegatingProvider:
        def synthesize_to_wav(
            self, text: str, voice: str, output_path: Path, speed: float = 1.0
        ) -> None:
            provider = registry.get_provider_for_voice(voice)
            provider.synthesize_to_wav(text, voice, output_path, speed)

    # Expose registry for status queries
    delegating = DelegatingProvider()
    delegating._registry = registry  # type: ignore[attr-defined]
    return delegating
