import type { Metadata } from "next";
import { Cinzel, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

const notoSansThai = Noto_Sans_Thai({
  variable: "--font-noto-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Chronicles of the Obsidian Fog — AI Lite D&D",
  description:
    "AI-Driven Dark Fantasy Lite D&D Single-Player Tabletop RPG powered by Gemini 2.5 Flash",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      className={`${cinzel.variable} ${notoSansThai.variable} h-full dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0b0a0f] text-[#e7e1d5] antialiased selection:bg-amber-500/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
