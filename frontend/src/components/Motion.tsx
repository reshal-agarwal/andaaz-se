/** Small, dependency-free animation helpers. All of them respect "reduce motion" via index.css. */
import React, { useEffect, useRef, useState } from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Rises into view the first time it scrolls on screen. */
export const Reveal: React.FC<{ delay?: number; className?: string; as?: "div" | "section" | "li"; children: React.ReactNode }> = ({
  delay = 0,
  className = "",
  as: Tag = "div",
  children,
}) => {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ ["--delay" as string]: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
};

/** Tilts gently toward the mouse, like picking up a card. */
export const Tilt: React.FC<{ className?: string; max?: number; children: React.ReactNode }> = ({ className = "", max = 7, children }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const onMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateY(-3px)`;
  };
  const reset = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <div ref={ref} onMouseMove={onMove} onMouseLeave={reset} className={`transition-transform duration-200 ease-out will-change-transform ${className}`}>
      {children}
    </div>
  );
};

/** Counts up from 0 to `to` once it is on screen. Non-numeric values are shown as-is. */
export const CountUp: React.FC<{ to: number; duration?: number; suffix?: string }> = ({ to, duration = 1200, suffix = "" }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      setValue(to);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);
  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
};

/** Cycles through phrases with a soft flip. */
export const RotatingText: React.FC<{ items: React.ReactNode[]; interval?: number; className?: string }> = ({ items, interval = 2600, className = "" }) => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion() || items.length < 2) return;
    const t = window.setInterval(() => setI((v) => (v + 1) % items.length), interval);
    return () => window.clearInterval(t);
  }, [items.length, interval]);
  return (
    <span className={`inline-block ${className}`} aria-live="polite">
      <span key={i} className="inline-block animate-pop">
        {items[i]}
      </span>
    </span>
  );
};

const CONFETTI_COLORS = ["#B83B1D", "#E08A3C", "#F5B83D", "#2E6F40", "#8DB35A", "#5B3A82", "#F07B2B"];

/** Bursts confetti across the screen once (e.g. when the last cooking step is done). */
export function fireConfetti(count = 90): void {
  if (prefersReducedMotion()) return;
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 240}px`);
    piece.style.setProperty("--rot", `${360 + Math.random() * 900}deg`);
    piece.style.setProperty("--dur", `${2 + Math.random() * 1.8}s`);
    piece.style.animationDelay = `${Math.random() * 0.4}s`;
    if (i % 3 === 0) piece.style.borderRadius = "50%";
    host.appendChild(piece);
  }
  document.body.appendChild(host);
  window.setTimeout(() => host.remove(), 4600);
}

/** Endless horizontal ticker. Children are rendered twice for a seamless loop. */
export const Marquee: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <div className={`group relative overflow-hidden ${className}`}>
    <div className="flex w-max animate-marquee gap-4 group-hover:[animation-play-state:paused]">
      <div className="flex shrink-0 gap-4">{children}</div>
      <div className="flex shrink-0 gap-4" aria-hidden>
        {children}
      </div>
    </div>
  </div>
);
