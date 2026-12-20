/**
 * Original, hand-drawn style SVG illustrations for Andaaz Se.
 * Drawn in code: no stock photos, no downloads, no licensing questions.
 */
import React from "react";

type SvgProps = { className?: string; style?: React.CSSProperties; title?: string };

const Svg: React.FC<SvgProps & { viewBox: string; children: React.ReactNode }> = ({ className, style, title, viewBox, children }) => (
  <svg viewBox={viewBox} className={className} style={style} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} xmlns="http://www.w3.org/2000/svg">
    {title && <title>{title}</title>}
    {children}
  </svg>
);

/* ---------------- Kadhai with bubbling halwa, steam and a live flame ---------------- */
export const Kadhai: React.FC<SvgProps & { stirring?: boolean; fill?: string }> = ({ className, style, stirring = false, fill = "#E2652B", title }) => (
  <Svg viewBox="0 0 320 260" className={className} style={style} title={title}>
    <defs>
      <radialGradient id="kd-halwa" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#F59A4A" />
        <stop offset="70%" stopColor={fill} />
        <stop offset="100%" stopColor="#B83B1D" />
      </radialGradient>
      <linearGradient id="kd-steel" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor="#8A8F96" />
        <stop offset="55%" stopColor="#4D535B" />
        <stop offset="100%" stopColor="#2E3238" />
      </linearGradient>
    </defs>

    {/* steam */}
    {[0, 1, 2].map((i) => (
      <path
        key={i}
        d={`M${120 + i * 40} 70 c -12 -14, 12 -24, 0 -40 c -10 -12, 8 -20, 2 -30`}
        fill="none"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        className="animate-steam"
        style={{ animationDelay: `${i * 0.9}s`, transformBox: "fill-box", transformOrigin: "bottom" }}
        opacity="0.8"
      />
    ))}

    {/* flame */}
    <g style={{ transformOrigin: "160px 250px" }}>
      {[-46, -16, 16, 46].map((dx, i) => (
        <path
          key={dx}
          d={`M${160 + dx} 250 q -9 -14 0 -30 q 9 16 0 30z`}
          fill={i % 2 ? "#F5B83D" : "#4A7DF0"}
          className="animate-flicker"
          style={{ animationDelay: `${i * 0.2}s`, transformBox: "fill-box", transformOrigin: "bottom" }}
        />
      ))}
    </g>

    {/* handles */}
    <path d="M38 118 q -26 -2 -26 18 q 4 14 30 8" fill="none" stroke="#3A3F45" strokeWidth="10" strokeLinecap="round" />
    <path d="M282 118 q 26 -2 26 18 q -4 14 -30 8" fill="none" stroke="#3A3F45" strokeWidth="10" strokeLinecap="round" />
    {/* pan body */}
    <path d="M30 112 h260 q -10 104 -130 104 q -120 0 -130 -104z" fill="url(#kd-steel)" />
    <ellipse cx="160" cy="112" rx="130" ry="26" fill="#6B7178" />
    <ellipse cx="160" cy="114" rx="116" ry="20" fill="url(#kd-halwa)" />
    {/* grated carrot texture + bubbles */}
    {Array.from({ length: 22 }).map((_, i) => (
      <path
        key={i}
        d={`M${62 + ((i * 37) % 196)} ${106 + ((i * 13) % 16)} l ${6 + (i % 3) * 2} ${i % 2 ? -3 : 3}`}
        stroke="#FFD08A"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.75"
      />
    ))}
    {[90, 140, 196, 230].map((x, i) => (
      <circle key={x} cx={x} cy={112} r={4} fill="#FFB36B" className="animate-bubble" style={{ animationDelay: `${i * 0.6}s`, transformBox: "fill-box", transformOrigin: "center" }} />
    ))}
    {/* ghee shine */}
    <ellipse cx="128" cy="108" rx="34" ry="5" fill="#fff" opacity="0.28" />

    {/* ladle */}
    <g className={stirring ? "animate-stir" : undefined} style={{ transformOrigin: "200px 112px" }}>
      <path d="M200 112 L262 24" stroke="#C9A37A" strokeWidth="9" strokeLinecap="round" />
      <ellipse cx="196" cy="116" rx="18" ry="9" fill="#9E7B57" />
    </g>
  </Svg>
);

