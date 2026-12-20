"""Live-mode pipeline with AWS stubbed: trace events stream, agent failures are visible."""

import json
from types import SimpleNamespace

import app.agent as agent
from app.agent_hooks import ToolTraceHook
from app.config import Settings
from app.schemas import AnalyzeVideoRequest

LIVE = Settings(use_mock_aws=False, aws_access_key_id="k", aws_secret_access_key="s")
RECIPE_JSON = json.dumps(
    {"dish_name": "Halwa", "ingredients": [], "steps": [{"title": "Ghee", "start_sec": 0, "end_sec": 5,
                                                  "measure_basis": "seen_in_video", "evidence_sec": "3.5"},
                                                 {"title": "Milk", "measure_basis": "made-up"}]}
)


def _stub_aws(monkeypatch):
    monkeypatch.setattr(
        agent,
        "transcribe_cooking_video_tool",
        lambda uri: {"segments": [{"start_sec": 0, "end_sec": 5, "text": "thoda sa ghee"}],
                     "full_transcript": "thoda sa ghee", "vague_cues": [{"phrase": "thoda sa"}]},
    )
    monkeypatch.setattr(agent, "converse_bedrock_multimodal", lambda **_: RECIPE_JSON)
    monkeypatch.setattr(agent, "save_recipe_dynamodb", lambda *a: None)


def test_agent_failure_is_reported_and_falls_back(monkeypatch):
    _stub_aws(monkeypatch)

    class Boom:
        def __init__(self, **_):
            raise RuntimeError("AccessDeniedException")

    import strands

    monkeypatch.setattr(strands, "Agent", Boom)
    events = []
    req = AnalyzeVideoRequest(video_s3_uri="s3://b/v.mp4")
    recipe = agent.run_recipe_alignment_pipeline(req, LIVE, on_event=events.append)

    assert recipe.dish_name == "Halwa"
    statuses = [(e.step, e.status) for e in events]
    assert ("2. Hinglish Speech-to-Text", "running") in statuses
    assert any(s == "error" and "AccessDenied" in e.summary for e, (_, s) in zip(events, statuses))
    step4 = [e for e in recipe.agent_trace if e.step.startswith("4. ")]
    assert step4 and step4[0].status == "completed"
    assert events[-1].step == "5. Persist Recipe Vault"
    assert recipe.steps[0].measure_basis == "seen_in_video" and recipe.steps[0].evidence_sec == 3.5
    assert recipe.steps[1].measure_basis == "estimated" and recipe.steps[1].evidence_sec is None


def test_tool_trace_hook_records_calls():
    class Log(list):
        def running(self, step, service, summary):
            self.append(SimpleNamespace(step=step, status="running", summary=summary))

    log = Log()
    hook = ToolTraceHook(log)
    use = {"toolUseId": "t1", "name": "analyze_cooking_visuals_tool",
           "input": {"video_s3_uri": "s3://b/v.mp4", "vague_cues_json": "[1, 2, 3]"}}
    hook.before(SimpleNamespace(tool_use=use))
    result = {"status": "success", "content": [{"text": json.dumps({"visual_observations": [{}, {}]})}]}
    hook.after(SimpleNamespace(tool_use=use, result=result, exception=None))

    assert hook.calls == 1
    assert log[0].status == "running" and "3 items" in log[0].summary
    assert log[1].status == "completed" and "2 visual observations" in log[1].summary


def test_boto_session_keeps_session_token():
    from app.aws_clients import get_boto_session

    s = Settings(aws_access_key_id="AKIA", aws_secret_access_key="sec", aws_session_token="tok", aws_region="ap-south-1")
    creds = get_boto_session(s).get_credentials()
    assert creds.token == "tok" and creds.access_key == "AKIA"


def _raise(*_, **__):
    raise RuntimeError("Operation not allowed")


def test_bedrock_outage_falls_back_to_standard_measures(monkeypatch):
    saved = []
    monkeypatch.setattr(agent, "converse_bedrock_multimodal", _raise)
    monkeypatch.setattr(agent, "save_recipe_dynamodb", lambda s, r: saved.append(r))
    events = []
    req = AnalyzeVideoRequest(dish_hint="Halwa", custom_transcript="Thoda sa ghee daalo")
    recipe = agent.run_recipe_alignment_pipeline(req, LIVE, on_event=events.append)

    assert "2 tbsp" in recipe.steps[0].exact_translation
    assert recipe.steps[0].measure_basis == "estimated" and recipe.steps[0].evidence_sec is None
    assert not any("Bedrock" in s for s in recipe.aws_services_used)
    assert any(e.status == "error" and "Bedrock unavailable" in e.summary for e in recipe.agent_trace)
    assert events[-1].step == "5. Persist Recipe Vault"
    assert len(saved) == 1


def test_transcribe_outage_gives_a_friendly_error(monkeypatch):
    import pytest

    monkeypatch.setattr(agent, "transcribe_cooking_video_tool", _raise)
    with pytest.raises(RuntimeError, match="Type her words"):
        agent.run_recipe_alignment_pipeline(AnalyzeVideoRequest(video_s3_uri="s3://b/v.mp4"), LIVE)
