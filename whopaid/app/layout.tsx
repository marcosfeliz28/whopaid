import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "WhoPaidMost.com — pay more than #1 and you're #1",
  description: "A business ranking where the only rule is money. Only 100 spots. Every dollar is public, live.",
  metadataBase: new URL(process.env.SITE_URL || "https://whopaidmost.com"),
  openGraph: { title: "WhoPaidMost.com", description: "Pay more than #1 and you're #1. Only 100 spots.", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script id="x-pixel" strategy="afterInteractive">{`!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');twq('config','rfog9');`}</Script>
      </body>
    </html>
  );
}
