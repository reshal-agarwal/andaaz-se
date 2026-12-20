# Andaaz Se: Dadi's cooking, measured

> Dadi says *"thoda sa ghee"* and pours from a katori without a word.
> Andaaz Se watches the video, hears the Hinglish, and tells a first-timer: **3 tbsp (45 ml) — seen in the video at 00:07.**

**Live app:** _TODO: Amplify URL_ · **Demo video:** _TODO: YouTube link_ · Built for WeMakeDevs × AWS Builder Center, Bharat Builds Tour (Winter Hacks, Dec 2026)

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
