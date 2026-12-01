import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusNetMirror | Network Operations",
  description: "Campus network incident intelligence research prototype.",
  icons: { icon: "/brand-icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
