# Andaaz Se — Audio-Visual Culinary Heritage Translator

> **WeMakeDevs × AWS Builder Center (Bharat Builds Tour — Winter Hacks)**  
> Turn Dadi's Hinglish running commentary and unspoken kitchen gestures (like *"thoda sa ghee"* or *"jab tak paani sookh na jaaye"*) into a foolproof, timestamp-synced recipe any first-timer can follow.

---

## 1. Hackathon Context & Benchmarking Previous Winning Projects

**Andaaz Se** is one of the suggested project ideas for **WeMakeDevs × AWS Builder Center — Bharat Builds Tour (Winter Hacks, Dec 17–20, 2026)**, with a suggested stack of **Amazon Transcribe**, **Strands Agents**, and **Amazon S3**. We add **Amazon Bedrock (Nova Pro)** for multimodal video reasoning.

To design a winning architecture, we analyzed the top-winning projects from earlier stops of the same **WeMakeDevs × AWS Bharat Builds Tour** (**First Commit** and **Environmental Hacks**), as listed on wemakedevs.org:

| Winning Project | Award / Track | Frontend Stack | Backend & AWS Stack | What Made It Win (Applied to *Andaaz Se*) |
| :--- | :--- | :--- | :--- | :--- |
| **WristHeat** (`varad-oss/wristheat`) | Heat & Water Winner (Environmental Hacks) | **React + Vite** dashboard (`dashboard/`) + Wear OS Kotlin companion | **Python 3.12 (`uv`)**, AWS Lambda, API Gateway, DynamoDB, Step Functions, SNS, **Amazon Polly (English & Hindi)**, AWS CDK | Clean React+Vite UI, instant **Demo Mode / Simulator** for judges, English/Hindi accessibility, and rock-solid `pytest` suite. |
| **Suraksha** (Team StarBugs) | 1st Place — *Ship It* (First Commit) | Web companion UI on AWS Amplify | Agentic workflows designed for aging parents & caregivers | Solved a deeply relatable Indian family problem instead of a generic SaaS wrapper. |
| **Beacon Night Shift** (`prashantthakur77`) | 2nd Place — *Build It* (First Commit) | Minimal incident UI | **Voice-controlled Agent** on AWS Lambda + **Amazon Bedrock** | Voice-first interaction + safe human-in-the-loop checkpoints. |
| **The Vayu Project** (Harsh Kumar) | Air Track Winner (Environmental Hacks) | Lightweight web app on CloudFront | Serverless AWS backend | Translated complex raw signals into **one crystal-clear, actionable decision** for households. |
| **CampusEvac** (Team 3 BUILDS) | 3rd Place & **Best UI** (First Commit) | Interactive browser UI | Multiplayer state sync | Visual clarity and interactive walkthrough made the demo video effortless to follow. |

