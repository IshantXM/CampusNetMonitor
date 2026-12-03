import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Campus Net Monitor | Campus Infrastructure",
  description: "Staff incident reporting and hostel maintenance workspace.",
  icons: { icon: "/brand-icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
