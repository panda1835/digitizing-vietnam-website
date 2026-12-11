import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/routing";
import { merriweather } from "@/fonts/merriweather";
import { READER_SLUG } from "../_data/collection";

const sheet =
  "absolute left-1/2 top-0 h-[324px] w-[250px] rounded-[3px] transition-transform duration-300 ease-out motion-reduce:transition-none";

export default function ReaderCard() {
  const t = useTranslations("NuGioiChungReader");
  return (
    <Link
      href={`/our-collections/${READER_SLUG}`}
      className="group relative mb-20 flex min-h-[340px] w-full flex-wrap items-center gap-8 overflow-hidden rounded-3xl bg-branding-gray px-8 py-12 text-branding-black transition-colors duration-300 hover:bg-[#ebe6dc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#85590f] motion-reduce:transition-none md:px-14"
    >
      <div className="relative z-10 flex flex-[1_1_280px] flex-col items-start gap-7">
        <span
          className={`${merriweather.className} text-[40px] font-light leading-[1.05] md:text-[52px]`}
        >
          {t("readNewspaper")}
        </span>
        <span
          aria-hidden
          className="flex h-16 w-16 items-center justify-center rounded-full bg-[#85590f] text-white transition-transform duration-300 group-hover:translate-x-1.5 motion-reduce:transition-none"
        >
          <ArrowRight className="h-6 w-6" strokeWidth={1.75} />
        </span>
      </div>
      <div
        aria-hidden
        className="relative min-h-[260px] flex-[1_1_360px] self-stretch"
      >
        <div
          className={`${sheet} ml-[-150px] -rotate-6 bg-[#e3dccd] shadow-[0_8px_24px_rgb(0_0_0/0.12)] group-hover:-translate-x-2.5 group-hover:-rotate-[8deg]`}
        />
        <div
          className={`${sheet} ml-[-100px] rotate-[4deg] bg-branding-white shadow-[0_8px_24px_rgb(0_0_0/0.12)] group-hover:translate-x-2.5 group-hover:rotate-[5deg]`}
        />
        <Image
          src="/images/nu-gioi-chung/front-page.jpg"
          alt=""
          width={540}
          height={700}
          className={`${sheet} ml-[-125px] object-cover shadow-[0_14px_32px_rgb(0_0_0/0.2)] group-hover:-translate-y-2.5 group-hover:-rotate-1`}
        />
      </div>
    </Link>
  );
}
