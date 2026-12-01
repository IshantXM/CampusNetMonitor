"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { useRef } from "react";

export default function MobileMenu({ links, className }: { links: readonly (readonly [string, string])[]; className: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  return <details className={`mobile-menu ${className}`} ref={menu}>
    <summary aria-label="Open navigation"><Menu aria-hidden="true" size={19}/> Menu</summary>
    <nav aria-label="Mobile navigation">
      {links.map(([label, href]) => <Link href={href} key={label} onClick={() => { if (menu.current) menu.current.open = false; }}>{label}</Link>)}
    </nav>
  </details>;
}
