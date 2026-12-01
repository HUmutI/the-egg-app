import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { InkDefs } from "@/components/ink-defs";
import { AskLauncher } from "@/components/ask-launcher";
import "./globals.css";

const description =
  "Where egg-club builders ship. Submit projects, log the build, show up Sunday.";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.the-egg.club"),
  title: "The Egg — app",
  description,
  icons: {
    icon: [
      { url: "/icon-egg.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "The Egg",
    title: "The Egg — Pitch it. Ship it.",
    description,
    url: "/",
    images: [{ url: "/og.jpg", width: 1200, height: 685, alt: "The Egg" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "The Egg — Pitch it. Ship it.",
    description,
    images: ["/og.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#fdf3d7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,300..900,0..100,0..1;1,9..144,300..900,0..100,0..1&family=Reenie+Beanie&family=Instrument+Sans:wght@400..700&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <InkDefs />
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: "#1f1722",
              colorPrimaryForeground: "#fdf8ef",
              colorBackground: "#fdf8ef",
              colorForeground: "#1f1722",
              colorMutedForeground: "rgba(31, 23, 34, 0.64)",
              colorInput: "#fdf3d7",
              colorInputForeground: "#1f1722",
              colorNeutral: "#1f1722",
              borderRadius: "0.75rem",
              fontFamily: "'Instrument Sans', ui-sans-serif, system-ui, sans-serif",
            },
          }}
        >
          {children}
          {/* the agent, bottom right, once it has a key (lib/agent) */}
          {process.env.ANTHROPIC_API_KEY && <AskLauncher />}
        </ClerkProvider>
      </body>
    </html>
  );
}