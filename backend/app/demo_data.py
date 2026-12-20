"""Realistic demo payload for Dadi making Gajar ka Halwa (used when USE_MOCK_AWS=true or Demo is clicked)."""

from .schemas import AgentTraceEvent, AlignedStep, IngredientItem, RecipeResult

DEMO_TRANSCRIPT_SEGMENTS = [
    {
        "start_sec": 0.0,
        "end_sec": 14.5,
        "text": "Chalo beta, aaj sardi ka pehla gajar ka halwa banate hain. Kadhai garam karo aur ismein thoda sa ghee daal do.",
    },
    {
        "start_sec": 15.0,
        "end_sec": 34.0,
        "text": "Ab yeh laal gajar daal ke tez aanch par bhoono. Dhyan rakhna, doodh abhi bilkul mat daalna — pehle gajar ka saara paani sookhna chahiye aur rang chamakdar laal-kesariya ho jana chahiye.",
    },
    {
        "start_sec": 34.5,
        "end_sec": 56.0,
        "text": "Dekho, ab gajar thodi baith gayi hai aur kinare se bhaap kam ho gayi. Ab andaaz se full-cream doodh daal do, bas itna ki gajar acche se doob jaye.",
    },
    {
        "start_sec": 56.5,
        "end_sec": 78.0,
        "text": "Doodh sookh ke jab mawa jaisa dikhne lage, tab ismein cheeni daalna — zyada mat daalna, gajar meethi hoti hai. Aur upar se ek chutki elaichi aur thoda sa ghee aur daal ke chamak laao.",
    },
    {
        "start_sec": 78.5,
        "end_sec": 95.0,
        "text": "Bas, jab kadhai ke kinare ghee chhodne lage aur kaju-badam bhun ke upar se daal do, toh samjho halwa taiyaar hai.",
    },
]


