"""The offline converter must give concrete, ingredient-aware measurements."""

from app.andaaz_lookup import canonical_cue, convert_cue


def test_ingredient_aware_quantities():
    ghee = convert_cue("thoda sa", "Ab thoda sa ghee daalo")
    assert ghee.ingredient == "Ghee" and ghee.exact_quantity == "2 tbsp"
    salt = convert_cue("thoda sa", "thoda sa namak")
    assert salt.exact_quantity == "1/2 tsp"
    saffron = convert_cue("ek chutki", "ek chutki kesar daal do")
    assert "strands" in (saffron.exact_quantity or "")


def test_devanagari_cues_convert():
    cv = convert_cue("थोड़ा सा", "इसमें थोड़ा सा घी डालो")
    assert cv.ingredient == "Ghee" and cv.metric == "30 ml"
    assert convert_cue("धीमी आंच", "धीमी आंच पर पकाओ").heat_level == "Low"
    assert convert_cue("पानी सूख", "पानी सूख न जाए").doneness_cue


def test_canonical_cue_order():
    assert canonical_cue("dheemi aanch") == "low"
    assert canonical_cue("ghee chhodne") == "chhod"
    assert canonical_cue("unknown words") is None
