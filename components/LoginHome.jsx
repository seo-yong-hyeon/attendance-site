"use client";

import { useEffect, useState } from "react";
import AuthGate, { CardSkeleton } from "./AuthGate";
import AccountHome from "./AccountHome";
import MasterApp from "./MasterApp";
import { supabase } from "../lib/supabaseClient";
import * as db from "../lib/db";
import { readCache, writeCache } from "../lib/cache";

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
      // 로그인 정보는 브라우저에 저장된 것을 씁니다 (getUser 는 매번 서버에 다시 물어봐서 느림).
      // 실제 자료는 DB 의 RLS 가 로그인한 본인 것만 돌려주므로 안전합니다.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;
      // 지난번에 확인한 내 역할·정보가 있으면 먼저 보여 주고, 아래에서 새로 확인해 바꿉니다.
      const key = `user:who:${user?.id}`;
      const cached = user && readCache(key, { local: true });
      if (cached) setWho(cached);
      const done = (next) => {
        setWho(next);
        if (user) writeCache(key, next, { local: true });
      };
      try {
        // 역할과 학생 정보를 차례로 묻지 않고 동시에 묻습니다.
        const [profile, student] = await Promise.all([
          db.getMyProfile(user?.id),
          db.getMyStudent().catch(() => null),
        ]);
        if (profile?.role === "master") return done({ kind: "master" });
        if (profile?.role === "teacher") return done({ kind: "teacher", profile, email: user?.email });

        if (student) return done({ kind: "student", student });

        // 역할이 없는 계정 (예전에 이메일로 만든 선생님 계정)
        done({ kind: "teacher", profile: null, email: user?.email });
      } catch {
        // 확인하지 못했으면 지난번 정보를 그대로 둡니다
        if (!cached) setWho({ kind: "teacher", profile: null, email: user?.email });
      }
    })();
  }, []);

  // 역할을 확인하는 동안에도 같은 크기의 자리를 잡아 둬서 아래 내용이 밀리지 않게 한다
  if (who === undefined) return <CardSkeleton />;
  if (who.kind === "master") return <MasterApp />;
  return <AccountHome who={who} />;
}
