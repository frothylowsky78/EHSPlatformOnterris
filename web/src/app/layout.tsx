import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Onterris EHS Platform",
  description:
    "Environmental, Health & Safety system of record — incidents, investigations, corrective actions.",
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
