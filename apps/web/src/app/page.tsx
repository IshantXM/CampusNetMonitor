import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BarChart3, ChevronDown, Cloud, Network, Play, ShieldCheck, Signal, UserRound, Zap } from "lucide-react";
import MobileMenu from "@/components/mobile-menu";
import "./landing.css";

export const metadata: Metadata = {
  title: "Campus Net Monitor · Every connection. One clear view.",
  description: "Explore a simulated campus network and an applied ML incident-review demo.",
};

const menu = [
  ["Home", "/"], ["Analytics", "/dashboard#model"], ["Alerts", "/dashboard#incident-centre"],
  ["Devices", "/dashboard#topology"], ["About", "#about"],
] as const;

const features = [
  { icon: ShieldCheck, label: "KNIT Sultanpur", text: "Campus-inspired demo" },
  { icon: Network, label: "Smart Monitoring", text: "Campus topology" },
  { icon: Zap, label: "Instant Alerts", text: "Incident review workflow" },
  { icon: BarChart3, label: "Deep Analytics", text: "Archived telemetry study" },
  { icon: Cloud, label: "Reliable & Scalable", text: "Containerized architecture" },
];

export default function Landing() {
  return <div className="cnm-landing">
    <div className="sky" aria-hidden="true"><Twilight/></div>
    <div className="shell">
      <header className="header">
        <Link className="logo" href="/" aria-label="Campus Net Monitor home"><Signal size={30} aria-hidden="true"/><span>Campus Net <b>Monitor</b></span></Link>
        <nav className="menu" aria-label="Primary navigation">
          {menu.map(([label, href]) => <Link key={label} href={href} aria-current={label === "Home" ? "page" : undefined}>{label}</Link>)}
        </nav>
        <MobileMenu links={menu} className="landingMenu"/>
        <div className="headerActions">
          <details className="dropdown">
            <summary className="networkStatus"><span className="dot"/>Network Online<ChevronDown size={14} aria-hidden="true"/></summary>
            <div className="popover"><strong>Simulated network status</strong><p>This indicator is illustrative. No campus equipment or live telemetry is connected.</p></div>
          </details>
          <details className="dropdown">
            <summary className="profileAvatar" aria-label="Demo profile"><UserRound size={19} aria-hidden="true"/></summary>
            <div className="popover"><strong>Demo visitor</strong><p>Explore the private demo without signing in.</p><Link href="/dashboard">Open dashboard <ArrowRight size={14}/></Link></div>
          </details>
        </div>
      </header>
      <main className="main">
        <section className="hero" aria-labelledby="landing-title">
          <div className="intro">
            <div className="heroBadge"><span className="dot"/> Real-Time Campus Network Monitor <span className="badgeLabel">DEMO</span></div>
            <h1 id="landing-title">Campus Net <span>Monitor</span></h1>
            <p className="tagline">Every connection. One clear view.</p>
            <p className="description">Monitor, analyze, and manage your campus network with real-time insights and intelligent alerts.</p>
            <div className="buttons">
              <Link href="/dashboard" className="primary"><Signal size={20} aria-hidden="true"/> View Dashboard <ArrowRight size={18} aria-hidden="true"/></Link>
              <a href="#about" className="secondary"><Play size={15} fill="currentColor" aria-hidden="true"/> Learn More</a>
            </div>
          </div>
          <figure className="visual">
            <Image src="/campus-twilight.webp" width={1086} height={744} unoptimized fetchPriority="high"
              alt="Isometric illustration of a university campus at twilight with glowing emerald Wi-Fi links"/>
            <figcaption><span className="dot"/> CAMPUS DIGITAL MODEL <i/> ILLUSTRATIVE TOPOLOGY</figcaption>
          </figure>
        </section>
      </main>
      <footer id="about" className="landingFooter" tabIndex={-1}>
        <div className="features">{features.map(({ icon: Icon, label, text }) => <div key={label} className="feature">
          <span className="featureIcon"><Icon size={21} aria-hidden="true"/></span><div><strong>{label}</strong><small>{text}</small></div>
        </div>)}</div>
        <p>An applied ML research demo. The campus scene is inspired by KNIT Sultanpur; it does not imply institutional affiliation or endorsement.</p>
      </footer>
    </div>
  </div>;
}

function Twilight() {
  return <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
    <defs>
      <linearGradient id="twilight" x2=".88" y2="1"><stop stopColor="#071610"/><stop offset=".48" stopColor="#273f38"/><stop offset=".76" stopColor="#634d6e"/><stop offset="1" stopColor="#26382d"/></linearGradient>
      <radialGradient id="sunburst"><stop stopColor="#f39876" stopOpacity=".68"/><stop offset=".49" stopColor="#d67f90" stopOpacity=".32"/><stop offset="1" stopColor="#826894" stopOpacity="0"/></radialGradient>
      <linearGradient id="cloudcolor" x2="0" y2="1"><stop stopColor="#7f709a"/><stop offset=".65" stopColor="#b686a3"/><stop offset="1" stopColor="#f2ab91"/></linearGradient>
      <filter id="cloudsoft" x="-25%" y="-90%" width="150%" height="280%"><feGaussianBlur stdDeviation="10"/></filter>
      <filter id="glare" x="-50%" y="-400%" width="200%" height="900%"><feGaussianBlur stdDeviation="6"/></filter>
    </defs>
    <rect width="1600" height="900" fill="url(#twilight)"/>
    <ellipse cx="1430" cy="354" rx="695" ry="392" fill="url(#sunburst)"/>
    <g fill="url(#cloudcolor)" filter="url(#cloudsoft)">
      <path opacity=".39" d="M719 173c83-14 136-30 214-20 106 13 163 27 261 14 65-8 157-53 219-61 55-7 111 6 187 25v23c-83-11-141-8-231 15-117 30-214 44-302 30-135-22-224-24-348-1z"/>
      <path opacity=".62" d="M813 298c90-12 165-9 226-21 85-15 122-56 218-63 51-4 103 5 152 3 79-4 130-24 191-47v48c-73 21-139 35-195 34-100-2-167 23-229 47-92 35-228 37-363 23z"/>
      <path opacity=".5" d="M1054 377c106-17 160-31 226-30 72 1 121-20 189-39 48-14 86-13 131-15v35c-78 0-139 35-212 48-99 18-205 13-334 20z"/>
      <path opacity=".27" d="M107 303c117-25 195-20 274-29 109-13 187-54 300-38 45 7 73 17 117 19-104 7-165 30-237 37-168 18-309 12-454 31z"/>
    </g>
    <path d="M820 456c140-24 239-7 333-35s207-37 447-41" fill="none" stroke="#e59681" strokeWidth="8" opacity=".42" filter="url(#glare)"/>
    <path fill="#132a21" opacity=".65" d="M0 541c100 29 149-6 233 19 117 34 259 5 343 33 111 36 212-4 338 9 152 16 326-41 686-28v326H0z"/>
  </svg>;
}
