import PageHero from "../../components/PageHero";
import NotesApp from "../../components/notes/NotesApp";

export const metadata = {
  title: "공유 메모",
  description: "선생님이 올린 코드와 수업 자료 파일을 학생이 로그인 없이 보고 복사하고 내려받는 공유 메모입니다.",
  alternates: { canonical: "/notes" },
};

export default function NotesPage() {
  return (
    <PageHero
      emoji="📝"
      title="공유 메모"
      subtitle="선생님이 올린 코드와 메모를 로그인 없이 보고 복사합니다."
      tint="amber"
      width="xl"
    >
      <NotesApp />
    </PageHero>
  );
}
