import type { Metadata, Viewport } from "next";
import { Geologica, Golos_Text } from "next/font/google";
import "./globals.css";

const geologica = Geologica({ subsets: ["cyrillic", "latin"], variable: "--font-geologica" });
const golos = Golos_Text({ subsets: ["cyrillic", "latin"], variable: "--font-golos" });

export const metadata: Metadata = {
  title: "AURA Detail & Wash — автомойка на Чиланзаре",
  description: "Мойка, химчистка и полировка в Ташкенте. Три бокса, каждый день с 8:00 до 21:00. Онлайн-запись на точное время.",
};
export const viewport: Viewport = { themeColor: "#121517", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${geologica.variable} ${golos.variable}`}>
      <body>{children}</body>
    </html>
  );
}
