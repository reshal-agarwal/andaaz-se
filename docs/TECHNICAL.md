# Andaaz Se technical documentation

Team: Reshal Agarwal and Anubhav Kayal. Built for WeMakeDevs × AWS Builder Center, Bharat Builds Tour: Winter Hacks (December 17 to 20, 2026).

Andaaz Se takes a video of a grandmother cooking and writes a recipe a beginner can follow. Hindi cooking talk is full of amounts that only make sense if you watch: "thoda sa ghee", "ek chutki elaichi", "jab tak paani sookh na jaaye". The app finds those phrases in the speech, looks at the video around the moment each was said, and replaces each one with a measure and a visible check. Every measure also records where it came from.

## System overview

```mermaid
flowchart LR
    U["Browser<br/>React + Vite"] -->|"1. presigned PUT"| S3[("Amazon S3<br/>videos, frames, audio")]
    U -->|"2. POST /api/analyze/stream"| L["AWS Lambda<br/>FastAPI + Lambda Web Adapter<br/>Function URL, response streaming"]
    L -->|"3. transcription job"| T["Amazon Transcribe<br/>hi-IN + en-IN"]
    T -->|"JSON with word timestamps"| S3
    L -->|"4. cue detection"| C["Andaaz cue detector<br/>(in-process)"]
    L -->|"5. agent run"| A["Strands Agents<br/>BedrockModel"]
    A -->|"tool: analyze_cooking_visuals_tool"| B["Amazon Bedrock<br/>Nova Pro"]
    B -->|"reads video by s3Location"| S3
    L -->|"6. save"| D[("Amazon DynamoDB<br/>recipe vault")]
    U -->|"read aloud"| L
    L --> P["Amazon Polly<br/>Kajal neural"]
    L -.optional.-> X["Amazon Translate, SNS, Rekognition"]
    H["AWS Amplify Hosting"] -->|serves| U
```

The frontend is a static React build hosted on Amplify. The backend is one FastAPI app that runs unchanged on Lambda through the AWS Lambda Web Adapter layer. The stack in `infra/template.yaml` is deployed with the SAM CLI and creates the Lambda function and its Function URL, the S3 media bucket, the DynamoDB table and an SNS topic.

## How a video becomes a recipe

```mermaid
sequenceDiagram
    participant B as Browser
    participant API as Lambda (FastAPI)
    participant S3
    participant TR as Transcribe
    participant AG as Strands agent
    participant NP as Nova Pro
    participant DB as DynamoDB
    B->>API: POST /api/upload-url
    API-->>B: presigned PUT URL
    B->>S3: upload video
    B->>API: POST /api/analyze/stream
    API-->>B: trace: Transcribe running
    API->>TR: start job, poll until done
    TR-->>API: word-level timestamps
    API-->>B: trace: transcript and cues ready
    API->>AG: segments, flagged cues, video URI
    AG->>NP: analyze_cooking_visuals_tool(video, cues)
    NP-->>AG: visual observations
    API-->>B: trace: tool call, arguments, latency
    AG-->>API: recipe JSON
    API->>DB: put recipe
    API-->>B: result: recipe
```

The analyze endpoint streams newline-delimited JSON. Each line is either a trace event, the final recipe, or an error. A three-minute video can take longer than API Gateway's 30-second limit, so the backend is exposed through a Lambda Function URL in `RESPONSE_STREAM` mode with a 10-minute timeout. The browser reads the stream with `fetch` and a `TextDecoderStream`, and shows each stage as it finishes. A stage that is still running shows a spinner and is replaced in place when it completes.

## Finding the vague phrases

Transcribe runs with language identification across `hi-IN` and `en-IN`. Its word items are grouped into spoken segments, split at sentence punctuation, at pauses longer than 1.6 seconds, or after 18 seconds (`backend/app/tools/transcribe_tool.py`).

Transcribe writes Hindi in Devanagari script, so a detector that only knows romanized Hinglish finds nothing in real output. The detector has two pattern lists, one romanized ("thoda sa", "jab tak", "dheemi aanch") and one in Devanagari ("थोड़ा सा", "पानी सूख न जाए", "धीमी आंच"). Both the text and the patterns are NFC-normalized, so letters with a nukta such as ड़ match whether they arrive as one code point or two. Python's `\b` does not work inside Devanagari words because vowel signs are not word characters, so the Devanagari patterns use a lookbehind on the Devanagari block instead.

Each match gets a category (quantity, visual doneness, timing, heat level, technique) and a time window from two seconds before the phrase to four seconds after it. That window is what the agent is asked to look at.

## The agent

`backend/app/agent.py` builds a Strands `Agent` with a `BedrockModel` and one tool, `analyze_cooking_visuals_tool`. The tool sends the S3 video to Nova Pro through the Bedrock Converse API using an `s3Location` source, so the video is never downloaded into Lambda. The model is told to describe only what happens on screen in each window: the spoon or katori used, how long a pour lasts, colour and texture.

The agent then writes the recipe in a fixed JSON schema. Two fields in each step matter for trust:

- `measure_basis` is `seen_in_video`, `heard` (Dadi said a number) or `estimated` (a standard kitchen convention).
- `evidence_sec` is the moment in the video that backs the measure.

The prompt forbids `seen_in_video` without a timestamp. Any other value from the model is stored as `estimated`. The recipe page shows this as a badge on each step, for example "Seen in video" with "at 00:07".

