// 코딩 타자연습 문제. 들여쓰기는 공백 4칸으로 씁니다 (Enter 를 치면 자동으로 채워짐).
// 새 문제는 각 배열에 문자열을 하나 더 넣으면 됩니다.

export const LANGS = {
  python: { label: "Python" },
  c: { label: "C" },
};

export const MODES = {
  symbols: { label: "기호 연습", emoji: "🔣", desc: "괄호·따옴표·연산자처럼 코딩에서 자주 쓰는 기호만 집중 연습" },
  lines: { label: "한 줄 코드", emoji: "📏", desc: "자주 쓰는 짧은 코드 10줄. 줄 끝에서 Enter" },
  program: { label: "코드 한 편", emoji: "📜", desc: "5~15줄짜리 짧은 프로그램 전체. 들여쓰기는 Enter 로 자동" },
  timed: { label: "60초 도전", emoji: "⏱️", desc: "1분 동안 한 줄 코드를 최대한 많이. 기록 경쟁용" },
};

// 기호 연습 단계. 앞 단계부터 차례로 하고, 정확도 90% 이상이면 통과.
// keys: 이 단계에서 나오는 글자들 (마지막 단계는 언어별 코드 조각을 쓴다)
export const SYMBOL_STAGES = [
  { title: "괄호", keys: "()[]{}", tip: "여는 괄호와 닫는 괄호는 바로 옆 키입니다" },
  { title: "끝맺음·구분", keys: ";:,.'\"", tip: "; 와 : 는 같은 키, Shift 로 바꿉니다" },
  { title: "계산 기호", keys: "=+-*/%", tip: "+ 와 * 는 Shift 와 함께" },
  { title: "비교·논리", keys: "<>!=&|", tip: "< > 는 쉼표·마침표 키에 Shift" },
  { title: "특수 기호", keys: "#_\\^~@$?", tip: "\\ 는 Enter 위쪽 (원화 ₩ 표시일 수 있음)" },
  { title: "코드 조각", keys: null, tip: "실제 코드에 나오는 기호 묶음" },
];

// 기호 연습 마지막 단계(코드 조각): 언어마다 자주 쓰는 기호 묶음.
export const SYMBOLS = {
  python: ["()", "[]", "{}", "''", '""', ":", "=", "==", "!=", "<=", ">=", "+=", "-=", "#", "_", "%", "**", "//", ",", ".", "->", "[:]", "()::", "f''"],
  c: ["()", "[]", "{}", ";", '""', "''", "==", "!=", "<=", ">=", "++", "--", "+=", "&&", "||", "&", "*", "#", "%d", "\\n", "->", "<>", "/*", "*/", "//"],
};

export const LINES = {
  python: [
    'print("Hello, World!")',
    'name = input("Name: ")',
    "for i in range(10):",
    "while count < 5:",
    "if score >= 90:",
    'elif score >= 80:',
    "numbers = [1, 2, 3, 4, 5]",
    "total = sum(numbers)",
    "def add(a, b):",
    "return a + b",
    'print(f"Total: {total}")',
    "age = int(input())",
    "result = x ** 2 + 3 * x",
    'scores = {"kim": 90, "lee": 85}',
    "for key, value in scores.items():",
    "squares = [n * n for n in range(5)]",
  ],
  c: [
    "#include <stdio.h>",
    "int main(void) {",
    'printf("Hello, World!\\n");',
    "return 0;",
    "int a = 10, b = 20;",
    'scanf("%d", &n);',
    "for (int i = 0; i < 10; i++) {",
    "while (count < 5) {",
    "if (score >= 90) {",
    "} else if (score >= 80) {",
    "int arr[5] = {1, 2, 3, 4, 5};",
    "sum += arr[i];",
    'printf("%d + %d = %d\\n", a, b, a + b);',
    "double avg = (double)sum / n;",
    "char name[20];",
    "int add(int x, int y) {",
  ],
};

