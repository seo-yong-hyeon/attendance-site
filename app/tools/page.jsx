import { redirect } from "next/navigation";

// 예전 주소(/tools?tab=...)로 들어오면 새 탭 페이지로 보냅니다.
export default async function ToolsPage({ searchParams }) {
  const { tab } = await searchParams;
  redirect(tab === "placement" ? "/placement" : "/coding");
}
