"""Model replies arrive fenced or wrapped in prose; the parser must still find the recipe."""

import pytest

from app.tools.aligner_tool import extract_json_object


def test_fenced_json():
    assert extract_json_object('```json\n{"dish_name": "Kheer"}\n```') == {"dish_name": "Kheer"}


def test_json_inside_prose():
    text = 'I watched the video. Here is the recipe:\n{"steps": [{"title": "Ghee"}]}\nHope this helps!'
    assert extract_json_object(text)["steps"][0]["title"] == "Ghee"


def test_no_json_raises():
    with pytest.raises(ValueError):
        extract_json_object("Sorry, I could not see the video.")
