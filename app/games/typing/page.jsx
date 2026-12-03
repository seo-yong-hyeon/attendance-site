import PageHero from "../../../components/PageHero";
import TypingGame from "../../../components/games/typing/TypingGame";

export const metadata = {
  title: "코딩 타자연습",
  description: "Python·C 코드를 직접 쳐 보는 코딩 타자연습. 기호 연습, 한 줄 코드, 코드 한 편, 60초 도전.",
  alternates: { canonical: "/games/typing" },
};

export default function TypingPage() {
  return (
    <PageHero emoji="⌨️" title="코딩 타자연습" subtitle="코드를 직접 쳐 보며 기호와 들여쓰기에 익숙해집니다." tint="violet" width="xl">
      <TypingGame />
    </PageHero>
  );
}
