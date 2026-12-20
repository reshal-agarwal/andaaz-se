# Andaaz Se: Dadi's cooking, measured

> Dadi says *"thoda sa ghee"* and pours from a katori without a word.
> Andaaz Se watches the video, hears the Hinglish, and tells a first-timer: **3 tbsp (45 ml) — seen in the video at 00:07.**

**Demo video:** linked in our Winter Hacks submission · Built from scratch during WeMakeDevs × AWS Builder Center, Bharat Builds Tour: Winter Hacks (Dec 17–20, 2026)

![Dadi said → you measure](docs/recipe-dadi-said-you-measure.png)

## The problem

Family recipes live in grandparents' hands, not on paper. When you film Dadi cooking, the important parts are things she never says out loud:

- **Quantities by feel:** *thoda sa*, *ek chutki*, *andaaz se*, *swad anusar*
- **Doneness by eye:** *jab tak paani sookh na jaaye*, *ghee chhodne tak*, *rang sunehra*
- **Heat by habit:** *tez aanch*, *dheemi aanch*

Recipe-from-video tools work from audio only, so they copy "a little ghee" straight into the recipe. A beginner can't cook from that.

## What Andaaz Se does

1. **Record or upload** a 1–3 minute phone video of Dadi cooking (or just type her words).
2. **Watch the pipeline work live.** Each stage streams in as it finishes: transcription, vague-cue detection, every tool call the agent makes, and saving to the vault.
3. **Get a recipe a first-timer can follow.** Each vague phrase is highlighted and paired with an exact measure, a visual "ready when" check and the heat level. A badge says where the number came from: **seen in video (with timestamp)**, **she said it**, or **standard measure**.
4. **Cook hands-free.** Big text, one step at a time, read aloud by Amazon Polly's Kajal neural voice in Hindi or Indian English. Say *"next"*, *"dobara"*, *"kitna?"* or *"kab tak?"* to move around without touching the screen.

## How it works

Full technical documentation, with architecture, sequence and data-model diagrams: [docs/TECHNICAL.md](docs/TECHNICAL.md).

```mermaid
flowchart LR
    UI["React app<br/>(Amplify)"] -->|presigned PUT| S3[(Amazon S3)]
    UI -->|"POST /api/analyze/stream<br/>(NDJSON progress)"| API["FastAPI on Lambda<br/>(Web Adapter, Function URL)"]
    API --> TR["Amazon Transcribe<br/>hi-IN + en-IN, word timestamps"]
    TR --> CUE["Andaaz cue detector<br/>romanized + Devanagari"]
    CUE --> AG["Strands Agent<br/>Bedrock Nova Pro"]
    AG -->|tool: analyze_cooking_visuals| S3
    AG --> DDB[(DynamoDB<br/>family vault)]
    API --> POLLY["Polly (Kajal neural)"]
```

1. **Upload:** the browser uploads the video straight to S3 with a presigned URL.
2. **Listen:** Amazon Transcribe identifies Hindi and English and returns word-level timestamps.
3. **Flag:** a cue detector finds *andaaz* phrases in both romanized Hinglish and Devanagari (which is what Transcribe returns for Hindi), and gives each one a time window to check visually.
4. **Watch and measure:** a Strands agent on Bedrock Nova Pro calls the `analyze_cooking_visuals` tool. The tool watches the S3 video around each flagged window (spoon or katori size, pour length, texture, colour) and returns measured steps. The agent must say how it knows each measure (`measure_basis`) and when in the video it saw it (`evidence_sec`).
5. **Stream and save:** every stage, including each agent tool call with its arguments and latency, streams to the UI as it happens. The recipe is saved to DynamoDB.

If the agent fails, the trace says so and the app falls back to a single Bedrock call, so nothing fails silently. With no AWS account the app runs in **sample mode**. Typed words are converted with an offline, ingredient-aware table (`backend/app/andaaz_lookup.py`, e.g. *thoda sa ghee* → 2 tbsp, *ek chutki kesar* → 8–10 strands), and those measures are labelled *standard measure*.

**Extras:** Amazon Translate (six Indian languages), SNS (share the grocery list) and Nova Reel (optional AI clips of what a step should look like, clearly labelled as AI).

## Run it locally (no AWS needed)

```bash
cd backend && uv sync --extra dev && uv run uvicorn app.main:app --reload --port 8000
cd frontend && npm install && npm run dev   # http://localhost:5173
```

To use real AWS, copy `.env.example` to `.env`, set `USE_MOCK_AWS=false`, and follow [AWS_BEGINNER_GUIDE.md](AWS_BEGINNER_GUIDE.md). Then run `uv run python check_aws.py` to verify access.

## Deploy

```bash
sam build -t infra/template.yaml && sam deploy --guided   # set FrontendOrigin to your Amplify URL
```

Copy the `ApiUrl` output, then in Amplify set `VITE_API_BASE=<ApiUrl>api` and connect the repo (it uses `amplify.yml`). The Lambda runs FastAPI unchanged through the AWS Lambda Web Adapter. A response-streaming Function URL lets a 3-minute video take as long as it needs without hitting API Gateway's 30-second limit.

## Tests

```bash
cd backend && uv run --extra dev pytest -q
```

The tests cover Devanagari and Hinglish cue detection, the offline converter, the streamed endpoint, and the live pipeline with AWS stubbed (agent failure → visible fallback, tool-call tracing, evidence parsing).

## Limits, honestly

- Measures seen in the video are only as good as the camera angle. Film her hands and the pan.
- Transcribe's Hindi model sometimes mishears kitchen words. The cue detector tolerates common spelling variants, not every one.
- Sample mode never claims to have seen anything: its measures are standard conversions.

## Where AWS fits

- **Amazon S3:** the browser uploads Dadi's video directly with a presigned URL; transcripts and audio are stored here too.
- **Amazon Transcribe:** Hindi + English speech-to-text with word-level timestamps.
- **Strands Agents (AWS open source) + Amazon Bedrock Nova Pro:** the agent watches the video around each vague phrase and returns measured steps with evidence.
- **AWS Lambda (Function URL, Lambda Web Adapter), deployed with the AWS SAM CLI:** runs the FastAPI backend and streams progress to the UI.
- **Amazon DynamoDB:** the family recipe vault. **Amazon Polly:** hands-free read-aloud in Hindi / Indian English. **AWS Amplify:** hosts the frontend.

## AI tools used

As the Winter Hacks rules require, the AI coding tools used to build this project:

- **Claude Code** (Anthropic, Claude Opus 5.5): code changes, tests, deployment scripts and documentation, reviewed by the team.

## Credits

Built on open-source software used under their licences: [Strands Agents SDK](https://github.com/strands-agents/sdk-python), [AWS Lambda Web Adapter](https://github.com/aws/aws-lambda-web-adapter), [FastAPI](https://fastapi.tiangolo.com), [Pydantic](https://docs.pydantic.dev), [boto3](https://github.com/boto/boto3), [React](https://react.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com) and [Lucide icons](https://lucide.dev). The suggested idea "Andaaz Se" comes from the Winter Hacks project ideas list. Everything else was written by the team during the event.
