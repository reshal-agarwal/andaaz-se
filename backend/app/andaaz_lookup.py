"""Deterministic andaaz → measurement conversions.

Used when no model is available (offline/sample mode) and as a sanity anchor for
model output. Values follow common Indian home-kitchen conventions for ~4 servings.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

# Ingredient words (romanized + Devanagari) → (display name, ingredient class)
_INGREDIENTS: list[tuple[str, str, str]] = [
    (r"ghee|घी", "Ghee", "fat"),
    (r"\btel\b|\boil\b|तेल", "Oil", "fat"),
    (r"makhan|butter|मक्खन", "Butter", "fat"),
    (r"namak|\bsalt\b|नमक", "Salt", "salt"),
    (r"cheeni|chini|shakkar|sugar|चीनी|शक्कर", "Sugar", "sweet"),
    (r"doodh|\bmilk\b|दूध", "Milk", "liquid"),
    (r"paani|pani|water|पानी", "Water", "liquid"),
    (r"kesar|saffron|केसर", "Saffron", "saffron"),
    (r"elaichi|cardamom|इलायची", "Cardamom powder", "spice"),
    (r"haldi|turmeric|हल्दी", "Turmeric", "spice"),
    (r"mirch|chilli|chili|मिर्च", "Red chilli powder", "spice"),
    (r"jeera|cumin|जीरा", "Cumin seeds", "spice"),
    (r"garam masala|गरम मसाला", "Garam masala", "spice"),
    (r"\bhing\b|\bheeng\b|हींग", "Asafoetida (hing)", "pinch_only"),
    (r"kaju|badam|kishmish|nuts|काजू|बादाम|किशमिश", "Dry fruits", "nuts"),
    (r"dhaniya|coriander|धनिया", "Coriander leaves", "herb"),
]

# Canonical cue → regex over romanized or Devanagari phrase text
_CUE_KEYS: list[tuple[str, str]] = [
    ("chutki", r"chutki|चुटकी"),
    ("mutthi", r"mutthi|मुट्ठी"),
    ("swad", r"swad|taste|स्वाद"),
    ("doob", r"doob|डूब"),
    ("chammach", r"cham+ach|चम्मच"),
    ("halka", r"halka|zyada mat|zada mat|हल्का|ज़्यादा"),
    ("thoda", r"thod|little|some|थोड़"),
    ("andaaz", r"andaa|as needed|अंदा|अन्दा"),
    ("sookh", r"sookh|सूख"),
    ("chhod", r"chhod|छोड़"),
    ("mawa", r"mawa|khoya|मावा|खोया"),
    ("rang", r"rang|रंग"),
    ("high", r"tez|तेज"),
    ("low", r"dheemi|धीमी|हल्की\s*आ"),
    ("medium", r"madhyam|मध्यम"),
    ("bhoon", r"bhoon|bhun|भून|भुन"),
]

# (cue, ingredient class) → (exact quantity, metric). "*" is the fallback class.
_QUANTITIES: dict[tuple[str, str], tuple[str, str]] = {
    ("thoda", "fat"): ("2 tbsp", "30 ml"),
    ("thoda", "liquid"): ("1/4 cup", "60 ml"),
    ("thoda", "sweet"): ("2 tbsp", "25 g"),
    ("thoda", "spice"): ("1/2 tsp", "1 g"),
    ("thoda", "salt"): ("1/2 tsp", "3 g"),
    ("thoda", "nuts"): ("2 tbsp, chopped", "15 g"),
    ("thoda", "*"): ("1 tbsp", "15 ml"),
    ("halka", "*"): ("1/2 tsp", "2.5 ml"),
    ("chutki", "saffron"): ("8–10 strands, soaked in 1 tbsp warm milk", "~0.05 g"),
    ("chutki", "*"): ("1/8 tsp (a pinch)", "~0.3 g"),
    ("mutthi", "herb"): ("1/2 cup, loosely packed", "15 g"),
    ("mutthi", "*"): ("1/4 cup", "30–40 g"),
    ("swad", "sweet"): ("Start with 1/2 cup, taste, add 1 tbsp at a time", "100 g to start"),
    ("swad", "*"): ("Start with 1/2 tsp, taste, then adjust", "3 g to start"),
    ("chammach", "*"): ("1 tbsp (Dadi's serving spoon ≈ 1 tbsp)", "15 ml"),
    ("doob", "*"): ("Enough to cover the food by 1 cm", "≈ 1–1.5 cups for 500 g"),
    ("andaaz", "liquid"): ("2 cups, added 1/2 cup at a time", "500 ml"),
    ("andaaz", "fat"): ("3 tbsp", "45 ml"),
    ("andaaz", "*"): ("Start with 1 tbsp, adjust after tasting", "15 ml to start"),
}

_DONENESS: dict[str, str] = {
    "doob": "The liquid sits just level with the top of the food.",
    "sookh": "Drag a spatula through the centre: no liquid should flow back into the gap.",
    "chhod": "Shiny beads of ghee/oil appear at the pan edges and the mixture pulls away from the sides.",
    "mawa": "Thick, grainy and holds its shape on the spatula; it leaves the sides of the pan.",
    "rang": "Colour deepens evenly (no pale patches); compare against the start of the step.",
    "bhoon": "Raw smell is gone and the mixture darkens one shade; it no longer sticks in wet clumps.",
}
_HEAT = {"high": "High", "low": "Low", "medium": "Medium"}


@dataclass
class Conversion:
    cue: str
    ingredient: str | None
    exact_quantity: str | None
    metric: str | None
    doneness_cue: str | None
    heat_level: str | None


def _nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def canonical_cue(phrase: str) -> str | None:
    p = _nfc(phrase.lower())
    for key, pat in _CUE_KEYS:
        if re.search(_nfc(pat), p):
            return key
    return None


# Words that end one instruction and start the next ("ghee daalo aur namak…").
_CLAUSE_BREAK = re.compile(_nfc(r"[,;.!?।]|\b(?:aur|phir|and|then)\b|(?<!\S)(?:और|फिर)(?!\S)"))


def find_ingredient(utterance: str, start: int = 0, end: int = 0) -> tuple[str, str] | None:
    """The ingredient a phrase at utterance[start:end] refers to.

    Hinglish puts the amount before the noun ("thoda sa ghee"), so look right after the
    phrase first, then before it ("namak swad anusar"), staying in the same clause if possible.
    """
    u = _nfc(utterance.lower())
    found = [(m.start(), name, cls) for pat, name, cls in _INGREDIENTS for m in re.finditer(_nfc(pat), u)]
    if not found:
        return None
    breaks = [m.start() for m in _CLAUSE_BREAK.finditer(u)]
    clause_start = max((b for b in breaks if b < start), default=-1)
    clause_end = min((b for b in breaks if b >= end), default=len(u))

    def rank(item: tuple[int, str, str]) -> tuple[bool, bool, int]:
        pos = item[0]
        return (not clause_start < pos < clause_end, pos < start, abs(pos - start))

    _, name, cls = min(found, key=rank)
    return name, cls


def convert_phrase(phrase: str, utterance: str) -> list[Conversion]:
    """Convert every occurrence of a phrase ("thoda sa ghee aur thoda sa namak" has two)."""
    starts = [m.start() for m in re.finditer(re.escape(_nfc(phrase.lower())), _nfc(utterance.lower()))]
    return [convert_cue(phrase, utterance, at) for at in starts or [0]]


def convert_cue(phrase: str, utterance: str, at: int | None = None) -> Conversion:
    """Turn one vague phrase (in the context of its sentence) into a concrete instruction.

    A phrase that isn't a known amount ("jab tak") gets no quantity, rather than a made-up one.
    """
    key = canonical_cue(phrase) or ""
    if at is None:
        at = max(0, _nfc(utterance.lower()).find(_nfc(phrase.lower())))
    ing = find_ingredient(utterance, at, at + len(_nfc(phrase)))
    name, cls = ing if ing else (None, "*")
    qty = _QUANTITIES.get((key, cls)) or _QUANTITIES.get((key, "*"))
    return Conversion(
        cue=phrase,
        ingredient=name,
        exact_quantity=qty[0] if qty else None,
        metric=qty[1] if qty else None,
        doneness_cue=_DONENESS.get(key),
        heat_level=_HEAT.get(key),
    )
