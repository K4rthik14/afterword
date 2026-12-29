import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/source-serif-4/standard.css";
import "@fontsource-variable/source-serif-4/standard-italic.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Afterword — Your reading journal",
  description:
    "Say what stayed with you. A multilingual voice journal for your books.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
