from __future__ import annotations

import re
import json
from pathlib import Path
from pydantic import BaseModel, Field

from PyPDF2 import PdfReader


SENTENCE_SPLIT_REGEX = re.compile(r"(?<=[.!?])\s+")


SCRIPT_PATTERN = re.compile(r"^([A-Z][A-Za-z0-9_]+)(?:\s*\([^)]*\))?:\s*(.*)$")


def split_sentences(text: str) -> list[dict[str, str]]:
    if not text or not text.strip():
        return []
        
    lines = text.splitlines()
    results = []
    current_speaker = "Narrator"
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
            
        match = SCRIPT_PATTERN.match(line)
        if match:
            # Found a speaker label like "Elena:" or "Elena (emotion):"
            current_speaker = match.group(1)
            content = match.group(2).strip()
            if content:
                chunks = SENTENCE_SPLIT_REGEX.split(content)
                for chunk in chunks:
                    if chunk.strip():
                        results.append({"text": chunk.strip(), "speaker": current_speaker})
            continue
            
        speaker = current_speaker
        # Fallback for generic quoted speech if we are currently Narrator
        if speaker == "Narrator" and ('"' in line or "'" in line):
            speaker = "Speaker 1"
            
        chunks = SENTENCE_SPLIT_REGEX.split(line)
        for chunk in chunks:
            if chunk.strip():
                results.append({"text": chunk.strip(), "speaker": speaker})
                
    return results

def detect_speakers(text: str) -> list[str]:
    sentences = split_sentences(text)
    speakers = list(set(s["speaker"] for s in sentences))
    if "Narrator" not in speakers:
        speakers.insert(0, "Narrator")
    return speakers

class DialogueLine(BaseModel):
    speaker: str = Field(description="The exact name of the character speaking. Note: If narration, use exactly 'Narrator'.")
    text: str = Field(description="The exact chronological sentence from the text.")
    emotion: str = Field(description="The inferred emotion of the speaker (e.g. 'Neutral', 'Angry', 'Sad').")
    type: str = Field(description="Either 'dialogue' or 'narration'.")

def extract_script_with_llm(text: str, api_key: str) -> list[dict]:
    from google import genai
    client = genai.Client(api_key=api_key)
    prompt = f"""
    Read the following text. Extract each sentence in chronological order exactly as written.
    Determine if it's spoken dialogue or narration. If dialogue, infer the exact character speaking based on the context. 
    If you're unsure, or if it's narration, use 'Narrator' as the speaker. Also infer the emotion.
    
    Text: {text}
    """
    try:
        response = client.models.generate_content(
            model='gemini-2.0-flash',
            contents=prompt,
            config={
                'response_mime_type': 'application/json',
            },
        )
        
        # Clean up the response text - sometimes LLMs wrap JSON in markdown blocks
        text = response.text.strip()
        if text.startswith("```json"):
            text = text[7:]
        if text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
            
        data = json.loads(text.strip())
        return data
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"LLM extraction failed: {e}")
        return []

def extract_text_from_txt(file_path: Path) -> str:
    return file_path.read_text(encoding="utf-8", errors="ignore")


def extract_text_from_pdf(file_path: Path) -> str:
    reader = PdfReader(str(file_path))
    text_parts: list[str] = []
    for page in reader.pages:
        extracted = page.extract_text() or ""
        if extracted.strip():
            text_parts.append(extracted)
    return "\n".join(text_parts)
