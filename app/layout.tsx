import type { Metadata } from "next";
import { Caveat, Open_Sans } from "next/font/google";
import "./globals.css";

// Строгий корпоративный шрифт с кириллицей
const font = Open_Sans({
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-main",
});

// Рукописный шрифт для блокнота Brain Dump (с кириллицей)
const hand = Caveat({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "600"],
  variable: "--font-hand",
});

export const metadata: Metadata = {
  title: "AI Tasks — умный список задач",
  description: "Brain Dump и матрица Эйзенхауэра с ИИ",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${font.variable} ${hand.variable}`}>
      <body>
        {children}
      </body>
    </html>
  );
}
