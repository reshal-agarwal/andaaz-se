"""Real Amazon Transcribe hi-IN output is Devanagari; the cue detector must catch it."""

import unicodedata

from app.tools.transcribe_tool import detect_vague_andaaz_cues


def _phrases(text: str) -> dict[str, str]:
    cues = detect_vague_andaaz_cues([{"start_sec": 0.0, "end_sec": 10.0, "text": text}])
    return {unicodedata.normalize("NFC", c.phrase): c.category for c in cues}


def test_devanagari_quantity_cues():
    found = _phrases("इसमें थोड़ा सा घी और एक चुटकी इलायची डाल दो, नमक स्वादानुसार।")
    assert found[unicodedata.normalize("NFC", "थोड़ा सा")] == "quantity"
    assert found["एक चुटकी"] == "quantity"
    assert found["स्वादानुसार"] == "quantity"


def test_devanagari_doneness_and_heat_cues():
    found = _phrases("धीमी आंच पर तब तक भूनो जब तक पानी सूख न जाए और घी छोड़ने लगे।")
    cats = set(found.values())
    assert {"heat_level", "technique", "timing", "visual_doneness"} <= cats


def test_precomposed_and_decomposed_nukta_both_match():
    precomposed = "\u0925\u094b\u095c\u093e \u0938\u093e"  # थोड़ा सा with U+095C
    decomposed = "\u0925\u094b\u0921\u093c\u093e \u0938\u093e"  # ड + nukta
    assert _phrases(precomposed) and _phrases(decomposed)


def test_no_false_positive_inside_words():
    # "चमकीला" (shiny) should match चमक, but "समक" mid-word must not trigger anything.
    assert _phrases("समकालीन रसोई") == {}


def test_mixed_script_utterance():
    found = _phrases("Ab andaaz se doodh daalo, फिर धीमी आंच पर पकाओ।")
    assert "andaaz se" in {p.lower() for p in found}
    assert "heat_level" in found.values()
