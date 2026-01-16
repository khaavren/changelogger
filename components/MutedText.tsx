import type { ReactNode } from "react";

export default function MutedText({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
