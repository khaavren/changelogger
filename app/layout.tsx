import "../styles/globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "site-changelog",
  description: "Track website changes over time.",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header>
          <nav>
            <a className="brand" href="/projects">
              site-changelog
            </a>
            <span className="badge">App Router + Prisma</span>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
