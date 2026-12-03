import { ImageResponse } from "next/og";
import { BrandMark } from "../lib/brandMark";

// 휴대폰 "홈 화면에 추가" 아이콘 (아이폰은 모서리를 알아서 둥글게 자르므로 네모로 둡니다)
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<BrandMark size={180} radius={0} />, size);
}
