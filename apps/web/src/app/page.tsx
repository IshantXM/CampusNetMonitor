import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowDownRight, ArrowUpRight, BarChart3, ChevronDown, Clock3, Cloud, Monitor, Network,
  Play, ShieldCheck, Signal, UserRound, Wifi, Zap } from "lucide-react";
import CampusIllustration from "@/components/campus-illustration";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: "Campus Net Monitor · Every connection. One clear view.",
  description: "Explore a simulated campus network and an applied ML incident-review demo.",
};

const menu = [
  ["Home", "/"], ["Analytics", "/dashboard#model"], ["Alerts", "/dashboard#incident-centre"],
  ["Devices", "/dashboard#topology"], ["About", "#about"],
];

const stats = [
  { icon: Monitor, value: "5.2K+", label: "Active Devices", change: "12%", up: true },
  { icon: Wifi, value: "99.9%", label: "Network Uptime", change: "0.1%", up: true },
  { icon: Clock3, value: "12ms", label: "Avg Latency", change: "18%", up: false },
];

const features = [
  { icon: ShieldCheck, label: "KNIT Sultanpur", text: "Campus-inspired demo" },
  { icon: Network, label: "Smart Monitoring", text: "Campus topology" },
  { icon: Zap, label: "Instant Alerts", text: "Incident review workflow" },
  { icon: BarChart3, label: "Deep Analytics", text: "Archived telemetry study" },
  { icon: Cloud, label: "Reliable & Scalable", text: "Containerized architecture" },
];

export default function Landing() {
  return <div className={styles.landing}>
    <div className={styles.sky} aria-hidden="true"><Twilight/></div>
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.logo} href="/" aria-label="Campus Net Monitor home"><Signal size={30} aria-hidden="true"/><span>Campus Net <b>Monitor</b></span></Link>
        <nav className={styles.menu} aria-label="Primary navigation">
          {menu.map(([label, href]) => <Link key={label} href={href} aria-current={label === "Home" ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className={styles.headerActions}>
          <details className={styles.dropdown}>
            <summary className={styles.status}><span className={styles.dot}/>Network Online<ChevronDown size={14} aria-hidden="true"/></summary>
            <div className={styles.popover}><strong>Simulated network status</strong><p>This indicator is illustrative. No campus equipment or live telemetry is connected.</p></div>
          </details>
          <details className={styles.dropdown}>
            <summary className={styles.avatar} aria-label="Demo profile"><UserRound size={19} aria-hidden="true"/></summary>
            <div className={styles.popover}><strong>Demo visitor</strong><p>Explore the private demo without signing in.</p><Link href="/dashboard">Open dashboard <ArrowRight size={14}/></Link></div>
          </details>
        </div>
      </header>
      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="landing-title">
          <div className={styles.intro}>
            <div className={styles.eyebrow}><span className={styles.dot}/> Real-Time Campus Network Monitor <span className={styles.badgeLabel}>DEMO</span></div>
            <h1 id="landing-title">Campus Net <span>Monitor</span></h1>
            <p className={styles.tagline}>Every connection. One clear view.</p>
            <p className={styles.description}>Monitor, analyze, and manage your campus network with real-time insights and intelligent alerts.</p>
            <div className={styles.buttons}>
              <Link href="/dashboard" className={styles.primary}>View Dashboard <ArrowRight size={18} aria-hidden="true"/></Link>
              <a href="#about" className={styles.secondary}><Play size={15} fill="currentColor" aria-hidden="true"/> Learn More</a>
            </div>
          </div>
          <figure className={styles.visual}>
            <CampusIllustration/>
            <figcaption><span className={styles.dot}/> CAMPUS DIGITAL MODEL <i/> ILLUSTRATIVE TOPOLOGY</figcaption>
          </figure>
          <section className={styles.stats} aria-label="Simulated network statistics">
            {stats.map(({ icon: Icon, label, value, change, up }) => <div key={label} className={styles.stat}>
              <div className={styles.statTop}><span className={styles.statIcon}><Icon size={19} aria-hidden="true"/></span>
                <span className={up ? styles.up : styles.down} aria-label={`${up ? "up" : "down"} ${change}`}>
                  {up ? <ArrowUpRight size={13} aria-hidden="true"/> : <ArrowDownRight size={13} aria-hidden="true"/>}{change}</span>
              </div>
              <strong>{value}</strong><span className={styles.statLabel}>{label}</span>
            </div>)}
            <small>Illustrative metrics · not live campus measurements</small>
          </section>
        </section>
      </main>
      <footer id="about" className={styles.footer} tabIndex={-1}>
        <div className={styles.features}>{features.map(({ icon: Icon, label, text }) => <div key={label} className={styles.feature}>
          <span className={styles.featureIcon}><Icon size={21} aria-hidden="true"/></span><div><strong>{label}</strong><small>{text}</small></div>
        </div>)}</div>
        <p>An applied ML research demo. The campus scene is inspired by KNIT Sultanpur; it does not imply institutional affiliation or endorsement.</p>
      </footer>
    </div>
  </div>;
}

function Twilight() {
  return <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
    <defs>
      <linearGradient id="twilight" x2=".88" y2="1"><stop stopColor="#050d23"/><stop offset=".48" stopColor="#313457"/><stop offset=".76" stopColor="#634d6e"/><stop offset="1" stopColor="#25314c"/></linearGradient>
      <radialGradient id="sunburst"><stop stopColor="#f39876" stopOpacity=".68"/><stop offset=".49" stopColor="#d67f90" stopOpacity=".32"/><stop offset="1" stopColor="#826894" stopOpacity="0"/></radialGradient>
      <linearGradient id="cloudcolor" x2="0" y2="1"><stop stopColor="#7f709a"/><stop offset=".65" stopColor="#b686a3"/><stop offset="1" stopColor="#f2ab91"/></linearGradient>
      <linearGradient id="buildingfog" x2=".15" y2="1"><stop stopColor="#514869"/><stop offset=".35" stopColor="#363650"/><stop offset="1" stopColor="#0b1829"/></linearGradient>
      <filter id="cloudsoft" x="-25%" y="-90%" width="150%" height="280%"><feGaussianBlur stdDeviation="10"/></filter>
      <filter id="buildingblur"><feGaussianBlur stdDeviation="2.7"/></filter>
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
    <g transform="translate(860 217)" opacity=".59" filter="url(#buildingblur)">
      <path d="M0 412V152h52v-23h200v23h39V85h28V69h64V48h108v21h62v18h34v71h101v-23h56v-13h77v290z" fill="url(#buildingfog)" stroke="#a18390" strokeOpacity=".45" strokeWidth="2"/>
      <path d="M298 108h289M0 226h291m294 12h236M303 283h283" stroke="#dfab9c" strokeOpacity=".4" strokeWidth="4"/>
      <text x="440" y="143" textAnchor="middle" fill="#f6cbab" fontFamily="Arial,sans-serif" fontSize="34" fontWeight="800" letterSpacing="9">KNIT</text>
      {Array.from({ length: 65 }, (_, i) => <rect key={i} x={16 + (i % 13) * 62} y={177 + Math.floor(i / 13) * 41} width="29" height="17" rx="2" fill={i % 7 === 0 ? "#f2a77f" : "#111a2e"} opacity={i % 7 === 0 ? ".6" : ".74"}/>)}
    </g>
    <path fill="#132236" opacity=".65" d="M0 541c100 29 149-6 233 19 117 34 259 5 343 33 111 36 212-4 338 9 152 16 326-41 686-28v326H0z"/>
  </svg>;
}
