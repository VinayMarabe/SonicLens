import os
import sys
import logging
from pathlib import Path

# Add the parent directory to sys.path to import our app
sys.path.append(os.getcwd())

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("smoke_test")

from app.services.tts_engine import build_tts_provider

def test_engines():
    provider = build_tts_provider()
    os.makedirs("test_outputs", exist_ok=True)

    test_cases = [
        ("kokoro:af_bella", "This is a focused test of the Kokoro-82M engine running on ONNX runtime with fixed HuggingFace URLs."),
    ]

    if os.environ.get("FISH_SPEECH_API_KEY"):
        test_cases.append(("fish:default", "This is the Fish Speech cloud API test."))

    for voice, text in test_cases:
        logger.info(f"Testing voice: {voice}")
        output_file = Path(f"test_outputs/{voice.replace(':', '_').replace('/', '_')}.wav")
        try:
            provider.synthesize_to_wav(text, voice, output_file)
            if output_file.exists() and output_file.stat().st_size > 44:
                logger.info(f"✅ SUCCESS: {voice} generated {output_file}")
            else:
                logger.error(f"❌ FAILURE: {voice} produced empty or missing file")
        except Exception as e:
            logger.error(f"❌ ERROR for {voice}: {e}")

if __name__ == "__main__":
    test_engines()
