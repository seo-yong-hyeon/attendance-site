import PageHero from "../../components/PageHero";
import PlacementApp from "../../components/placement/PlacementApp";

export const metadata = {
  title: "반편성 - 세연중학교",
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
