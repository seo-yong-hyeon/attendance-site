import PageHero from "../../components/PageHero";
import MonitorApp from "../../components/monitor/MonitorApp";
import InstallGuide from "../../components/monitor/InstallGuide";

export const metadata = {
  title: "화면 모니터",
  description: "컴퓨터실 학생 PC 화면을 한눈에 보고, 잠그고, 메시지를 보내는 선생님용 화면 모니터입니다.",
  alternates: { canonical: "/monitor" },
};

export default function MonitorPage() {
  return (
    <PageHero
      emoji="🖥️"
      title="화면 모니터"
      subtitle="컴퓨터실 학생 PC 화면을 한눈에 보고, 잠그고, 메시지를 보냅니다."
      tint="green"
      width="full"
    >
      <MonitorApp />
      <InstallGuide />
    </PageHero>
  );
}
