import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Showing Day Planner",
  description:
    "Plan GTA property showings and open houses with 7-day weather forecasts and deterministic slot recommendations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
