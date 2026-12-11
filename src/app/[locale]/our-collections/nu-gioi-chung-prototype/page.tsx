// PROTOTYPE, throwaway: vsc-extraction-pipelines issue "What the reading page looks and behaves like".
// Three variants of the Nữ Giới Chung reader on a throwaway route, switchable via ?variant=.
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import Prototype from "./Prototype";

export const metadata = { title: "PROTOTYPE – Nữ Giới Chung", robots: { index: false } };

export default function Page({ params: { locale } }: { params: { locale: string } }) {
  if (process.env.NODE_ENV === "production") notFound();
  setRequestLocale(locale);
  return (
    <Suspense>
      <Prototype />
    </Suspense>
  );
}
