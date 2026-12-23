import type { Metadata } from "next";
import CorpusViewer from "@/app/[locale]/research/han-nom/search-database/_components/CorpusViewer";
import { getWorkBySlug } from "../_data/corpus";

export async function generateMetadata({
    params: { locale, slug },
}: {
    params: { locale: string; slug: string };
}): Promise<Metadata> {
    const work = await getWorkBySlug(slug);
    const title =
        work?.title ??
        (locale === "vi" ? "Cơ sở dữ liệu Hán Nôm" : "Hán-Nôm Corpus Database");

    return { title: `${title} | Digitizing Việt Nam` };
}

export default async function CorpusWorkPage({
    params: { locale, slug }
}: {
    params: { locale: string; slug: string }
}) {
    return (
        <main className="min-h-screen bg-branding-gray/5">
            <CorpusViewer />
        </main>
    );
}
