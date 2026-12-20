# Step-by-Step AWS Beginner Guide for *Andaaz Se* (9 AWS Services)

Don't worry if you have **never touched AWS before**. The entire application and AWS automation are already built for you—you just create one IAM user, paste 2 keys into `.env`, and run **1 setup script** that provisions your S3 Bucket, DynamoDB Table, and SNS Topic automatically!

Total time: **~10 minutes**.

---

## What AWS Services You Are Connecting (In Plain English)

| Service | What It Does in *Andaaz Se* | Free Tier / Cost |
| :--- | :--- | :--- |
| **IAM** | Gives your Python backend secure Access Keys. | Free |
| **Amazon S3** | Cloud storage for cooking videos, keyframes, transcripts, and Polly MP3s. | Free Tier (5 GB) |
| **Amazon Transcribe** | Hinglish (`hi-IN` + `en-IN`) speech-to-text with word timestamps. | Free Tier (60 mins/mo) |
| **Amazon Rekognition** | Detects utensils & ingredients (`Spoon`, `Bowl`, `Carrot`, `Pan`) in frames. | Free Tier (5,000 images/mo) |
| **Amazon Bedrock (Nova Pro)** + **Strands Agents** | Watches the S3 video + keyframes and translates *"thoda sa"* into exact quantities. | Pay-per-use (~₹1–₹3/video) |
| **Amazon DynamoDB** | Saves translated recipes in your **Family Recipe Vault**. | Free Tier (25 GB / 25 WCU) |
| **Amazon Polly** | Reads cooking steps aloud in Indian English/Hindi (`Aditi`) for Hands-Free Mode. | Free Tier (5M chars/mo) |
| **Amazon Translate** | Translates Dadi's recipe into Hindi, Tamil, Bengali, Marathi, Telugu, or Gujarati. | Free Tier (2M chars/mo) |
| **Amazon Nova Reel** (Bedrock) | Makes 6-second AI clips showing what each step should look like. Covered by `AmazonBedrockFullAccess`. | ~$0.48 per clip (paid from credits) |
| **Amazon SNS** | Emails/SMSs the formatted recipe & grocery list to family members. | Free Tier (1,000 emails/mo) |

---

## Step 1: Sign In to AWS & Pick `us-east-1`

1. Go to **[aws.amazon.com](https://aws.amazon.com/)** and sign in.
2. In the **top-right corner**, click the Region dropdown and pick **United States (N. Virginia) `us-east-1`**.

---

## Step 2: Create an IAM User & Get Your 2 Keys

1. In the top AWS search bar, type **`IAM`** -> click **IAM**.
2. Left sidebar -> **Users** -> orange **Create user**.
3. **User name:** `andaaz-se-dev` -> **Next**.
4. Choose **Attach policies directly**.
5. Search and check these **8 policies**:
   - `AmazonS3FullAccess`
   - `AmazonTranscribeFullAccess`
   - `AmazonBedrockFullAccess`
   - `AmazonRekognitionFullAccess`
   - `AmazonDynamoDBFullAccess`
   - `AmazonPollyFullAccess`
   - `TranslateFullAccess`
   - `AmazonSNSFullAccess`
6. Click **Next** -> **Create user**.
7. Click **`andaaz-se-dev`** -> **Security credentials** tab -> **Create access key** -> choose **Local code** -> **Create access key**.
8. Copy **`Access key`** (`AKIA...`) and **`Secret access key`**.

---

## Step 3: Verify Amazon Bedrock Model Access

1. Search **`Bedrock`** in the top AWS search bar (confirm region is `us-east-1`).
2. Left sidebar -> **Model catalog** -> search **`Amazon Nova Pro`**.
3. If an **Enable / Request access** button appears, click it (newer AWS accounts auto-enable serverless models like Nova Pro on first call!).

---

## Step 4: Paste Your Keys in `.env`

Open `.env` (or copy `.env.example` to `.env`) and fill in your keys + a **globally unique** `S3_BUCKET_NAME`:

```env
USE_MOCK_AWS=false
AWS_ACCESS_KEY_ID=AKIA_YOUR_KEY_HERE
AWS_SECRET_ACCESS_KEY=YOUR_SECRET_KEY_HERE
AWS_REGION=us-east-1
S3_BUCKET_NAME=andaaz-se-kitchen-media-YOURNAME-2026
BEDROCK_MODEL_ID=us.amazon.nova-pro-v1:0
TRANSCRIBE_LANGUAGES=hi-IN,en-IN
DYNAMODB_TABLE_NAME=andaaz-se-recipes
POLLY_VOICE_ID=Aditi
SNS_TOPIC_ARN=
```

---

## Step 5: Auto-Create S3 + CORS, DynamoDB & SNS (1 Command!)

Run this single command—it creates your S3 bucket, configures browser CORS, creates the DynamoDB table, and creates the SNS topic:

```bash
uv run --directory backend python ../infra/setup_aws_resources.py
```

*(Optional: If you want real email notifications from the **Share (SNS)** button, open **SNS -> Topics -> `andaaz-se-family-recipes` -> Create subscription -> Email**, enter your email, and click the confirmation link in your inbox!)*

---

## Step 6: Verify All 9 AWS Services (`check_aws.py`)

```bash
uv run --directory backend python check_aws.py
```

All checks should print `[OK]`!

---

## Step 7: Start & Enjoy Live AWS!

**Terminal 1 — Backend:**
```bash
uv run --directory backend uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
npm --prefix frontend run dev
```

Open `http://localhost:5173` — the top-right pill will say **`AWS Live Connected (9 Services)`**!
