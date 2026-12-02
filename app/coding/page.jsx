import PageHero from "../../components/PageHero";
import CodingFrame from "../../components/CodingFrame";

export const metadata = {
  title: "실습 코딩",
  description: "브라우저에서 바로 Python 과 C 코드를 쓰고 실행해 보는 실습 코딩 도구입니다. 설치 없이 수업 시간에 바로 쓸 수 있습니다.",
  alternates: { canonical: "/coding" },
};

export default function CodingPage() {
  return (
    <PageHero
      emoji="💻"
      title="실습 코딩"
      subtitle="Python 과 C 를 브라우저에서 바로 실행해 보세요."
      tint="pink"
      width="lg"
    >
      <CodingFrame />
    </PageHero>
  );
}