/* ---------------- Dadi: a warm, simple portrait ---------------- */
export const Dadi: React.FC<SvgProps> = ({ className, style, title = "Illustration of a smiling grandmother" }) => (
  <Svg viewBox="0 0 240 260" className={className} style={style} title={title}>
    <circle cx="120" cy="130" r="118" fill="#FCE4CF" />
    {/* saree */}
    <path d="M30 260 q 10 -92 90 -96 q 80 4 90 96z" fill="#2E6F40" />
    <path d="M58 260 q 18 -70 62 -84 l 24 84z" fill="#B83B1D" />
    <path d="M70 232 q 40 -30 104 -8" stroke="#F5B83D" strokeWidth="6" fill="none" strokeLinecap="round" />
    {/* neck & face */}
    <rect x="104" y="140" width="32" height="30" rx="12" fill="#C98A5E" />
    <ellipse cx="120" cy="108" rx="52" ry="58" fill="#D89B6E" />
    {/* hair + bun */}
    <path d="M66 104 q 4 -64 54 -64 q 50 0 54 64 q -14 -40 -54 -40 q -40 0 -54 40z" fill="#D9D4CF" />
    <circle cx="120" cy="40" r="20" fill="#CBC5BF" />
    <path d="M120 52 v -18" stroke="#B9B2AB" strokeWidth="3" />
    {/* glasses */}
    <g fill="none" stroke="#5B463B" strokeWidth="3.5">
      <circle cx="98" cy="108" r="15" />
      <circle cx="142" cy="108" r="15" />
      <path d="M113 108 h14" />
    </g>
    {/* eyes (blink) */}
    <g fill="#3A2A22">
      <ellipse cx="98" cy="109" rx="3.5" ry="4">
        <animate attributeName="ry" values="4;4;0.4;4" keyTimes="0;0.92;0.96;1" dur="4.5s" repeatCount="indefinite" />
      </ellipse>
      <ellipse cx="142" cy="109" rx="3.5" ry="4">
        <animate attributeName="ry" values="4;4;0.4;4" keyTimes="0;0.92;0.96;1" dur="4.5s" repeatCount="indefinite" />
      </ellipse>
    </g>
    {/* bindi, cheeks, smile, wrinkles */}
    <circle cx="120" cy="84" r="4.5" fill="#B83B1D" />
    <circle cx="86" cy="130" r="9" fill="#E8836A" opacity="0.35" />
    <circle cx="154" cy="130" r="9" fill="#E8836A" opacity="0.35" />
    <path d="M100 136 q 20 18 40 0" stroke="#7A3B26" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M80 98 q 6 -4 12 -2 M148 96 q 6 -2 12 2" stroke="#9A6A4E" strokeWidth="2" fill="none" strokeLinecap="round" />
    {/* earrings */}
    <circle cx="68" cy="122" r="5" fill="#F5B83D" />
    <circle cx="172" cy="122" r="5" fill="#F5B83D" />
  </Svg>
);

/* ---------------- Small ingredients ---------------- */
export const Carrot: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 64 64" className={className} style={style}>
    <path d="M44 14 c 6 -8 14 -8 16 -6 c -4 2 -8 6 -10 10 M44 14 c 2 -8 -2 -12 -6 -12 c 2 4 2 10 0 14" fill="#4E9A4E" />
    <path d="M42 16 c 8 4 8 12 2 18 L 10 58 c -4 2 -6 0 -4 -4 L 30 18 c 4 -4 8 -4 12 -2z" fill="#F07B2B" />
    <path d="M22 34 l 6 3 M17 43 l 5 3 M28 26 l 5 2" stroke="#C4561A" strokeWidth="2.5" strokeLinecap="round" />
  </Svg>
);

export const GheeJar: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 64 64" className={className} style={style}>
    <rect x="14" y="8" width="36" height="10" rx="3" fill="#B83B1D" />
    <path d="M12 20 h40 v30 q 0 8 -8 8 h-24 q -8 0 -8 -8z" fill="#F7D774" />
    <path d="M12 30 h40" stroke="#E8B93A" strokeWidth="3" />
    <rect x="20" y="34" width="24" height="14" rx="3" fill="#fff" opacity="0.85" />
    <path d="M24 41 h16" stroke="#B83B1D" strokeWidth="2.5" strokeLinecap="round" />
  </Svg>
);

export const Cardamom: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 64 64" className={className} style={style}>
    <path d="M32 6 c 16 10 16 42 0 52 c -16 -10 -16 -42 0 -52z" fill="#8DB35A" />
    <path d="M32 10 v 44 M26 18 q 6 14 0 28 M38 18 q -6 14 0 28" stroke="#6A8F3D" strokeWidth="2" fill="none" />
  </Svg>
);