A Strands hook (`backend/app/agent_hooks.py`) listens for `BeforeToolCallEvent` and `AfterToolCallEvent`. It turns each tool call into a trace event with the tool name, a short summary of the arguments, the number of observations returned and the time taken. The judges' view of "what the agent did" is these real events, not a scripted animation.

## When something fails

If the Strands agent raises, the trace records the error and the backend tries one direct Bedrock Converse call with the same inputs. If Bedrock itself is unavailable, the backend builds the recipe from the transcript alone using the offline converter described below, and the trace says so. If Transcribe fails, the user is asked to type Dadi's words instead. No failure is silently swallowed.

## The offline converter

`backend/app/andaaz_lookup.py` maps a phrase and its sentence to a measure without any model. It first finds the ingredient in the sentence (romanized or Devanagari), then looks up the phrase for that kind of ingredient. "Thoda sa" means 2 tbsp for ghee, 1/2 tsp for salt and 1/4 cup for milk. "Ek chutki" means a pinch, or 8 to 10 strands for saffron. Doneness phrases map to a check a beginner can perform, such as dragging a spatula through the centre to see whether liquid flows back. This converter runs when there is no AWS account (sample mode), when Bedrock is unavailable, and in the "Type her words" flow. Its results are always labelled as standard measures.

## Data model

```mermaid
classDiagram
    class RecipeResult {
        recipe_id
        dish_name
        servings
        total_time_minutes
        mode
        video_s3_uri
        vague_cues_resolved
        ingredients
        steps
        agent_trace
    }
    class AlignedStep {
        step_number
        start_sec
        end_sec
        what_dadi_said
        vague_cue_detected
        what_dadi_did_visually
        exact_translation
        visual_doneness_cue
        heat_level
        measure_basis
        evidence_sec
    }
    class IngredientItem {
        name
        dadi_phrase
        exact_quantity
        metric_grams_or_ml
    }
    class AgentTraceEvent {
        step
        service
        status
        duration_ms
        summary
    }
    RecipeResult "1" --> "*" AlignedStep
    RecipeResult "1" --> "*" IngredientItem
    RecipeResult "1" --> "*" AgentTraceEvent
```

Recipes are stored in DynamoDB table `andaaz-se-recipes` with `recipe_id` as the partition key and on-demand billing. In sample mode the same records live in an in-memory dictionary.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/health`, `GET /api/aws-status` | liveness and which mode and region the backend is in |
| `POST /api/upload-url` | presigned S3 PUT URL for the video |
| `POST /api/analyze/stream` | the pipeline, streamed as NDJSON |
| `POST /api/analyze` | the same pipeline as one JSON response |
| `GET /api/demo`, `GET /api/recipes`, `GET /api/recipes/{id}` | sample recipe and the vault |
| `POST /api/speak`, `POST /api/narration` | Polly audio for one step or the whole recipe |
| `POST /api/translate`, `POST /api/share`, `POST /api/ask` | Translate, SNS share, questions about the recipe |
| `POST /api/clips`, `GET /api/clips/status`, `POST /api/full-video` | optional Nova Reel illustration clips |

## Frontend

The React app (`frontend/src`) uses a small hash router so it works on any static host. The recipe page has a strip that shows each vague sentence with the phrase highlighted, the exact instruction under it, and the evidence badge. Clicking a card moves the synced video player to that step. The cook page shows one step at a time in large text. Its hands-free mode uses the browser's speech recognition to listen for "next", "back", "repeat", "kitna" and "kab tak" in English, Hinglish or Hindi, and ignores what it hears while the app is speaking. Step audio comes from Amazon Polly's Kajal neural voice, with the standard Aditi voice as a fallback, and the browser's own voice when Polly is not connected.

## Deployment

```bash
sam build -t infra/template.yaml
sam deploy --guided   # parameters: BedrockModelId, FrontendOrigin
```

In `ap-south-1` the Bedrock model ID is the APAC inference profile `apac.amazon.nova-pro-v1:0`; in US regions it is `us.amazon.nova-pro-v1:0`. Nova Reel is not offered in Mumbai, so the clip feature stays off there. The frontend is built with `VITE_API_BASE` set to the Function URL followed by `api`, and deployed to Amplify. CORS is handled only by FastAPI, because adding Function URL CORS as well sends the allow-origin header twice and browsers reject it. On Lambda, credentials come from the function's role through environment variables that include a session token, and the backend passes that token to boto3.

## Running locally

```bash
cd backend && uv sync --extra dev && uv run uvicorn app.main:app --reload --port 8000
cd frontend && npm install && npm run dev
```

With `USE_MOCK_AWS=true` (the default) no AWS account is needed. Typed words still produce measured recipes from the offline converter, and a video shows the sample recipe.

## Tests

`cd backend && uv run --extra dev pytest -q` runs 36 tests. They cover Hinglish and Devanagari cue detection, the offline converter, the streamed endpoint, recovery of JSON from model replies, and the live pipeline with AWS stubbed: an agent failure that falls back visibly, tool-call tracing, evidence parsing and the session-token handling. GitHub Actions runs these tests and a frontend typecheck and build on every push.

## Limits

Measures seen in the video depend on the camera seeing the hands and the pan. Transcribe sometimes mishears kitchen words, and the detector covers common spellings rather than every variant. Nova Pro reads the whole video in one request, which suits clips of a few minutes.
