"use client";

import { useEffect, useState } from "react";
import AuthGate, { CardSkeleton } from "./AuthGate";
import AccountHome from "./AccountHome";
import MasterApp from "./MasterApp";
import { supabase } from "../lib/supabaseClient";
import * as db from "../lib/db";

// 첫 화면의 로그인 부분: 로그인 전엔 로그인 카드, 로그인 뒤엔 역할에 따라 관리자 화면 / 내 정보 화면.
export default function LoginHome() {
  return (
    <AuthGate>
      <Router />
    </AuthGate>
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

  // 역할을 확인하는 동안에도 같은 크기의 자리를 잡아 둬서 아래 내용이 밀리지 않게 한다
  if (who === undefined) return <CardSkeleton />;
  if (who.kind === "master") return <MasterApp />;
  return <AccountHome who={who} />;
}
