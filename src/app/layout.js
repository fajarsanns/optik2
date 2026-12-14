import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata = {
  title: "KEJORA OPTIK — Katalog Frame & 3D Virtual Try-On",
  description:
    "Kejora Optik menghadirkan fitting kacamata presisi dengan 3D Virtual Try-On dan AI Face Landmark Tracking.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${inter.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full bg-[#F4F7FB] text-[#102A43] selection:bg-[#244F78]/15 selection:text-[#244F78]">
        {children}
      </body>
    </html>
  );
}
