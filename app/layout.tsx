import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DealDive — AI Diligence Agent for Investors",
  description:
    "Voice-first, governed AI diligence agent. Live web research, firm memory, hash-chained audit log, model-neutral.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-neutral-950 text-neutral-100 antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
