import PageHero from "../../components/PageHero";
import CodingFrame from "../../components/CodingFrame";

export const metadata = {
  title: "실습 코딩 - 세연중학교",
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