export const Katori: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 64 64" className={className} style={style}>
    <ellipse cx="32" cy="26" rx="26" ry="8" fill="#B6BCC4" />
    <path d="M6 26 q 2 26 26 26 q 24 0 26 -26z" fill="#8A9099" />
    <ellipse cx="32" cy="26" rx="21" ry="5" fill="#F7D774" />
    <path d="M20 58 h24" stroke="#6B7178" strokeWidth="4" strokeLinecap="round" />
  </Svg>
);

export const MilkPot: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 64 64" className={className} style={style}>
    <path d="M16 14 h32 l -4 8 v 26 q 0 10 -12 10 q -12 0 -12 -10 v -26z" fill="#C2884F" />
    <path d="M20 22 h24" stroke="#9C6634" strokeWidth="3" />
    <path d="M24 10 q 8 -8 16 0" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
    <ellipse cx="32" cy="15" rx="15" ry="3.5" fill="#FFFDF8" />
  </Svg>
);

export const Almond: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 64 64" className={className} style={style}>
    <path d="M32 6 c 18 14 18 40 0 52 c -18 -12 -18 -38 0 -52z" fill="#C98A5E" transform="rotate(25 32 32)" />
    <path d="M32 12 c 10 12 10 30 0 40" stroke="#A86B42" strokeWidth="2" fill="none" transform="rotate(25 32 32)" />
  </Svg>
);

export const Sparkle: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 24 24" className={className} style={style}>
    <path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4Z" fill="currentColor" />
  </Svg>
);

/* A hand-drawn arrow, for "thoda sa → 3 tbsp" style annotations. */
export const DoodleArrow: React.FC<SvgProps> = ({ className, style }) => (
  <Svg viewBox="0 0 120 40" className={className} style={style}>
    <path d="M4 26 C 30 6, 70 4, 108 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="160" strokeDashoffset="160" className="animate-draw" />
    <path d="M96 8 L110 18 L94 26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="40" strokeDashoffset="40" className="animate-draw" style={{ animationDelay: "1s" }} />
  </Svg>
);

/* ---------------- Step scenes: pick a picture that matches the step ---------------- */
const SCENES: { match: RegExp; bg: string; Icon: React.FC<SvgProps>; fill: string }[] = [
  { match: /ghee|oil|tel|butter/i, bg: "from-amber-100 via-orange-50 to-yellow-100", Icon: GheeJar, fill: "#F2B14B" },
  { match: /carrot|gajar|grate|saut|bhoon|moisture/i, bg: "from-orange-200 via-orange-100 to-red-100", Icon: Carrot, fill: "#E2652B" },
  { match: /milk|doodh|simmer/i, bg: "from-rose-50 via-amber-50 to-orange-100", Icon: MilkPot, fill: "#F3C9A0" },
  { match: /sugar|cheeni|cardamom|elaichi|chutki/i, bg: "from-lime-50 via-amber-50 to-orange-100", Icon: Cardamom, fill: "#E57A36" },
  { match: /garnish|nut|almond|badam|separat|finish|done/i, bg: "from-red-200 via-orange-200 to-amber-100", Icon: Almond, fill: "#C8481F" },
];

export const StepScene: React.FC<{ text: string; index: number; className?: string }> = ({ text, index, className = "" }) => {
  const scene = SCENES.find((s) => s.match.test(text)) ?? SCENES[index % SCENES.length];
  const { Icon } = scene;
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${scene.bg} ${className}`}>
      <div className="absolute -left-10 -top-10 h-40 w-40 animate-blob bg-white/40" />
      <div className="absolute -bottom-12 -right-8 h-44 w-44 animate-blob bg-white/30" style={{ animationDelay: "-5s" }} />
      <Kadhai className="absolute bottom-2 left-1/2 w-[62%] -translate-x-1/2 drop-shadow-xl" fill={scene.fill} stirring />
      <Icon className="absolute left-[8%] top-[12%] w-[16%] animate-float drop-shadow-md" style={{ ["--r" as string]: "-14deg" }} />
      <Icon className="absolute right-[9%] top-[20%] w-[12%] animate-float-slow drop-shadow-md" style={{ ["--r" as string]: "18deg", animationDelay: "-3s" }} />
    </div>
  );
};
