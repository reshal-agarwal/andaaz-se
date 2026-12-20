import React, { useEffect, useState } from "react";
import {
  BookMarked,
  ChefHat,
  Clapperboard,
  Film,
  Headphones,
  FileText,
  Home,
  Menu,
  MessageCircleQuestion,
  ScrollText,
  Terminal,
  Upload,
  Video,
  X,
} from "lucide-react";
import { useApp } from "../AppState";
import { navigate, type RoutePath } from "../router";
import { Kadhai } from "./Illustrations";

const DEV_FLAG = "andaaz-se:developer";

interface NavItem {
  path: RoutePath;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "", items: [{ path: "/", label: "Home", icon: Home }] },
  {
    title: "Add Dadi's cooking",
    items: [
      { path: "/record", label: "Record video", icon: Video },
      { path: "/upload", label: "Upload video", icon: Upload },
      { path: "/commentary", label: "Type her words", icon: FileText },
    ],
  },
  {
    title: "Cook",
    items: [
      { path: "/recipe", label: "Recipe", icon: ScrollText },
      { path: "/cook", label: "Cook along", icon: ChefHat },
      { path: "/full", label: "Full video & audio", icon: Film },
      { path: "/videos", label: "AI step videos", icon: Clapperboard },
      { path: "/listen", label: "Listen to steps", icon: Headphones },
      { path: "/assistant", label: "Ask a question", icon: MessageCircleQuestion },
    ],
  },
  { title: "Saved", items: [{ path: "/vault", label: "Family recipe vault", icon: BookMarked }] },
];

/** The Developer page is unlisted: it appears in the sidebar only on a browser that has opened #/developer. */
export function useDeveloperAccess(route: RoutePath): [boolean, () => void] {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(DEV_FLAG) === "1");
  useEffect(() => {
    if (route === "/developer" && !enabled) {
      localStorage.setItem(DEV_FLAG, "1");
      setEnabled(true);
    }
  }, [route, enabled]);
  const hide = () => {
    localStorage.removeItem(DEV_FLAG);
    setEnabled(false);
    navigate("/");
  };
  return [enabled, hide];
}

interface Props {
  route: RoutePath;
  showDeveloper: boolean;
  children: React.ReactNode;
}

export const Layout: React.FC<Props> = ({ route, showDeveloper, children }) => {
  const { recipe, isLive } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [route]);

  const groups = showDeveloper
    ? [...NAV_GROUPS, { title: "Owner only", items: [{ path: "/developer" as RoutePath, label: "Developer", icon: Terminal }] }]
    : NAV_GROUPS;

  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col">
      <button
        type="button"
        onClick={() => navigate("/")}
        className="group flex cursor-pointer items-center gap-2.5 px-5 pb-6 pt-5 text-left"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2A1A14] shadow-md transition group-hover:rotate-6">
          <Kadhai className="w-9" />
        </span>
        <span>
          <span className="block font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-[#231915]">Andaaz Se</span>
          <span className="block text-[11px] font-medium text-[#8A7064]">Dadi&apos;s recipes, measured</span>
        </span>
      </button>

      <div className="flex-1 space-y-5 overflow-y-auto px-3">
        {groups.map((group) => (
          <div key={group.title || "top"}>
            {group.title && (
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#A08A7E]">
                {group.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map(({ path, label, icon: Icon }) => {
                const active = route === path;
                return (
                  <li key={path}>
                    <a
                      href={`#${path}`}
                      aria-current={active ? "page" : undefined}
                      className={`group/nav relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-300 ${
                        active
                          ? "translate-x-1 bg-gradient-to-r from-[#B83B1D] to-[#D2552B] text-white shadow-md shadow-[#B83B1D]/25"
                          : "text-[#4A3830] hover:translate-x-1 hover:bg-[#FFE9CF] hover:text-[#231915]"
                      }`}
                    >
                      {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[#FFB36B]" aria-hidden />}
                      <Icon className="h-4 w-4 shrink-0 transition-transform group-hover/nav:scale-125 group-hover/nav:-rotate-12" />
                      {label}
                      {path === "/recipe" && recipe && !active && (
                        <span className="ml-auto h-2 w-2 rounded-full bg-[#2E6F40]" aria-label="Recipe ready" />
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {!isLive && (
        <p className="m-3 flex items-center gap-2 rounded-xl bg-[#FFF4E0] px-3 py-2 text-[11px] leading-snug text-[#7A5A12]">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inset-0 animate-ping rounded-full bg-amber-400" />
            <span className="relative h-2 w-2 rounded-full bg-amber-500" />
          </span>
          Sample mode: typed words get standard measures; videos show the sample recipe.
        </p>
      )}
      <p className="px-5 pb-5 pt-2 font-[family-name:var(--font-hand)] text-sm leading-snug text-[#8A5A44]">
        Made with love, for every Dadi&apos;s kitchen <span className="text-[#B83B1D]">&hearts;</span>
      </p>
    </nav>
  );

  return (
    <div className="min-h-screen text-[#231915]">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#F0D9BE] bg-[#FFF8EC]/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <button type="button" onClick={() => navigate("/")} className="flex cursor-pointer items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2A1A14]">
            <Kadhai className="w-7" />
          </span>
          <span className="font-[family-name:var(--font-display)] text-lg font-bold">Andaaz Se</span>
        </button>
        <button
          type="button"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
          className="cursor-pointer rounded-xl p-2 text-[#4A3830] hover:bg-[#F6E9DD]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 animate-[pop_0.3s_ease_both] bg-black/30 backdrop-blur-[2px]"
          />
          <aside className="absolute inset-y-0 left-0 w-72 animate-[page-in_0.35s_ease_both] bg-[#FFF8EC] shadow-xl">{sidebar}</aside>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-dashed border-[#E9C9A6] bg-[#FFF8EC]/85 backdrop-blur-md lg:block">
        {sidebar}
      </aside>

      <main className="lg:pl-64">
        <div key={route} className="mx-auto max-w-6xl animate-page px-4 py-6 sm:px-8 sm:py-10">
          {children}
        </div>
      </main>
    </div>
  );
};

export const PageHeader: React.FC<{ eyebrow?: string; title: string; description?: React.ReactNode; actions?: React.ReactNode }> = ({
  eyebrow,
  title,
  description,
  actions,
}) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="max-w-2xl">
      {eyebrow && (
        <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#B83B1D]">
          <span className="h-px w-6 bg-[#B83B1D]" aria-hidden />
          {eyebrow}
        </p>
      )}
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#231915] sm:text-4xl">{title}</h1>
      <svg viewBox="0 0 200 12" className="mt-1 h-3 w-40 text-[#E08A3C]" aria-hidden>
        <path d="M2 8 C 40 2, 80 12, 120 6 S 180 4, 198 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="220" strokeDashoffset="220" className="animate-draw" />
      </svg>
      {description && <p className="mt-2 text-sm leading-relaxed text-[#6B564B]">{description}</p>}
    </div>
    {actions}
  </div>
);

export const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = "", children }) => (
  <section className={`stitched rounded-[1.75rem] border border-[#F0D9BE] bg-[#FFFDF8] p-5 shadow-[0_1px_2px_rgba(35,25,21,0.04)] transition-shadow duration-300 hover:shadow-[0_16px_40px_-20px_rgba(35,25,21,0.35)] sm:p-6 ${className}`}>
    {children}
  </section>
);
