from app.services.text_processor import split_sentences


def test_split_sentences_basic() -> None:
    text = "Hello world. This is a test! Are you ready?"
    assert split_sentences(text) == ["Hello world.", "This is a test!", "Are you ready?"]


def test_split_sentences_empty() -> None:
    assert split_sentences("   ") == []