### Winning Patterns Adopted in *Andaaz Se*
1. **React + Vite + Tailwind CSS v4** frontend (`frontend/`) + **Python 3.12 (`uv`) + FastAPI** backend (`backend/`) — the same Python + React/Vite combo used by **WristHeat** (Heat & Water winner).
2. **Instant Demo Mode + Replay** (`USE_MOCK_AWS=true` by default) so judges or teammates can run the app in 10 seconds, plus a 1-switch **Live AWS Mode** (`USE_MOCK_AWS=false`).
3. **Live Strands Agent Trace Panel** (makes the agent's reasoning visible to judges) showing S3 -> Amazon Transcribe -> Strands Agent + Bedrock Nova Pro timings.
4. **Hands-Free Cook Mode + Voice Read-Aloud** (inspired by **WristHeat**'s Hindi/English Polly & **Beacon Night Shift**).
5. **Record Dadi live in the browser** (camera + mic via MediaRecorder, max 3 minutes), or upload a phone video.
6. **AI step clips with Amazon Nova Reel**, so a first-timer can *see* each doneness cue.

---

## 2. Similar Open-Source GitHub Repositories & How We Combined Their Ideas

We researched existing open-source AWS & video-to-recipe repositories to borrow proven patterns while solving the exact gap in traditional recipe extractors:

| Repository | What It Does | Limitation for "Andaaz Se" | Idea Borrowed into Our Code |
| :--- | :--- | :--- | :--- |
| **`aws-samples/sample-multimodal-agent-tutorial`** | Uses **Strands Agents SDK**, `BedrockModel`, and custom `@tool` functions (`bedrock_video_tool.py`) to inspect videos stored in S3. | General media tutorial; not tailored for Hinglish speech or cooking measurements. | Our `backend/app/agent.py` & `backend/app/tools/vision_tool.py` use Strands `@tool` decorators + `BedrockModel`. |
| **`aws-samples/sample-media-analysis-agent`** | Combines **Amazon S3**, **Amazon Transcribe**, **Amazon Bedrock**, and Strands Agents to answer timestamp queries (*"where does X happen?"*). | Heavy ECS Fargate deployment; complex for beginners. | Our `transcribe_tool.py` + `AskKitchen` assistant anchors Q&A directly to video timestamps. |
| **`aws-samples/sample-bedrock-video-understanding`** | Sends S3 video URIs (`s3Location`) directly to **Amazon Nova Pro** via Bedrock Converse API without local `ffmpeg`. | Pure backend notebook; no user-facing frontend. | Our `aws_clients.py` passes `s3Location` directly to `us.amazon.nova-pro-v1:0` (zero `ffmpeg` dependency!). |
| **`eigenwise/atomic-agents` (`youtube-to-recipe`)** & **`sruthy-j-mallya/yt_link_to_recipe`** | Extracts transcripts with `yt-dlp` and parses JSON ingredients + steps via LLMs. | **Audio-only!** Fails completely when Dadi says *"thoda sa"* while pouring silently from a katori. | Structured Pydantic JSON schema (`AlignedStep`, `IngredientItem`) enforced on every output. |
| **`ArchitRastogi20/GestuCook`** | Hands-free recipe navigation using voice/webcam while hands are messy in the kitchen. | Assumes an already-written recipe. | Built-in **Hands-Free Cook Mode** with Read Aloud (`Web Speech API`) + Q&A assistant. |

---

## 3. System Architecture (10 AWS Services + Strands Agents)

```mermaid
flowchart LR
    UI["React + Vite Frontend<br/>(AWS Amplify Hosting)"] -->|"1. Presigned PUT Video"| S3["Amazon S3<br/>(videos/, frames/, audio/)"]
    UI -->|"2. POST /api/analyze"| API["FastAPI Backend<br/>(AWS SAM / Lambda)"]
    API -->|"3. Hinglish Timestamps<br/>(hi-IN + en-IN)"| TR["Amazon Transcribe"]
    API -->|"4. Utensil & Food Labels"| REK["Amazon Rekognition"]
    API -->|"5. Orchestrate Tools"| SA["Strands Agents SDK<br/>(BedrockModel)"]
    SA -->|"6. Inspect S3 Video + Frames"| BR["Amazon Bedrock<br/>(Nova Pro)"]
    API -->|"7. Save Recipe Vault"| DDB["Amazon DynamoDB"]
    API -->|"8. Hindi/Tamil/Bengali"| XLATE["Amazon Translate"]
    API -->|"9. Voice Cook Mode"| POLLY["Amazon Polly"]
    API -->|"10. Share Grocery List"| SNS["Amazon SNS"]
    API -->|"11. AI Step Clips"| REEL["Amazon Nova Reel<br/>(Bedrock text-to-video)"]
    REEL -->|"MP4 output"| S3
```

### Every AWS Service & Why It Exists
1. **Amazon S3**: Stores uploaded videos (via browser Presigned PUT URLs), extracted keyframes, Transcribe JSON, and Polly MP3 voice clips.
2. **Amazon Transcribe**: Hinglish (`hi-IN` + `en-IN`) speech-to-text with word-level timestamps + regex *andaaz* cue flagging.
3. **Amazon Rekognition**: Detects visual kitchen objects (`Spoon`, `Bowl`, `Carrot`, `Cooking Pan`) in keyframes to ground quantities.
4. **Strands Agents SDK + Amazon Bedrock (`us.amazon.nova-pro-v1:0`)**: Inspects the S3 video (`s3Location`) + keyframes + timestamps and translates vague phrases into exact spoons/cups & visual doneness cues.
5. **Amazon DynamoDB**: Persists every translated recipe in the **Family Recipe Vault** (`andaaz-se-recipes`).
6. **Amazon Polly**: Generates spoken Indian-English/Hindi (`Aditi`) narration for Hands-Free Cook Mode.
7. **Amazon Translate**: Translates the recipe & visual checkpoints into Hindi, Tamil, Bengali, Marathi, Telugu, or Gujarati.
8. **Amazon SNS**: Shares the formatted recipe + exact grocery list with family members.
9. **Amazon Nova Reel (Bedrock)**: Generates a 6-second AI illustration of any recipe step (e.g. what "paani sookh gaya" looks like) and writes the MP4 to S3. Clips are clearly labelled *AI illustration, not Dadi's footage*. About $0.08 per second of video, generated only when the user clicks.
10. **AWS SAM (`infra/template.yaml`) + AWS Amplify (`amplify.yml`)**: Serverless Infrastructure-as-Code templates for cloud deployment.

---

## 4. Project Folder Structure

```text
andaaz-se/
├── README.md                     # This complete architecture & hackathon guide
├── AWS_BEGINNER_GUIDE.md         # Step-by-step zero-knowledge AWS connection guide
├── .env.example                  # Environment template (Mock mode vs Live AWS mode)
├── infra/
│   └── setup_s3_cors.py          # 1-command script to create S3 bucket & set browser CORS
├── backend/
│   ├── pyproject.toml            # Python 3.12 + uv dependencies
│   ├── check_aws.py              # Verifies AWS keys, S3, Transcribe & Bedrock in 1 command
│   ├── app/
│   │   ├── main.py               # FastAPI routes (/api/health, /api/demo, /api/upload-url, /api/analyze, /api/ask)
│   │   ├── agent.py              # Strands Agents + Bedrock Converse orchestrator
│   │   ├── aws_clients.py        # Boto3 wrappers for S3, Transcribe, Bedrock
│   │   ├── config.py             # Settings loader (.env)
│   │   ├── demo_data.py          # Rich Dadi's Gajar Ka Halwa demo data
│   │   ├── schemas.py            # Pydantic contracts
│   │   └── tools/
│   │       ├── transcribe_tool.py # @tool: Hinglish Amazon Transcribe + andaaz detector
│   │       ├── vision_tool.py     # @tool: Bedrock Nova Pro video/frame analyzer
│   │       └── aligner_tool.py    # Timestamp & JSON extraction helpers
│   └── tests/
│       └── test_pipeline.py      # Pytest unit & FastAPI tests
└── frontend/
    ├── package.json              # React 19 + Vite + TypeScript + Tailwind v4
    └── src/                      # Components (Upload, Synced Player, Decoder, Trace, Kitchen Mode)
```

---

## 5. Quick Start (Runs Immediately Without AWS!)

### Step 1: Start the Backend
```bash
cd backend
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```

### Step 2: Start the Frontend (in a second terminal)
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**! You can immediately test **Dadi's Gajar Ka Halwa Demo**, upload any local video, test Hinglish commentary detection, use Hands-Free Cook Mode, and ask the Recipe Assistant questions.

### Step 3: Connect Your Real AWS Account
Follow **[AWS_BEGINNER_GUIDE.md](./AWS_BEGINNER_GUIDE.md)** step-by-step—you only need to create your IAM keys, paste them into `.env`, and run two helper scripts we built for you (`setup_s3_cors.py` and `check_aws.py`).

---

## 6. Hackathon Submission & Demo Video Checklist (WeMakeDevs Rules)
Remember: **Judges score ONLY what is visible in your demo video and README!**
- [ ] Disclose AI tools used during development in your submission form.
- [ ] Verify student status on AWS Builder Center via SheerID.
- [ ] Record a crisp **2–3 minute demo video**:
  1. **0:00–0:30**: Show the problem ("Dadi says *thoda sa ghee* & *paani sookhne tak*—microphone misses the gesture").
  2. **0:30–1:15**: Upload/select Dadi's video -> show **AWS Live Connected** badge -> show **Strands Agents & AWS Pipeline Trace** (S3 + Transcribe + Bedrock Nova Pro).
  3. **1:15–2:15**: Scrub synced timestamps, highlight *"thoda sa ghee"* -> *"3 tbsp (45 ml)"*, show the **Visual Doneness Checkpoint** before milk goes in.
  4. **2:15–2:45**: Ask the Kitchen Assistant *"My carrots still look watery—should I add milk?"* and toggle **Hands-Free Cook Mode**.
- [ ] Push code to a **public GitHub repo** (never commit `.env`—`.env` holds your secret AWS keys!).
