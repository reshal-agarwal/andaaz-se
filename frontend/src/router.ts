import { useEffect, useState } from "react";

/**
 * Tiny hash router (#/record, #/recipe ...). Hash URLs work on any static host
 * (AWS Amplify, S3 + CloudFront) without server rewrite rules, and need no extra dependency.
 */
export type RoutePath =
  | "/"
  | "/record"
  | "/upload"
  | "/commentary"
  | "/recipe"
  | "/cook"
  | "/full"
  | "/videos"
  | "/listen"
  | "/assistant"
  | "/vault"
  | "/developer";

const KNOWN: RoutePath[] = [
  "/",
  "/record",
  "/upload",
  "/commentary",
  "/recipe",
  "/cook",
  "/full",
  "/videos",
  "/listen",
  "/assistant",
  "/vault",
  "/developer",
];

function readHash(): RoutePath {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  return (KNOWN as string[]).includes(raw) ? (raw as RoutePath) : "/";
}

export function navigate(path: RoutePath): void {
  if (readHash() === path) return;
  window.location.hash = path;
}

export function useRoute(): RoutePath {
  const [route, setRoute] = useState<RoutePath>(readHash);
  useEffect(() => {
    const onChange = () => {
      setRoute(readHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
