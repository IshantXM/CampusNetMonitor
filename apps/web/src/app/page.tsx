import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, House, Signal, Users, Wifi, Wrench, Zap } from "lucide-react";
import MobileMenu from "@/components/mobile-menu";
import "./infrastructure-landing.css";

export const metadata: Metadata = {
  title: "Campus Net Monitor | Campus Infrastructure",
  description: "A staff workspace for network outages, power and water incidents, and hostel maintenance tickets.",
};

const network = "/dashboard?category=network_outage#incident-centre";
const maintenance = "/dashboard?category=hostel_maintenance#incident-centre";
const menu = [["Home", "/"], ["Network", network], ["Incidents", "/dashboard#incident-centre"], ["Maintenance", maintenance], ["About", "#about"]] as const;
const services = [
  { title: "Network Outages", copy: "Review reported outages and track their resolution.", icon: Wifi, href: network },
  { title: "Power & Water Incidents", copy: "Report supply issues and follow their status.", icon: Zap, href: "/dashboard?category=power_outage#incident-centre" },
  { title: "Hostel Maintenance", copy: "Create and track maintenance tickets for hostel facilities.", icon: House, href: maintenance },
];

export default function Landing() {
  return <div className="infra-landing">
    <Image className="infra-scene" src="/infrastructure-campus.webp" alt="" width={669} height={487} fetchPriority="high"/>
    <div className="infra-shell">
      <header className="infra-header">
        <Link className="infra-brand" href="/"><Signal size={39} aria-hidden="true"/><span>Campus Net <strong>Monitor</strong></span></Link>
        <nav className="infra-nav" aria-label="Primary navigation">
          {menu.map(([label, href]) => <Link key={label} href={href} aria-current={label === "Home" ? "page" : undefined}>{label}</Link>)}
        </nav>
        <MobileMenu links={menu} className="infra-mobile"/>
        <Link className="infra-login" href="/login">Login <ArrowRight size={17} aria-hidden="true"/></Link>
      </header>
      <main>
        <section className="infra-hero" aria-labelledby="infra-title">
          <p className="infra-badge"><span aria-hidden="true"/> KNIT Sultanpur-inspired <b>·</b> Staff demo</p>
          <h1 id="infra-title">Campus Infrastructure<br className="infra-break"/> at <em>Your Fingertips</em></h1>
          <p className="infra-intro">Track reported network outages, report power and water incidents, and manage hostel maintenance tickets in one place.</p>
          <div className="infra-actions">
            <Link href="/dashboard"><Signal size={22} aria-hidden="true"/> View Dashboard <ArrowRight size={18} aria-hidden="true"/></Link>
            <Link href="/dashboard#new-report"><Wrench size={20} aria-hidden="true"/> Report an Issue</Link>
          </div>
        </section>
        <section className="infra-services" aria-label="Campus services">
          {services.map(({title, copy, icon: Icon, href}) => <Link className="infra-card" key={title} href={href}>
            <span className="infra-icon"><Icon size={27} aria-hidden="true"/></span>
            <span><strong>{title}</strong><small>{copy}</small></span><ArrowRight size={17} aria-hidden="true"/>
          </Link>)}
        </section>
      </main>
      <footer className="infra-footer" id="about">
        <Users size={29} aria-hidden="true"/><div><strong>A Smarter Campus</strong><small>Staff-entered reports and synthetic locations for demonstration.</small></div>
      </footer>
    </div>
  </div>;
}
