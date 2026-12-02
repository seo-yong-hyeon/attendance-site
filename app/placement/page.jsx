import PageHero from "../../components/PageHero";
import PlacementApp from "../../components/placement/PlacementApp";

export const metadata = {
  title: "반편성",
  description: "나이스 자료를 올려 성별과 성적을 고르게 나눠 반을 편성하고, 학생을 바꾸고, 결과를 엑셀로 내려받는 도구입니다.",
  alternates: { canonical: "/placement" },
};

export default function PlacementPage() {
  return (
    <PageHero
      emoji="🗂️"
      title="반편성"
      subtitle="나이스 자료를 올려 반을 보고, 학생을 바꾸고, 결과를 내려받습니다."
      tint="violet"
      width="full"
    >
      <PlacementApp />
    </PageHero>
  );
}
