import type { Metadata } from "next";
import { Barlow_Semi_Condensed, Inter } from "next/font/google";
import "./globals.css";

const kop = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-kop" });
const tekst = Inter({ subsets: ["latin"], variable: "--font-tekst" });

export const metadata: Metadata = {
  title: "Milieuregels metaal",
  description: "Welke milieuregels gelden voor mijn metaalbedrijf? Vergunning, melding, maatregelen en komende EU-regels.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className={`${kop.variable} ${tekst.variable}`}>
      <body>{children}</body>
    </html>
  );
}
