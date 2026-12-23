"use client";

import { useEffect, useState, type ReactNode } from "react";
import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import { useServerInsertedHTML } from "next/navigation";

export default function EmotionRegistry({ children }: { children: ReactNode }) {
  const [{ cache, flush }] = useState(() => {
    const emotionCache = createCache({ key: "css" });
    emotionCache.compat = true;
    const prevInsert = emotionCache.insert;
    let inserted: string[] = [];

    emotionCache.insert = (...args) => {
      const serialized = args[1];
      if (emotionCache.inserted[serialized.name] === undefined) {
        inserted.push(serialized.name);
      }
      return prevInsert(...args);
    };

    const flushNames = () => {
      const prevInserted = inserted;
      inserted = [];
      return prevInserted;
    };

    return { cache: emotionCache, flush: flushNames };
  });

  useServerInsertedHTML(() => {
    const names = flush();
    if (names.length === 0) {
      return null;
    }

    let styles = "";
    for (const name of names) {
      styles += cache.inserted[name];
    }

    return (
      <style
        key={cache.key}
        data-emotion={`${cache.key} ${names.join(" ")}`}
        dangerouslySetInnerHTML={{ __html: styles }}
      />
    );
  });

  useEffect(() => {
    const clean = (root: ParentNode | null | undefined) => {
      if (!root || !("querySelectorAll" in root)) return;
      const nodes = root.querySelectorAll("[bis_skin_checked]");
      nodes.forEach((node) => node.removeAttribute("bis_skin_checked"));
    };

    clean(document);
    if (typeof MutationObserver === "undefined") {
      return;
    }

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        const target = mutation.target;
        if (
          target instanceof Element &&
          target.hasAttribute("bis_skin_checked")
        ) {
          target.removeAttribute("bis_skin_checked");
        }
        if (target instanceof Element) {
          clean(target);
        }
      }
    });

    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      childList: true,
      attributeFilter: ["bis_skin_checked"],
    });

    return () => observer.disconnect();
  }, []);

  return <CacheProvider value={cache}>{children}</CacheProvider>;
}
