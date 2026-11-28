import { Download } from "lucide-react";

// 설치 파일은 용량이 커서(약 80MB) 사이트 코드 대신 GitHub 릴리스에 올려 둡니다.
// "latest" 주소라 새 버전을 같은 파일 이름으로 올리면 이 링크는 그대로 둬도 됩니다.
const INSTALLER_URL =
  "https://github.com/seo-yong-hyeon/attendance-site/releases/latest/download/ClassMonitor-Setup.exe";

export default function InstallGuide() {
  return (
    <div className="mt-6 rounded-3xl bg-white px-6 py-6 shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">학생 PC 프로그램 (ClassMonitor)</h2>
          <p className="mt-1 text-sm text-slate-500">
            학생 PC 마다 한 번만 설치하면 로그인할 때마다 자동으로 켜집니다. 윈도우 전용입니다.
          </p>
        </div>
        <a
          href={INSTALLER_URL}
          className="flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-indigo-600"
        >
          <Download size={18} /> 설치 파일 받기
          <span className="text-sm font-normal text-indigo-100">약 80MB</span>
        </a>
      </div>

      <ol className="mt-5 grid gap-3 text-sm leading-6 text-slate-600 sm:grid-cols-3">
        <Step n={1} title="연결 코드 받기">
          위 교실에서 <b>연결 코드 → pairing.txt 받기</b> 를 누릅니다.
        </Step>
        <Step n={2} title="같은 폴더에 넣고 실행">
          설치 파일과 pairing.txt 를 USB 같은 폴더에 넣고, 학생 PC 마다 설치 파일을 실행합니다.
          관리자 권한을 물으면 허용합니다.
        </Step>
        <Step n={3} title="보호 창이 뜨면">
          "Windows의 PC 보호" 창이 뜨면 <b>추가 정보 → 실행</b> 을 누릅니다.
        </Step>
      </ol>

      <ul className="mt-4 space-y-1 text-xs leading-5 text-slate-400">
        <li>· 학생 PC 에서 이 페이지를 열어 바로 받아도 됩니다. 이때는 처음 실행할 때 나오는 창에 연결 코드를 붙여넣으세요.</li>
        <li>· 재부팅하면 원래대로 돌아가는 복원 프로그램이 있는 컴퓨터실은 복원을 끈 상태에서 설치하세요.</li>
        <li>· 교사 PC 와 학생 PC 가 같은 컴퓨터실 네트워크에 있어야 화면이 보입니다.</li>
      </ul>
    </div>
  );
}

function Step({ n, title, children }) {
  return (
    <li className="rounded-2xl bg-slate-50 p-4">
      <p className="mb-1 flex items-center gap-2 font-semibold text-slate-800">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">
          {n}
        </span>
        {title}
      </p>
      {children}
    </li>
  );
}
