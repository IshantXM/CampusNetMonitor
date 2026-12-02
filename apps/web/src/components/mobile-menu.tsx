"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { useEffect, useRef } from "react";

export default function MobileMenu({ links, className }: { links: readonly (readonly [string, string])[]; className: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) {
        menu.current.open = false;
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return <details className={`mobile-menu ${className}`} ref={menu} onKeyDown={event => {
    if (event.key === "Escape" && menu.current?.open) {
      menu.current.open = false;
      summary.current?.focus();
    }
  }}>
    <summary ref={summary} aria-label="Open navigation"><Menu aria-hidden="true" size={19}/> Menu</summary>
    <nav aria-label="Mobile navigation">
      {links.map(([label, href]) => <Link href={href} key={label} onClick={() => { if (menu.current) menu.current.open = false; }}>{label}</Link>)}
    </nav>
  </details>;
}