def get_demo_recipe() -> RecipeResult:
    """Return the pre-aligned Dadi Gajar ka Halwa recipe for instant offline testing."""
    raw_transcript = " ".join(seg["text"] for seg in DEMO_TRANSCRIPT_SEGMENTS)

    ingredients = [
        IngredientItem(
            name="Red Winter Carrots (Desi Laal Gajar)",
            dadi_phrase='"yeh laal gajar"',
            exact_quantity="1 kg (about 8–9 medium carrots, coarsely grated)",
            metric_grams_or_ml="1000 g",
            prep_note="Use thick box-grater holes, not fine purée, so texture stays grainy.",
        ),
        IngredientItem(
            name="Pure Desi Ghee (Split in 2 additions)",
            dadi_phrase='"thoda sa ghee" (start) + "thoda sa ghee" (finish)',
            exact_quantity="3 tbsp initial + 1 tbsp finishing",
            metric_grams_or_ml="60 ml total",
            prep_note="Dadi poured ~2 ladle-spoons from a steel katori at 00:08 and 1 spoon at 01:12.",
        ),
        IngredientItem(
            name="Full-Cream Milk",
            dadi_phrase='"andaaz se doodh, bas itna ki gajar doob jaye"',
            exact_quantity="3 cups (filled just flush with the carrot level)",
            metric_grams_or_ml="750 ml",
            prep_note="Do NOT pour before carrot moisture evaporates, or halwa turns mushy.",
        ),
        IngredientItem(
            name="Sugar",
            dadi_phrase='"zyada mat daalna, gajar meethi hoti hai"',
            exact_quantity="1/2 cup + 2 tbsp (adjust +2 tbsp if carrots aren't sweet)",
            metric_grams_or_ml="125 g",
            prep_note="Added ONLY after milk reduces by 85% (around step 4), since sugar releases water.",
        ),
        IngredientItem(
            name="Green Cardamom Powder (Elaichi)",
            dadi_phrase='"ek chutki elaichi"',
            exact_quantity="1/2 teaspoon freshly crushed seeds (from 4–5 green pods)",
            metric_grams_or_ml="2 g",
            prep_note="Dadi pinched between thumb + two fingers twice.",
        ),
        IngredientItem(
            name="Cashews & Almonds (Chopped)",
            dadi_phrase='"kaju-badam bhun ke"',
            exact_quantity="1/4 cup mixed (approx. 12 cashews + 12 almonds)",
            metric_grams_or_ml="40 g",
            prep_note="Lightly toasted in 1 tsp ghee until pale gold.",
        ),
    ]

    steps = [
        AlignedStep(
            step_number=1,
            title="Heat Kadhai & Measure Dadi's 'Thoda Sa' Ghee",
            start_sec=0.0,
            end_sec=14.5,
            timestamp_label="00:00 – 00:14",
            what_dadi_said="Kadhai garam karo aur ismein thoda sa ghee daal do.",
            vague_cue_detected="thoda sa ghee",
            what_dadi_did_visually="Scooped 1.5 small steel katori spoons of melted ghee (~3 tbsp / 45 ml) into a heavy-bottomed kadhai over medium flame.",
            exact_translation="Heat a heavy-bottomed kadhai on Medium heat and add 3 tablespoons (45 ml) of melted ghee.",
            visual_doneness_cue="Ghee melts completely and shows faint ripples (no smoke).",
            beginner_warning="If ghee smokes, flame is too high—lower to Medium immediately.",
            heat_level="Medium",
            estimated_duration_min=2,
        ),
        AlignedStep(
            step_number=2,
            title="Sauté Carrots Until Raw Moisture Evaporates (CRITICAL CHECKPOINT)",
            start_sec=15.0,
            end_sec=34.0,
            timestamp_label="00:15 – 00:34",
            what_dadi_said="Tez aanch par bhoono... doodh abhi bilkul mat daalna — pehle gajar ka saara paani sookhna chahiye aur rang chamakdar laal-kesariya ho jana chahiye.",
            vague_cue_detected="paani sookhna chahiye + rang laal-kesariya",
            what_dadi_did_visually="Stirred grated carrots continuously; volume visibly shrank by ~30%, steam subsided, and matte pale-red shreds turned glossy deep vermilion-orange.",
            exact_translation="Add 1 kg grated red carrots and stir continuously on Medium-High heat for 8–10 minutes until steam stops rising and no liquid pools when you push carrots aside.",
            visual_doneness_cue="Carrots shrink by ~1/3, look glossy with ghee, and shift from matte pink-red to vibrant vermilion-orange.",
            beginner_warning="NEVER rush milk here! Adding milk to watery carrots causes curdling and boiled-vegetable taste.",
            heat_level="Medium-High",
            estimated_duration_min=9,
        ),
        AlignedStep(
            step_number=3,
            title="Pour 'Andaaz Se' Milk Just to Cover Carrots & Simmer",
            start_sec=34.5,
            end_sec=56.0,
            timestamp_label="00:35 – 00:56",
            what_dadi_said="Ab andaaz se full-cream doodh daal do, bas itna ki gajar acche se doob jaye.",
            vague_cue_detected="andaaz se doodh + gajar doob jaye",
            what_dadi_did_visually="Poured milk slowly from a steel jug until milk surface sat level with the flattened carrot bed—NOT submerged deep like soup.",
            exact_translation="Pour in 750 ml (3 cups) full-cream milk—just enough to sit level with the top of the carrots. Bring to a boil, then simmer on Medium, stirring every 3–4 minutes.",
            visual_doneness_cue="Milk bubbles steadily around edges and slowly reduces into thick white granules (instant khoya/mawa) over 18–22 minutes.",
            beginner_warning="Scrape milk solids off the kadhai walls back into the mixture so they don't burn.",
            heat_level="Medium",
            estimated_duration_min=20,
        ),
        AlignedStep(
            step_number=4,
            title="Add Sugar, 'Ek Chutki' Cardamom & Finishing Ghee Shine",
            start_sec=56.5,
            end_sec=78.0,
            timestamp_label="00:57 – 01:18",
            what_dadi_said="Doodh sookh ke jab mawa jaisa dikhne lage, tab cheeni daalna... ek chutki elaichi aur thoda sa ghee aur daal ke chamak laao.",
            vague_cue_detected="ek chutki elaichi + thoda sa ghee",
            what_dadi_did_visually="Waited until almost no liquid milk remained (only creamy mawa flecks), stirred in sugar (which briefly turned halwa glossy & wet again), pinched cardamom twice (~1/2 tsp), and drizzled 1 tbsp ghee.",
            exact_translation="Once 85–90% of milk has evaporated into creamy flecks, add 125 g (1/2 cup + 2 tbsp) sugar, 1/2 tsp cardamom powder, and 1 tbsp (15 ml) ghee. Stir continuously for 6–8 minutes.",
            visual_doneness_cue="Sugar melts into syrup and then re-thickens; halwa becomes rich, dark brick-red and glossy.",
            beginner_warning="Expect the halwa to look watery again right after adding sugar—keep stirring; it will tighten up in 5 minutes.",
            heat_level="Medium-Low",
            estimated_duration_min=7,
        ),
        AlignedStep(
            step_number=5,
            title="Ghee-Separation Test & Nut Garnish",
            start_sec=78.5,
            end_sec=95.0,
            timestamp_label="01:19 – 01:35",
            what_dadi_said="Jab kadhai ke kinare ghee chhodne lage aur kaju-badam bhun ke upar se daal do, toh samjho halwa taiyaar hai.",
            vague_cue_detected="kinare ghee chhodne lage",
            what_dadi_did_visually="Pressed the spatula against the halwa mass; tiny golden droplets of ghee glistened along the edges of the kadhai and halwa held its shape cleanly without weeping water.",
            exact_translation="Cook until the halwa pulls away from the pan sides and glistening drops of ghee appear at the edges. Fold in 40 g ghee-toasted cashews & almonds and turn off heat.",
            visual_doneness_cue="Zero watery liquid at pan edges; faint golden ghee sheen + cohesive glossy mound.",
            beginner_warning="Turn off heat as soon as edges glisten—overcooking makes sugar chewy.",
            heat_level="Low",
            estimated_duration_min=3,
        ),
    ]

    trace = [
        AgentTraceEvent(
            step="1. Media Ingestion",
            service="Amazon S3",
            status="mocked",
            duration_ms=140,
            summary="Staged dadi_gajar_halwa.mp4 (01:35, 1080p) and 5 timestamped keyframes in S3 bucket.",
        ),
        AgentTraceEvent(
            step="2. Hinglish Speech + Timestamps",
            service="Amazon Transcribe (hi-IN + en-IN)",
            status="mocked",
            duration_ms=620,
            summary="Extracted 114 Hinglish words with word-level timestamps; flagged 5 ambiguous 'andaaz' cues ('thoda sa', 'andaaz se', 'ek chutki').",
        ),
        AgentTraceEvent(
            step="3. Multimodal Visual Inspection",
            service="Strands Agent + Amazon Bedrock (Nova Pro)",
            status="mocked",
            duration_ms=890,
            summary="Inspected S3 video segments around flagged timestamps [00:08, 00:24, 00:42, 01:08, 01:25] to observe spoon/katori pours and carrot color transitions.",
        ),
        AgentTraceEvent(
            step="4. Audio-Visual Cue Alignment",
            service="Strands Agents Orchestrator",
            status="mocked",
            duration_ms=310,
            summary="Aligned spoken commentary with visual hand actions and converted all 5 subjective cues into exact measurements + visual doneness checkpoints.",
        ),
    ]

    return RecipeResult(
        recipe_id="demo-dadi-gajar-halwa",
        dish_name="Dadi's Winter Gajar Ka Halwa",
        subtitle="Audio-visual translation of Dadi's Hinglish commentary & unspoken kitchen gestures",
        cook_name="Dadi",
        servings=4,
        total_time_minutes=41,
        mode="mock",
        video_s3_uri="s3://andaaz-se-kitchen-media/demo/dadi_gajar_halwa.mp4",
        raw_transcript=raw_transcript,
        vague_cues_resolved=5,
        detected_visual_objects=[
            "Carrot",
            "Cooking Pan / Kadhai",
            "Spoon / Steel Katori",
            "Ghee / Cooking Oil",
            "Milk",
            "Nuts & Cardamom",
        ],
        aws_services_used=[
            "Amazon S3",
            "Amazon Transcribe",
            "Amazon Rekognition",
            "Strands Agents",
            "Amazon Bedrock (Nova Pro)",
            "Amazon DynamoDB",
            "Amazon Polly",
            "Amazon Translate",
            "Amazon SNS",
        ],
        ingredients=ingredients,
        steps=steps,
        agent_trace=trace,
    )
