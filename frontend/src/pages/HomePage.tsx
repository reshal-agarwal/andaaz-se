import React from "react";
import { ArrowRight, BookMarked, ChefHat, Ear, Eye, FileText, Heart, Play, Ruler, Upload, Video } from "lucide-react";
import { useApp } from "../AppState";
import { navigate } from "../router";
import { DadiPhoto } from "../components/DadiPhoto";
import { Almond, Cardamom, Carrot, DoodleArrow, GheeJar, Kadhai, Katori, MilkPot, Sparkle } from "../components/Illustrations";
import { CountUp, Marquee, Reveal, RotatingText, Tilt } from "../components/Motion";

const PHRASES: { said: string; means: string }[] = [
  { said: "thoda sa ghee", means: "3 tablespoons" },
  { said: "ek chutki elaichi", means: "¼ teaspoon" },
  { said: "andaaz se doodh", means: "750 ml, just covering" },
  { said: "jab tak paani sookh na jaaye", means: "8–10 min, no liquid left" },
  { said: "swad anusar cheeni", means: "120 g sugar" },
  { said: "ghee chhodne tak", means: "ghee shines at the edges" },
];

const WAYS = [
  { icon: Video, title: "Record video", text: "Film Dadi cooking right here with your camera.", path: "/record" as const, tint: "bg-[#FFE3D3] text-[#B83B1D]" },
  { icon: Upload, title: "Upload video", text: "Already filmed it on your phone? Drop it in.", path: "/upload" as const, tint: "bg-[#E3F4E6] text-[#2E6F40]" },
  { icon: FileText, title: "Type her words", text: "No video? Write what she says while cooking.", path: "/commentary" as const, tint: "bg-[#EFE6FA] text-[#5B3A82]" },
];

const HOW = [
  { icon: Ear, title: "We listen", text: "Every word of her Hinglish, with the exact second she said it.", Pic: GheeJar },
  { icon: Eye, title: "We watch", text: "What her hands really do: the katori, the pour, the colour of the pan.", Pic: Katori },
  { icon: Ruler, title: "We measure", text: "“Thoda sa” becomes spoons and grams. “Jab tak” becomes a sign you can see.", Pic: Carrot },
];

