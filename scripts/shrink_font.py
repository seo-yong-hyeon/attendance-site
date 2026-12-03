# nuclass_font.js(한글 글꼴 2개를 base64 로 담은 파일)를 반편성 PDF 에 필요한 만큼만 남겨 줄인다.
#  1) 가변 글꼴(굵기 축)을 보통(400)/굵게(700) 고정 굵기로 굳힌다 → 축 정보가 빠지며 크게 줄어듦
#  2) 한글 완성형 11,172자 + 한글 자모 + 영문·숫자·기호만 남긴다 (학생 이름은 어떤 한글이든 올 수 있음)
# 사용: python shrink_font.py <원본 nuclass_font.js> <새 파일>
import base64, io, re, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

src, dst = sys.argv[1], sys.argv[2]
text = open(src, encoding="utf-8").read()

def extract(name):
    m = re.search(r'window\.%s\s*=\s*"([^"]+)"' % name, text)
    return base64.b64decode(m.group(1))

UNICODES = (
    list(range(0x20, 0x7F))        # 영문·숫자·기호
    + list(range(0xA0, 0x100))     # 라틴 확장(외국인 학생 이름 일부)
    + list(range(0x2010, 0x2070))  # 따옴표·줄표·… 등 일반 문장부호
    + list(range(0x2190, 0x2200))  # 화살표 (→ ⇔)
    + list(range(0x3000, 0x3040))  # 한중일 문장부호 (· 「」 등)
    + list(range(0x3130, 0x3190))  # 한글 호환 자모 (ㄱ ㅏ)
    + list(range(0xAC00, 0xD7A4))  # 한글 완성형 11,172자
    + [0x00B7, 0x25CB, 0x25CF, 0x2022]  # · ○ ● •
)

def shrink(raw, weight):
    font = TTFont(io.BytesIO(raw))
    info = {"tables_before": len(font.keys())}
    if "fvar" in font:
        axes = {a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in font["fvar"].axes}
        info["axes"] = axes
        w = max(axes["wght"][0], min(axes["wght"][2], weight)) if "wght" in axes else None
        font = instancer.instantiateVariableFont(font, {"wght": w} if w else {}, inplace=False)
    opts = subset.Options()
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False  # PDF 에서는 힌팅을 쓰지 않음
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=UNICODES)
    sub.subset(font)
    out = io.BytesIO()
    font.save(out)
    data = out.getvalue()
    info["bytes"] = (len(raw), len(data))
    return data, info

regular, ri = shrink(extract("NUCLASS_FONT_BASE64"), 400)
bold, bi = shrink(extract("NUCLASS_FONT_BOLD_BASE64"), 700)
print("regular", ri)
print("bold", bi)

with open(dst, "w", encoding="utf-8") as f:
    f.write("// 반편성 PDF 용 한글 글꼴 (Noto Sans KR 보통·굵게). 한글 완성형·영문·기호만 남겨 줄였습니다.\n")
    f.write("// 원본에서 다시 만들기: 이 파일을 만든 shrink_font.py 참고 (README 반편성 항목).\n")
    f.write('window.NUCLASS_FONT_BASE64 = "%s";\n' % base64.b64encode(regular).decode())
    f.write('window.NUCLASS_FONT_BOLD_BASE64 = "%s";\n' % base64.b64encode(bold).decode())
print("written", dst)