export const PROGRAMS = {
  python: [
    {
      title: "구구단 2단",
      code: `for i in range(1, 10):
    print(f"2 x {i} = {2 * i}")`,
    },
    {
      title: "1부터 100까지 합",
      code: `total = 0
for n in range(1, 101):
    total += n
print("Total:", total)`,
    },
    {
      title: "짝수 홀수 판별",
      code: `num = int(input("Number: "))
if num % 2 == 0:
    print("Even")
else:
    print("Odd")`,
    },
    {
      title: "가장 큰 수 찾기",
      code: `numbers = [37, 12, 85, 64, 9]
biggest = numbers[0]
for n in numbers:
    if n > biggest:
        biggest = n
print("Biggest:", biggest)`,
    },
    {
      title: "별 삼각형",
      code: `height = 5
for i in range(1, height + 1):
    print("*" * i)`,
    },
    {
      title: "평균 구하는 함수",
      code: `def average(scores):
    return sum(scores) / len(scores)

result = average([90, 75, 88])
print(f"Average: {result:.1f}")`,
    },
    {
      title: "카운트다운",
      code: `count = 5
while count > 0:
    print(count)
    count -= 1
print("Launch!")`,
    },
    {
      title: "성적 등급",
      code: `score = int(input("Score: "))
if score >= 90:
    grade = "A"
elif score >= 80:
    grade = "B"
elif score >= 70:
    grade = "C"
else:
    grade = "D"
print("Grade:", grade)`,
    },
    {
      title: "단어 개수 세기",
      code: `text = "apple banana apple cherry"
counts = {}
for word in text.split():
    counts[word] = counts.get(word, 0) + 1
print(counts)`,
    },
    {
      title: "업다운 게임",
      code: `import random

answer = random.randint(1, 100)
guess = 0
while guess != answer:
    guess = int(input("Number: "))
    if guess < answer:
        print("Up!")
    elif guess > answer:
        print("Down!")
print("Correct!")`,
    },
  ],
  c: [
    {
      title: "Hello, World",
      code: `#include <stdio.h>

int main(void) {
    printf("Hello, World!\\n");
    return 0;
}`,
    },
    {
      title: "구구단 2단",
      code: `#include <stdio.h>

int main(void) {
    for (int i = 1; i <= 9; i++) {
        printf("2 x %d = %d\\n", i, 2 * i);
    }
    return 0;
}`,
    },
    {
      title: "1부터 100까지 합",
      code: `#include <stdio.h>

int main(void) {
    int total = 0;
    for (int n = 1; n <= 100; n++) {
        total += n;
    }
    printf("Total: %d\\n", total);
    return 0;
}`,
    },
    {
      title: "짝수 홀수 판별",
      code: `#include <stdio.h>

int main(void) {
    int num;
    scanf("%d", &num);
    if (num % 2 == 0) {
        printf("Even\\n");
    } else {
        printf("Odd\\n");
    }
    return 0;
}`,
    },
    {
      title: "가장 큰 수 찾기",
      code: `#include <stdio.h>

int main(void) {
    int numbers[5] = {37, 12, 85, 64, 9};
    int biggest = numbers[0];
    for (int i = 1; i < 5; i++) {
        if (numbers[i] > biggest) {
            biggest = numbers[i];
        }
    }
    printf("Biggest: %d\\n", biggest);
    return 0;
}`,
    },
    {
      title: "별 삼각형",
      code: `#include <stdio.h>

int main(void) {
    for (int i = 1; i <= 5; i++) {
        for (int j = 0; j < i; j++) {
            printf("*");
        }
        printf("\\n");
    }
    return 0;
}`,
    },
    {
      title: "두 수를 더하는 함수",
      code: `#include <stdio.h>

int add(int a, int b) {
    return a + b;
}

int main(void) {
    printf("%d\\n", add(3, 4));
    return 0;
}`,
    },
    {
      title: "평균 구하기",
      code: `#include <stdio.h>

int main(void) {
    int scores[3] = {90, 75, 88};
    int sum = 0;
    for (int i = 0; i < 3; i++) {
        sum += scores[i];
    }
    printf("Average: %.1f\\n", sum / 3.0);
    return 0;
}`,
    },
    {
      title: "카운트다운",
      code: `#include <stdio.h>

int main(void) {
    int count = 5;
    while (count > 0) {
        printf("%d\\n", count);
        count--;
    }
    printf("Launch!\\n");
    return 0;
}`,
    },
  ],
};
