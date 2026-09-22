import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WhoPaidMost.com — pay more than #1 and you're #1",
  description: "A business ranking where the only rule is money. Only 10 spots. Every dollar is public.",
  metadataBase: new URL(process.env.SITE_URL || "https://whopaidmost.com"),
  openGraph: { title: "WhoPaidMost.com", description: "Pay more than #1 and you're #1. Only 10 spots.", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
