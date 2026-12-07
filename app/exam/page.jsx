import PageHero from "../../components/PageHero";
import ExamApp from "../../components/exam/ExamApp";

export const metadata = {
  title: "수행평가",
  description: "선생님이 알려 준 입장 코드로 들어가 코드 작성 수행평가를 풀고 제출합니다.",
  alternates: { canonical: "/exam" },
  robots: { index: false },
};

export default function ExamPage() {
  return (
    <PageHero emoji="✍️" title="수행평가" subtitle="선생님이 알려 준 입장 코드와 학번·이름을 넣고 들어가세요." tint="violet" width="lg">
      <ExamApp />
    </PageHero>
  );
}
