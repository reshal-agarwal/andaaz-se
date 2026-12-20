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


def test_analyze_stream_emits_trace_then_result():
    import json

    client = TestClient(app)
    with client.stream(
        "POST", "/api/analyze/stream", json={"dish_hint": "Chai", "custom_transcript": "Thoda sa doodh daalo"}
    ) as resp:
        assert resp.status_code == 200
        items = [json.loads(line) for line in resp.iter_lines() if line]
    assert items[0]["type"] == "trace"
    assert items[-1]["type"] == "result"
    assert items[-1]["recipe"]["ingredients"][0]["name"] == "Milk"


def _steps(text):
    data = TestClient(app).post("/api/analyze", json={"dish_hint": "Halwa", "custom_transcript": text}).json()
    return [s["exact_translation"] for s in data["steps"]]


def test_prefilled_commentary_converts_sensibly():
    ghee, carrots, milk, finish = _steps(
        "Kadhai garam karo aur thoda sa ghee daal do.\n"
        "Ab laal gajar tez aanch par bhoono jab tak paani sookh na jaaye.\n"
        "Ab andaaz se doodh daalo bas itna ki gajar doob jaye.\n"
        "Ek chutki elaichi aur swad anusar cheeni daal ke ghee chhodne tak pakao."
    )
    assert "Ghee: 2 tbsp" in ghee
    assert "Water" not in carrots
    assert milk.count("Milk:") == 1
    assert "Cardamom powder: 1/8 tsp" in finish and "Sugar:" in finish and "Ghee:" not in finish


def test_same_phrase_twice_in_a_line_measures_both():
    (line,) = _steps("Thoda sa ghee aur thoda sa namak daalo")
    assert "Ghee: 2 tbsp" in line and "Salt: 1/2 tsp" in line