const FLOATERS = [
  { C: Carrot, cls: "left-[2%] top-[8%] w-14", r: "-20deg", d: "0s" },
  { C: Cardamom, cls: "right-[4%] top-[4%] w-10", r: "15deg", d: "-2s" },
  { C: Almond, cls: "left-[10%] bottom-[10%] w-9", r: "30deg", d: "-4s" },
  { C: MilkPot, cls: "right-[0%] bottom-[22%] w-14", r: "-8deg", d: "-1s" },
  { C: GheeJar, cls: "left-[40%] -top-[2%] w-11", r: "10deg", d: "-3s" },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export const HomePage: React.FC = () => {
  const { loadDemo, savedRecipes } = useApp();

  return (
    <div className="space-y-14 pb-10">
      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-[#A93A17] via-[#C4502A] to-[#E07B3C] px-6 py-12 text-white shadow-2xl sm:px-12 sm:py-16">
        <div className="absolute -left-20 -top-24 h-80 w-80 animate-blob bg-[#F5B83D] opacity-40 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 right-10 h-96 w-96 animate-blob bg-[#FFD9A0] opacity-40 blur-3xl" style={{ animationDelay: "-6s" }} aria-hidden />
        <div className="absolute right-1/3 top-10 h-56 w-56 animate-blob bg-[#8A2A10] opacity-40 blur-3xl" style={{ animationDelay: "-10s" }} aria-hidden />
        <Sparkle className="absolute left-[46%] top-10 w-4 animate-pulse text-[#F5B83D]" />
        <Sparkle className="absolute bottom-16 left-[8%] w-3 animate-pulse text-white/70" style={{ animationDelay: "0.7s" }} />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="inline-flex animate-[page-in_0.6s_ease_both] items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white ring-1 ring-white/25">
              <Heart className="h-3.5 w-3.5 fill-current" /> {greeting()}, beta. Aaj kya banayein?
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-[1.08] sm:text-6xl" style={{ animation: "page-in 0.7s 0.1s both" }}>
              Dadi says
              <br />
              <span className="font-[family-name:var(--font-hand)] text-[#FFF1B8] drop-shadow-sm">
                &ldquo;<RotatingText items={PHRASES.map((p) => p.said)} />&rdquo;
              </span>
            </h1>
            <div className="mt-3 flex items-center gap-3" style={{ animation: "page-in 0.7s 0.25s both" }}>
              <DoodleArrow className="w-20 text-[#FFF1B8]" />
              <p className="text-2xl font-semibold text-white/95 sm:text-3xl">
                We tell you <span className="wavy-underline">exactly</span> how much.
              </p>
            </div>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/90" style={{ animation: "page-in 0.7s 0.4s both" }}>
              Film your grandmother cooking the way she always does. Andaaz Se listens to her words, watches her hands, and
              writes a recipe anyone in the family can follow.
            </p>
            <div className="mt-8 flex flex-wrap gap-3" style={{ animation: "page-in 0.7s 0.55s both" }}>
              <button
                type="button"
                onClick={() => navigate("/record")}
                className="shine inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-[#FFF6E6] px-6 py-3.5 text-sm font-bold text-[#A93A17] shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-white active:translate-y-0 active:scale-[0.98]"
              >
                <Video className="h-4 w-4" /> Record Dadi cooking
              </button>
              <button
                type="button"
                onClick={() => void loadDemo()}
                className="group inline-flex cursor-pointer items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold text-white ring-1 ring-white/50 transition hover:bg-white/15"
              >
                <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#A93A17]">
                  <span className="absolute inset-0 animate-pulse-ring rounded-full bg-white/60" />
                  <Play className="relative h-3 w-3 fill-current" />
                </span>
                See a sample recipe
              </button>
            </div>
            <div className="sticky-note mt-8 inline-block -rotate-3 rounded-sm px-5 py-3 text-[#4A3410] transition hover:rotate-0" style={{ animation: "page-in 0.7s 0.7s both" }}>
              <p className="font-[family-name:var(--font-hand)] text-lg leading-snug">
                &ldquo;Beta, ghee kam mat karna.
                <br />
                Aur jaldi mat karna!&rdquo;
              </p>
              <p className="mt-1 text-right font-[family-name:var(--font-hand)] text-sm">with love, Dadi</p>
            </div>
          </div>

          <div className="relative mx-auto h-[360px] w-full max-w-[440px] sm:h-[420px]">
            {FLOATERS.map(({ C, cls, r, d }, i) => (
              <C key={i} className={`absolute ${cls} animate-float drop-shadow-lg`} style={{ ["--r" as string]: r, animationDelay: d }} />
            ))}
            <Tilt className="absolute left-0 top-6 w-[52%]" max={10}>
              <DadiPhoto rotate={-6} />
            </Tilt>
            <div className="absolute bottom-0 right-0 w-[72%]">
              <Kadhai stirring className="w-full drop-shadow-[0_24px_30px_rgba(80,20,0,0.45)]" title="A kadhai of gajar ka halwa on the stove" />
            </div>
            <div className="absolute right-2 top-10 rotate-3 animate-float-slow rounded-2xl bg-white px-4 py-3 text-[#231915] shadow-xl">
              <p className="font-[family-name:var(--font-hand)] text-sm text-[#B83B1D]">&ldquo;thoda sa ghee&rdquo;</p>
              <p className="text-base font-extrabold">= 3 tbsp (45 ml)</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= PHRASE TICKER ================= */}
      <Reveal>
        <Marquee className="-mx-4 py-1 sm:-mx-8">
          {PHRASES.map((p) => (
            <span key={p.said} className="flex shrink-0 items-center gap-3 rounded-full border border-dashed border-[#E3BF98] bg-[#FFFDF8] px-5 py-2.5 shadow-sm">
              <span className="font-[family-name:var(--font-hand)] text-base text-[#B83B1D]">&ldquo;{p.said}&rdquo;</span>
              <ArrowRight className="h-4 w-4 text-[#A08A7E]" />
              <span className="text-sm font-bold text-[#2E6F40]">{p.means}</span>
            </span>
          ))}
        </Marquee>
      </Reveal>

      {/* ================= START ================= */}
      <section>
        <Reveal>
          <h2 className="flex flex-wrap items-baseline gap-x-4 text-3xl font-bold text-[#231915]">
            Start with Dadi&apos;s cooking
            <span className="-rotate-2 font-[family-name:var(--font-hand)] text-lg font-normal text-[#B83B1D]">no pressure, she won&apos;t mind the camera</span>
          </h2>
          <p className="mt-1 text-[#6B564B]">Pick whichever is easiest. You can always add a video later.</p>
        </Reveal>
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          {WAYS.map(({ icon: Icon, title, text, path, tint }, i) => (
            <Reveal key={path} delay={i * 120}>
              <Tilt>
                <a
                  href={`#${path}`}
                  className="group block h-full stitched rounded-[1.75rem] border border-[#F0D9BE] bg-[#FFFDF8] p-6 shadow-sm transition hover:border-[#B83B1D] hover:shadow-xl"
                >
                  <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${tint} transition group-hover:animate-wiggle`}>
                    <Icon className="h-6 w-6" />
                  </span>
                  <p className="mt-5 flex items-center gap-1.5 text-lg font-bold text-[#231915]">
                    {title}
                    <ArrowRight className="h-4 w-4 -translate-x-2 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#6B564B]">{text}</p>
                </a>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= BEFORE / AFTER ================= */}
      <section className="grid items-center gap-8 lg:grid-cols-2">
        <Reveal>
          <div className="relative mx-auto max-w-md -rotate-2 rounded-lg bg-[#FFFCF5] p-7 shadow-[0_20px_40px_-18px_rgba(35,25,21,0.4)] recipe-card">
            <span className="tape -top-3 left-8" aria-hidden />
            <p className="text-xs font-bold uppercase tracking-widest text-[#A08A7E]">How Dadi says it</p>
            <ul className="mt-4 space-y-3 font-[family-name:var(--font-hand)] text-xl leading-8 text-[#3A2A22]">
              <li>Kadhai garam karo, <span className="bg-[#FFE3B0]">thoda sa ghee</span> daalo…</li>
              <li>Gajar bhoono <span className="bg-[#FFE3B0]">jab tak paani sookh na jaaye</span>…</li>
              <li><span className="bg-[#FFE3B0]">Andaaz se doodh</span>, bas gajar doob jaye…</li>
              <li><span className="bg-[#FFE3B0]">Ek chutki</span> elaichi, aur ho gaya!</li>
            </ul>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <div className="relative mx-auto max-w-md stitched rotate-1 rounded-3xl border border-[#BFE0C8] bg-[#FBFFF9] p-7 shadow-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#2E6F40]">What you get</p>
            <ol className="mt-4 space-y-3 text-[15px] text-[#1B4326]">
              {[
                "Heat the kadhai on medium. Add 3 tbsp (45 ml) ghee.",
                "Cook 1 kg grated carrots 8–10 min, until no liquid pools when pushed aside.",
                "Add 750 ml milk, just level with the carrots.",
                "Add ¼ tsp cardamom and 120 g sugar. Done when ghee shines at the edges.",
              ].map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2E6F40] text-xs font-bold text-white">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            <div className="mt-6 grid grid-cols-3 gap-3 text-center">
              {[
                { n: 5, s: "", l: "vague phrases made exact" },
                { n: 41, s: " min", l: "start to finish" },
                { n: 7, s: "", l: "languages" },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl bg-[#EFFAF2] px-2 py-3">
                  <p className="text-2xl font-extrabold text-[#2E6F40]"><CountUp to={x.n} suffix={x.s} /></p>
                  <p className="text-[11px] leading-tight text-[#4A6B52]">{x.l}</p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section>
        <Reveal>
          <h2 className="flex flex-wrap items-baseline gap-x-4 text-3xl font-bold text-[#231915]">
            How it works
            <span className="rotate-1 font-[family-name:var(--font-hand)] text-lg font-normal text-[#2E6F40]">like a patient grandchild taking notes</span>
          </h2>
        </Reveal>
        <div className="relative mt-8 grid gap-6 sm:grid-cols-3">
          <svg className="absolute left-[16%] right-[16%] top-10 hidden h-4 w-[68%] sm:block" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden>
            <path d="M0 8 Q 100 -4 200 8 T 400 8" fill="none" stroke="#E3C9B4" strokeWidth="2.5" strokeDasharray="7 8" />
          </svg>
          {HOW.map(({ icon: Icon, title, text, Pic }, i) => (
            <Reveal key={title} delay={i * 160} className="relative text-center">
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-lg ring-4 ring-[#FBF6F0]">
                <Pic className="h-11 w-11 animate-float" style={{ animationDelay: `${-i * 1.5}s` }} />
                <span className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#B83B1D] text-xs font-bold text-white">{i + 1}</span>
              </div>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-lg font-bold text-[#231915]">
                <Icon className="h-4 w-4 text-[#2E6F40]" /> {title}
              </p>
              <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed text-[#6B564B]">{text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= MORE ================= */}
      <section className="grid gap-5 sm:grid-cols-2">
        <Reveal>
          <Tilt>
            <button
              type="button"
              onClick={() => navigate("/cook")}
              className="group flex w-full cursor-pointer items-center gap-5 rounded-[1.75rem] bg-[#2E6F40] p-6 text-left text-white shadow-lg transition hover:shadow-2xl"
            >
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <ChefHat className="h-8 w-8 transition group-hover:animate-wiggle" />
              </span>
              <span>
                <span className="block text-xl font-bold">Cook along, hands-free</span>
                <span className="mt-1 block text-sm text-white/80">Big text, one step at a time, read aloud.</span>
              </span>
            </button>
          </Tilt>
        </Reveal>
        <Reveal delay={120}>
          <Tilt>
            <button
              type="button"
              onClick={() => navigate("/vault")}
              className="group flex w-full cursor-pointer items-center gap-5 rounded-[1.75rem] bg-[#B83B1D] p-6 text-left text-white shadow-lg transition hover:shadow-2xl"
            >
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <BookMarked className="h-8 w-8 transition group-hover:animate-wiggle" />
              </span>
              <span>
                <span className="block text-xl font-bold">Family recipe vault</span>
                <span className="mt-1 block text-sm text-white/80">
                  {savedRecipes.length > 0
                    ? `${savedRecipes.length} recipe${savedRecipes.length === 1 ? "" : "s"} saved for the family.`
                    : "Every recipe you make is kept safe here."}
                </span>
              </span>
            </button>
          </Tilt>
        </Reveal>
      </section>

      <Reveal>
        <p className="text-center font-[family-name:var(--font-hand)] text-2xl text-[#8A5A44]">
          &ldquo;Andaaz se banao, pyaar se khilao.&rdquo; <Heart className="inline h-5 w-5 fill-[#B83B1D] text-[#B83B1D]" />
          <span className="mt-1 block font-sans text-xs not-italic text-[#A08A7E]">Cook by feel, serve with love.</span>
        </p>
      </Reveal>
    </div>
  );
};
