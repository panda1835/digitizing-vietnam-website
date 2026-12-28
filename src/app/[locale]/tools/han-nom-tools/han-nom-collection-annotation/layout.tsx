import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Han-Nom Collection Annotation Editor | Digitizing Việt Nam",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
