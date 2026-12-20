"""Sample mode (no AWS) must still give a followable recipe for custom input."""

from fastapi.testclient import TestClient

from app.main import app


def test_sample_mode_custom_transcript_is_concrete():
    client = TestClient(app)
    resp = client.post(
        "/api/analyze",
        json={
            "dish_hint": "Suji Halwa",
            "custom_transcript": "Kadhai mein thoda sa ghee garam karo\nSuji daalo aur dheemi aanch par bhoono jab tak ghee chhodne lage",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["ingredients"][0]["name"] == "Ghee"
    assert "2 tbsp" in data["steps"][0]["exact_translation"]
    assert data["steps"][1]["heat_level"] == "Low"
    assert "Stage" not in data["steps"][0]["title"]
