import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FedRegs AI — OSHA",
  description:
    "Ask natural-language questions about OSHA workplace safety regulations (29 CFR Chapter XVII) and get answers grounded in the actual regulation text with section citations.",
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
