import PageHero from "../../../components/PageHero";
import ExamManager from "../../../components/exam/ExamManager";

export const metadata = {
  title: "수행평가 관리",
  robots: { index: false },
};

export default function ExamManagePage() {
  return (
    <PageHero emoji="🗒️" title="수행평가 관리" subtitle="문제를 만들고 입장 코드를 알려 준 뒤, 학생 제출을 확인합니다." tint="violet" width="xl">
      <ExamManager />
    </PageHero>
  );
}
