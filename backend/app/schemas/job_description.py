import re
import unicodedata

from pydantic import BaseModel, Field, field_validator

JD_MIN_LENGTH = 50
JD_MAX_LENGTH = 20000
JD_MAX_LINES = 120
MIN_LATIN_LETTER_RATIO = 0.8

ENGLISH_STOPWORDS = {
    "a",
    "and",
    "are",
    "as",
    "for",
    "in",
    "is",
    "of",
    "or",
    "our",
    "the",
    "to",
    "we",
    "with",
    "you",
}

UNICODE_PUNCTUATION_TRANSLATION = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u00a0": " ",
    },
)


def _normalize_job_description(text: str) -> str:
    normalized_text = unicodedata.normalize("NFKC", text)
    normalized_text = normalized_text.translate(UNICODE_PUNCTUATION_TRANSLATION)
    lines = [
        re.sub(r"[ \t]+", " ", line).strip()
        for line in normalized_text.strip().splitlines()
    ]
    return "\n".join(lines)


def _looks_like_english(text: str) -> bool:
    words = re.findall(r"[A-Za-z]+", text.lower())
    if len(words) < 10:
        return False

    letter_characters = [character for character in text if character.isalpha()]
    if not letter_characters:
        return False

    latin_letters = [
        character for character in letter_characters if character.encode().isascii()
    ]
    if len(latin_letters) / len(letter_characters) < MIN_LATIN_LETTER_RATIO:
        return False

    stopword_matches = sum(word in ENGLISH_STOPWORDS for word in words)
    return stopword_matches >= 3


class JobDescriptionRequest(BaseModel):
    job_description: str = Field(min_length=JD_MIN_LENGTH, max_length=JD_MAX_LENGTH)

    @field_validator("job_description")
    @classmethod
    def validate_job_description(cls, value: str) -> str:
        normalized_value = _normalize_job_description(value)
        non_empty_lines = [line for line in normalized_value.splitlines() if line.strip()]

        if len(non_empty_lines) > JD_MAX_LINES:
            raise ValueError("Job description is too long.")

        if not _looks_like_english(normalized_value):
            raise ValueError("Job description must be in English.")

        return normalized_value


class JobDescriptionResponse(BaseModel):
    message: str
