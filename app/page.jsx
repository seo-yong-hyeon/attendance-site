"use client";

import { useEffect, useState } from "react";
import AuthGate from "../components/AuthGate";
import PageHero from "../components/PageHero";
import AccountHome from "../components/AccountHome";
import MasterApp from "../components/MasterApp";
import SchoolInfo from "../components/schoolinfo/SchoolInfo";
import { supabase } from "../lib/supabaseClient";
import * as db from "../lib/db";

// 첫 화면 = 로그인. 학생은 학번, 선생님·관리자는 아이디로 들어옵니다.
export default function Page() {
  return (
    <PageHero emoji="🔑" title="로그인" subtitle="학생은 학번으로, 선생님은 아이디로 로그인합니다." tint="blue">
      <AuthGate>
        <Router />
      </AuthGate>
      {/* 로그인 여부와 상관없이 보이는 오늘의 급식·시간표 */}
      <SchoolInfo />
    </PageHero>
  );
}

function Router() {
  const [who, setWho] = useState(undefined);

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      try {
        const profile = await db.getMyProfile();
        if (profile?.role === "master") return setWho({ kind: "master" });
        if (profile?.role === "teacher") return setWho({ kind: "teacher", profile, email: user?.email });

        const student = await db.getMyStudent();
        if (student) return setWho({ kind: "student", student });

        // 역할이 없는 계정 (예전에 이메일로 만든 선생님 계정)
        setWho({ kind: "teacher", profile: null, email: user?.email });
      } catch {
        setWho({ kind: "teacher", profile: null, email: user?.email });
      }
    })();
  }, []);

  if (who === undefined) return <div className="py-16 text-center text-sm text-slate-500">불러오는 중…</div>;
  if (who.kind === "master") return <MasterApp />;
  return <AccountHome who={who} />;
}
