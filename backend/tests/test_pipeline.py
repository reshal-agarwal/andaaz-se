"""Unit and API tests for Andaaz Se."""

from fastapi.testclient import TestClient

from app.main import app
from app.tools.aligner_tool import format_timestamp_mmss
from app.tools.transcribe_tool import detect_vague_andaaz_cues, parse_transcribe_items_to_segments

client = TestClient(app)


def test_format_timestamp_mmss():
    assert format_timestamp_mmss(0) == "00:00"
    assert format_timestamp_mmss(65) == "01:05"
    assert format_timestamp_mmss(125.4) == "02:05"


def test_parse_transcribe_items_to_segments():
    sample_json = {
        "results": {
            "items": [
                {"type": "pronunciation", "start_time": "0.0", "end_time": "0.5", "alternatives": [{"content": "Thoda"}]},
                {"type": "pronunciation", "start_time": "0.5", "end_time": "0.8", "alternatives": [{"content": "sa"}]},
                {"type": "pronunciation", "start_time": "0.9", "end_time": "1.3", "alternatives": [{"content": "ghee"}]},
                {"type": "punctuation", "alternatives": [{"content": "."}]},
            ]
        }
    }
    segs = parse_transcribe_items_to_segments(sample_json)
    assert len(segs) == 1
    assert segs[0]["text"] == "Thoda sa ghee."
    assert segs[0]["start_sec"] == 0.0
    assert segs[0]["end_sec"] == 1.3


def test_detect_vague_andaaz_cues():
    segments = [
        {"start_sec": 5.0, "end_sec": 12.0, "text": "Ismein thoda sa ghee aur ek chutki elaichi daal do."},
        {"start_sec": 15.0, "end_sec": 24.0, "text": "Pehle gajar ka paani sookhna chahiye, tab andaaz se doodh daalna."},
    ]
    cues = detect_vague_andaaz_cues(segments)
    phrases = {c.phrase.lower() for c in cues}
    assert "thoda sa" in phrases
    assert "ek chutki" in phrases
    assert "andaaz se" in phrases
    assert any(c.category == "visual_doneness" for c in cues)


def test_health_and_demo_endpoints():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"

    demo = client.get("/api/demo")
    assert demo.status_code == 200
    data = demo.json()
    assert data["dish_name"] == "Dadi's Winter Gajar Ka Halwa"
    assert len(data["steps"]) == 5
    assert data["vague_cues_resolved"] == 5


def test_mock_custom_analyze_and_ask():
    analyze_resp = client.post(
        "/api/analyze",
        json={
            "dish_hint": "Dadi's Aloo Paratha",
            "custom_transcript": "Ismein thoda sa namak aur andaaz se ajwain daal do.",
            "use_demo": False,
        },
    )
    assert analyze_resp.status_code == 200
    recipe = analyze_resp.json()
    assert recipe["vague_cues_resolved"] >= 2

    ask_resp = client.post(
        "/api/ask",
        json={
            "question": "My carrots still have water, should I pour the milk now?",
            "recipe": recipe,
            "current_step_number": 1,
        },
    )
    assert ask_resp.status_code == 200
    assert "visual_check_tip" in ask_resp.json()


def test_vault_translate_speak_and_share_endpoints():
    demo = client.get("/api/demo").json()

    recipes_resp = client.get("/api/recipes")
    assert recipes_resp.status_code == 200
    assert len(recipes_resp.json()) >= 1

    tr_resp = client.post("/api/translate", json={"recipe": demo, "target_language_code": "hi"})
    assert tr_resp.status_code == 200
    assert len(tr_resp.json()["steps"]) == 5

    spk_resp = client.post("/api/speak", json={"text": "Heat kadhai on medium flame", "language_code": "en-IN"})
    assert spk_resp.status_code == 200
    assert "voice_id" in spk_resp.json()

    share_resp = client.post("/api/share", json={"recipe": demo, "recipient_note": "Weekend halwa!"})
    assert share_resp.status_code == 200
    assert "message_id" in share_resp.json()
