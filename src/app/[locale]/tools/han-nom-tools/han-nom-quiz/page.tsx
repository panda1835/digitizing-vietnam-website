import type { Metadata } from "next";
import HanNomQuizClient from "./HanNomQuizClient";

function getQuizTitle(locale: string) {
  return locale === "vi" ? "Trắc Nghiệm Hán Nôm" : "Han Nom Quiz";
}

export function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Metadata {
  return { title: `${getQuizTitle(locale)} | Digitizing Việt Nam` };
}

export default function HanNomQuizPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">
        {getQuizTitle(locale)}
      </h1>
      <p className="mb-8 text-gray-600">
        {locale === "vi"
          ? "Kiểm tra khả năng đọc chữ Hán Nôm của bạn bằng cách dịch các câu từ Lục Vân Tiên, Truyện Kiều, Thơ Hồ Xuân Hương và Quốc Âm Thi Tập sang Quốc ngữ."
          : "Test your Han Nom reading skills by translating sentences from Luc Van Tien, Truyen Kieu, Ho Xuan Huong Poems, and Nguyen Trai Quoc Am Thi Tap to modern Vietnamese."}
      </p>
      <HanNomQuizClient locale={locale} />
    </div>
  );
}
