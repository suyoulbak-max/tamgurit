// 탐구 클래스: published posts arranged as ordered courses. lessons are post slugs in reading order;
// every published post should belong to exactly one course (tools/build-static.cjs warns otherwise).
// icon is a PNG under assets/images/classes/ (generated with codex $imagegen, transparent background).
window.SiteData = window.SiteData || {};
window.SiteData.classGroups = [
  { slug: "writing", name: "보고서 쓰기", description: "주제를 좁히는 일부터 서론·본론·결론, 한계 분석과 자기 점검까지 탐구보고서 자체를 쓰는 순서를 다룹니다." },
  { slug: "record", name: "세특과 면접", description: "보고서를 학생부 기록과 대입 면접 답변으로 옮길 때 지켜야 할 원칙과 연습 방법을 다룹니다." },
  { slug: "admission", name: "과목 선택과 대입", description: "고교학점제 과목 구조와 2028 대입 문서를 직접 읽고, 과목 선택 이유를 세우는 방법을 다룹니다." },
  { slug: "track", name: "계열별 탐구", description: "희망 계열의 실제 탐구 예시를 따라가며 교과 개념을 질문·측정·해석으로 바꾸는 방법을 다룹니다." }
];
window.SiteData.classes = [
  {
    slug: "first-research-report", group: "writing", level: "입문", icon: "first-research-report.png",
    title: "탐구보고서 처음 쓰기", short: "주제 고르기부터 자기 점검까지",
    summary: "탐구보고서를 한 번도 끝까지 써 본 적 없는 학생을 위한 첫 코스입니다. 주제를 좁히고, 형식을 갖추고, 서론을 마지막에 쓰고, 스스로 고칠 곳을 찾는 순서로 읽습니다.",
    intro: [
      "처음 쓰는 보고서가 막히는 이유는 대개 주제가 너무 크거나, 무엇을 어떤 순서로 써야 하는지 모르기 때문입니다. 이 코스는 수업 개념에서 작은 질문 하나를 고르고, 형식 여섯 요소에 맞춰 본론과 결론을 먼저 쓴 뒤 서론으로 돌아오는 순서를 따릅니다.",
      "마지막 두 편은 빈칸 양식과 자기 점검 기준입니다. 학교가 지정한 양식이 있다면 그 양식이 우선이며, 이 사이트의 점검표는 대학의 공식 평가표가 아니라 고쳐 쓸 곳을 찾는 도구입니다."
    ],
    threeLines: ["수업에서 배운 개념 하나를 출발점으로 질문을 좁힙니다.", "본론과 결론을 먼저 쓰고 서론은 마지막에 요약으로 씁니다.", "제출 전 질문·방법·근거·한계 네 항목으로 스스로 고칩니다."],
    lessons: ["research-report-first-time-writing-guide", "grade-1-research-report-start", "research-topic-50-track-matching-guide", "write-introduction-after-conclusion", "inquiry-report-template-free-download", "research-report-evaluation-rubric"],
    apply: "지금 쓰고 있는 보고서가 있다면 1편의 여섯 요소에 맞춰 빈 곳부터 표시하세요. 주제가 아직 없다면 2편과 3편으로 질문을 하나 고른 뒤 1편으로 돌아오면 됩니다. 모든 글을 다 읽은 뒤에 쓰기 시작할 필요는 없습니다.",
    faq: [
      { q: "주제 예시 50선에서 그대로 골라도 되나요?", a: "출발점으로는 괜찮지만 그대로 제출하기보다 자신의 수업 개념과 자료 조건에 맞게 범위를 좁혀야 합니다. 3편은 키워드를 고른 뒤 구체화하는 세 단계를 함께 안내합니다." },
      { q: "서론을 정말 마지막에 써야 하나요?", a: "작성 순서의 권장일 뿐 규칙은 아닙니다. 다만 본론과 결론이 정해진 뒤에 쓴 서론은 실제 내용과 어긋날 일이 적어 고쳐 쓰는 시간이 줄어듭니다." },
      { q: "자기 점검 루브릭 점수가 높으면 좋은 평가를 받나요?", a: "아닙니다. 이 루브릭은 사이트 자체 기준으로, 보고서에서 근거가 부족한 문장을 찾기 위한 도구입니다. 실제 평가는 학교와 담당 교사의 기준을 따릅니다." }
    ]
  },
  {
    slug: "deeper-analysis-writing", group: "writing", level: "중급", icon: "deeper-analysis-writing.png",
    title: "심화 서술과 한계 분석", short: "교과 개념에서 심화 이론, 오차와 반론까지",
    summary: "보고서를 한 편 써 본 학생이 다음 단계로 넘어가는 코스입니다. 선택과목에서 질문을 찾고, 교과 개념을 심화 이론과 잇고, 오차·한계·반론을 숨기지 않고 분석하는 서술법을 다룹니다.",
    intro: [
      "고2 이후의 보고서는 '무엇을 조사했는가'보다 '왜 그 방법을 골랐고 결과를 어디까지 믿을 수 있는가'를 보여 줘야 설득력이 생깁니다. 이 코스는 교과서 개념에서 심화 이론으로 올라가는 연결 고리를 만들고, 그 과정에서 생긴 오차와 한계를 분석의 일부로 쓰는 방법을 순서대로 다룹니다.",
      "마지막 편의 계열별 루브릭은 대학 공식 기준이 아니라 사이트 자체 점검 기준입니다. 자신의 보고서가 방법론과 한계 분석에서 어디가 비어 있는지 확인하는 용도로 쓰세요."
    ],
    threeLines: ["선택과목을 고른 이유와 그 과목에서 생긴 질문을 연결합니다.", "교과 개념을 도구로 삼아 심화 이론까지 한 단계씩 올라갑니다.", "오차와 한계, 예상 반론을 결론의 신뢰도를 설명하는 근거로 씁니다."],
    lessons: ["grade-2-subject-based-report", "textbook-to-advanced-inquiry-build-up-writing", "subject-basics-to-advanced-theory-linking-guide", "science-limit-analysis-guide", "track-specific-error-analysis-critical-thinking", "policy-limit-analysis-defense-logic", "grade-2-3-track-evaluation-rubric"],
    apply: "이미 제출한 보고서의 결론 문단을 꺼내 '이 결과를 어디까지 믿을 수 있는가'를 한 문장으로 적어 보세요. 그 문장이 비어 있다면 4~6편에서 자신의 계열에 맞는 한계 분석 방식을 고르면 됩니다.",
    faq: [
      { q: "심화 이론은 대학 교재 수준이어야 하나요?", a: "아닙니다. 교과 개념으로 설명할 수 없는 지점을 정확히 짚고, 그 지점을 설명하는 이론 하나를 이해한 만큼만 쓰는 편이 면접에서도 안전합니다." },
      { q: "실험 결과가 예상과 달랐는데 실패한 보고서인가요?", a: "예상과 다른 결과를 원인 후보와 함께 분석하면 오히려 탐구 과정이 잘 드러납니다. 4편과 5편이 오차를 쓰는 방법을 다룹니다." },
      { q: "인문사회 계열도 한계 분석이 필요한가요?", a: "필요합니다. 정책이나 자료 해석에도 적용 범위와 반례가 있습니다. 6편은 정책 탐구에서 한계를 밝히고 반론에 답하는 구조를 다룹니다." }
    ]
  },
  {
    slug: "reading-inquiry", group: "writing", level: "입문", icon: "reading-inquiry.png",
    title: "독서로 시작하는 탐구", short: "책에서 질문을 찾고 기록하는 법",
    summary: "책 요약에서 멈추지 않고 읽은 부분에서 탐구 질문을 찾는 코스입니다. 연구자 진로, 생명과학, 패션디자인, 수학 도서를 예로 읽을 부분과 첫 질문, 감상문과 보고서 구성을 다룹니다.",
    intro: [
      "독서 활동이 기록에서 힘을 잃는 이유는 줄거리 요약과 감상으로 끝나기 때문입니다. 이 코스의 네 편은 모두 확인 가능한 도서를 골라, 어느 부분을 읽고 어떤 질문을 남기며 그것을 작은 산출물로 어떻게 이어 갈지를 보여 줍니다.",
      "같은 제목의 책도 판본마다 역자와 쪽수가 다릅니다. 실제로 읽은 판의 서지와 장·쪽을 기록하고, 읽지 않은 부분을 읽은 것처럼 쓰지 않는 것이 이 코스의 기본 원칙입니다. 책 목록은 추천도서 메뉴에서 따로 모아 볼 수 있습니다."
    ],
    threeLines: ["책 전체가 아니라 질문이 생긴 장과 쪽을 기록합니다.", "읽은 내용을 스케치·비교표·계산 같은 작은 산출물로 옮깁니다.", "실제로 읽고 한 일만 감상문과 보고서에 남깁니다."],
    lessons: ["researcher-career-reading-three-books-reflection", "grade-1-biology-reading-three-books-inquiry", "grade-1-fashion-design-reading-three-books-inquiry", "common-math2-reading-geometry-sets-logic-inquiry"],
    apply: "읽고 있는 책이 있다면 질문이 생긴 쪽 번호와 그 질문을 한 줄로 적는 것부터 시작하세요. 1편의 감상문 네 문단 구조는 계열과 상관없이 쓸 수 있고, 2~4편은 계열별로 질문을 산출물로 옮기는 예시입니다.",
    faq: [
      { q: "추천도서를 꼭 읽어야 하나요?", a: "아닙니다. 코스의 책은 방법을 보여 주기 위한 예시입니다. 학교 수업이나 관심 분야와 연결되는 다른 책에도 같은 방법을 적용할 수 있습니다." },
      { q: "책을 끝까지 읽지 못했는데 써도 되나요?", a: "읽은 범위를 밝히고 그 부분에서 생긴 질문만 다루면 됩니다. 읽지 않은 부분을 읽은 것처럼 쓰면 면접에서 확인 질문에 답하기 어렵습니다." },
      { q: "독서 감상문과 탐구보고서는 무엇이 다른가요?", a: "감상문은 읽으며 바뀐 생각을 정리하고, 보고서는 책에서 얻은 질문을 자료나 계산으로 확인합니다. 4편은 책에서 출발해 계산 탐구로 넘어가는 예시입니다." }
    ]
  },
  {
    slug: "student-record-connection", group: "record", level: "입문", icon: "student-record-connection.png",
    title: "세특으로 연결하기", short: "기재 원칙부터 3개년 설계까지",
    summary: "탐구보고서와 교과세특의 관계를 정확히 이해하는 코스입니다. 기재요령이 허용하는 것과 제한하는 것, 교사가 관찰할 수 있도록 과정을 남기는 법, 학기말 점검과 3개년 설계를 순서대로 다룹니다.",
    intro: [
      "보고서를 제출했다고 해서 그 내용이 세특에 그대로 기록되지는 않습니다. 세특은 담당 교사가 수업에서 관찰한 사실을 학교 기준에 따라 쓰는 기록이고, 소논문 실적처럼 기재가 제한되는 항목도 있습니다. 이 코스는 그 원칙부터 확인하고 시작합니다.",
      "학생이 할 수 있는 일은 질문·자료·수정 과정을 수업 안에서 보여 주고, 사실 메모를 정리해 두는 것입니다. 이 코스는 완성된 세특 문장을 대신 쓰지 않으며, 기록은 언제나 교사와 학교의 판단에 따릅니다."
    ],
    threeLines: ["탐구보고서와 소논문의 차이, 기재 제한부터 확인합니다.", "교사가 관찰할 수 있도록 질문·과정·수정 흔적을 수업에서 남깁니다.", "학기말에는 제목·과정·결론을 학생부 흐름으로 점검합니다."],
    lessons: ["research-report-vs-thesis-record-performance-assessment", "student-record-natural-connection", "student-record-course-selection-consistency-specificity", "semester-record-final-check-research-report", "2028-student-record-four-step-three-year-interview-strategy"],
    apply: "이번 학기 과목 하나를 골라 2편의 사실 메모 양식으로 '무엇을 질문했고, 무엇을 확인했고, 무엇을 고쳤는지'를 세 줄로 적어 보세요. 학기말이 가까우면 4편의 5분 점검부터 해도 됩니다.",
    faq: [
      { q: "보고서를 내면 세특에 꼭 적히나요?", a: "아닙니다. 세특은 교사가 수업 중 관찰한 내용을 학교 기준에 따라 기록합니다. 보고서는 그 관찰의 근거가 될 수 있을 뿐, 기록을 보장하지 않습니다." },
      { q: "소논문을 써도 되나요?", a: "작성 자체를 막는 것은 아니지만 학생부 기재는 제한됩니다. 1편에서 2026학년도 기재요령의 제한과 예외 과목을 확인하세요." },
      { q: "세특 문장을 직접 써서 선생님께 드려도 되나요?", a: "완성된 문장을 대신 쓰기보다 활동 사실과 과정을 정리한 메모를 전달하는 것이 원칙에 맞습니다. 최종 기록은 교사의 판단입니다." }
    ]
  },
  {
    slug: "record-based-interview", group: "record", level: "중급", icon: "record-based-interview.png",
    title: "학생부 기반 면접 대비", short: "활동 복기부터 꼬리질문 대응까지",
    summary: "학생부에 적힌 활동을 자신의 말로 설명하는 연습 코스입니다. 활동 복기, 예상 질문 준비, 꼬리질문 점검, 탐침질문 대응, 계열별 확인 포인트를 순서대로 다룹니다.",
    intro: [
      "서류 기반 면접에서는 외운 답보다 근거를 찾아 설명하는 힘이 드러납니다. 이 코스는 먼저 세특·창체·공동체 활동을 동기·과정·결과·성찰로 복기하고, 그 복기를 바탕으로 예상 질문과 꼬리질문에 답하는 연습으로 넘어갑니다.",
      "면접 방식과 반영 비율은 대학과 전형마다 다릅니다. 제시문 면접이나 면접이 없는 전형도 있으므로, 연습 전에 지원 전형의 모집요강을 먼저 확인하세요."
    ],
    threeLines: ["활동마다 동기·과정·결과·성찰을 한 장으로 복기합니다.", "답변마다 근거의 위치와 본인 역할, 한계를 붙여 둡니다.", "모르는 질문에는 확인할 근거와 수정 방향으로 답합니다."],
    lessons: ["document-based-interview-preparation-guide", "document-based-interview-questions", "interview-follow-up-checklist", "student-record-interview-probing-question-guide", "grade-3-interview-ready-report", "track-evaluation-cases-interview-checkpoints", "undeclared-major-math-record-interview-preparation"],
    apply: "학생부에서 가장 길게 적힌 활동 하나를 골라 1편의 복기표를 채우고, 3편의 점검표로 '이 주장에 반대 질문이 오면 무엇으로 답할지'를 적어 보세요. 한 활동을 끝까지 해 본 뒤 다른 활동으로 넓히는 편이 효율적입니다.",
    faq: [
      { q: "예상 질문 답변을 외워 가면 안 되나요?", a: "문장을 외우면 꼬리질문에서 흔들리기 쉽습니다. 답의 뼈대와 근거 위치를 기억하고 말은 그때 만드는 연습이 더 안전합니다." },
      { q: "공동 활동에서 제 역할이 작았는데 어떻게 답하나요?", a: "맡은 부분과 함께한 부분을 구분해 사실대로 말하는 것이 좋습니다. 2편이 공동 역할과 실제 수행을 나눠 답하는 방법을 다룹니다." },
      { q: "질문에 답을 모르면 어떻게 하나요?", a: "모른다고 인정하고, 무엇을 확인하면 답할 수 있는지와 지금 아는 범위를 말하는 방법이 있습니다. 7편이 기억나지 않을 때의 대응을 다룹니다." }
    ]
  },
  {
    slug: "credit-system-course-selection", group: "admission", level: "입문", icon: "credit-system-course-selection.png",
    title: "고교학점제와 과목 선택", short: "고교 선택부터 대학 문서 대조까지",
    summary: "예비고1부터 고2까지 과목 선택을 앞둔 학생과 학부모를 위한 코스입니다. 2028 대입 변화, 선택과목의 종류와 평가 방식, 대학이 공개한 권장과목 문서를 직접 찾아 대조하는 순서로 읽습니다.",
    intro: [
      "과목 선택은 소문이나 '유리한 과목' 목록이 아니라 학교 교육과정 편성표와 지원하려는 대학의 공식 문서에서 출발해야 합니다. 이 코스는 2028 대입의 공통 변화를 확인한 뒤, 학교 편성표를 읽는 법과 대학 문서에서 권장과목·필수조건을 구분하는 법을 실습합니다.",
      "제도와 대학별 기준은 학년도마다 바뀔 수 있습니다. 각 글에 적힌 확인일과 출처를 보고, 최종 결정 전에는 학교 공지와 대학 입학처의 최신 자료를 다시 확인하세요."
    ],
    threeLines: ["2028 대입의 공통 변화와 대학별 전형을 나눠 확인합니다.", "학교 편성표에서 과목의 대상·시기·학점·평가 방식을 읽습니다.", "지원 대학의 원문 문서로 권장과목과 필수조건을 구분합니다."],
    lessons: ["high-school-selection-2028-admission-guide", "2028-admission-changes-csat-school-record-guide", "high-school-credit-system-elective-subject-guide", "career-elective-subject-types-assessment-guide", "2028-university-subject-requirements-document-check", "medical-nursing-elective-subjects-2028-source-check", "business-education-psychology-arts-elective-subjects-2028"],
    apply: "학교 교육과정 편성표를 옆에 두고 3편을 읽으면서 내년에 고를 수 있는 과목에 표시하세요. 희망 학과가 있다면 5편의 방법으로 해당 대학 문서를 찾고, 6·7편은 계열별로 같은 작업을 해 본 예시로 활용하면 됩니다.",
    faq: [
      { q: "권장과목을 듣지 않으면 지원할 수 없나요?", a: "권장과 필수는 다릅니다. 대부분의 권장과목은 지원 자격이 아니지만, 대학과 모집단위에 따라 조건이 다르므로 5편의 방법으로 원문을 확인해야 합니다." },
      { q: "학교에 원하는 과목이 개설되지 않으면 어떻게 하나요?", a: "공동교육과정이나 온라인 과목 등 학교가 안내하는 경로를 먼저 확인하세요. 6편은 미개설 과목을 대학이 어떻게 안내하는지 원문으로 보여 줍니다." },
      { q: "진로가 아직 정해지지 않았는데 과목을 어떻게 고르나요?", a: "3편의 상담 질문으로 관심 분야 두세 개에 공통으로 쓰이는 과목부터 고르는 방법이 있습니다. 진로가 바뀌어도 선택 이유를 설명할 수 있으면 됩니다." }
    ]
  },
  {
    slug: "bio-health-inquiry", group: "track", level: "중급", icon: "bio-health-inquiry.png",
    title: "의생명·보건 계열 탐구", short: "생명 현상을 측정 가능한 질문으로",
    summary: "의생명·보건·식품 계열을 희망하는 학생을 위한 코스입니다. 주제 예시에서 시작해 생명과학 단원 탐구, 동아리 실험의 후속 질문, 공동 탐구와 식품 실험까지 측정·대조·한계를 갖춘 설계를 따라갑니다.",
    intro: [
      "의생명 계열 탐구는 질병이나 치료처럼 큰 주제로 시작하기 쉽지만, 고등학교에서 직접 확인할 수 있는 것은 단원 개념과 학교 실험실 조건 안에 있습니다. 이 코스는 큰 관심사를 측정 가능한 변인과 대조군을 가진 질문으로 좁히는 과정을 예시로 보여 줍니다.",
      "실험 예시는 학교의 안전 기준과 교사 지도 아래에서만 진행해야 하며, 모형 실험의 결과를 실제 인체나 임상 상황으로 바로 일반화하지 않는 것이 이 코스의 공통 원칙입니다."
    ],
    threeLines: ["관심 질병·기술을 단원 개념과 측정 변인으로 좁힙니다.", "대조군·반복·통제 조건을 갖춘 작은 실험으로 확인합니다.", "모형 실험의 결과를 실제 인체로 넘겨 해석하지 않습니다."],
    lessons: ["bio-health-topic-examples", "grade-2-biology-biohealth-research-report", "grade-1-club-dna-catalase-bioethics-two-week-inquiry", "digestion-inquiry-ph-microbes-absorption-zymogens", "dental-baking-acid-model-collaborative-inquiry", "milk-casein-ph-food-engineering"],
    apply: "관심 있는 주제를 한 줄로 적고, 1편을 참고해 그 주제에서 '고등학교 실험실에서 잴 수 있는 것'을 하나 고르세요. 3~6편은 실제로 고른 변인을 대조군과 반복 측정으로 설계하는 예시입니다.",
    faq: [
      { q: "의대 지망이면 꼭 실험 보고서를 써야 하나요?", a: "아닙니다. 자료 분석이나 문헌 탐구도 가능합니다. 중요한 것은 질문과 방법이 맞고 한계를 정직하게 밝히는 것입니다." },
      { q: "실험 결과로 건강 효과를 주장해도 되나요?", a: "모형 실험은 조건이 단순화되어 있어 실제 인체 효과로 일반화하기 어렵습니다. 5편이 모형과 실제 치아 해석의 차이를 다룹니다." },
      { q: "동아리에서 한 실험을 보고서로 이어도 되나요?", a: "가능합니다. 3편은 동아리 실험에서 질문 하나를 골라 2주 안에 보고서로 정리하는 순서를 보여 줍니다." }
    ]
  },
  {
    slug: "engineering-ai-data-inquiry", group: "track", level: "중급", icon: "engineering-ai-data-inquiry.png",
    title: "공학·AI·데이터 계열 탐구", short: "알고리즘 비교부터 데이터 분석 보고서까지",
    summary: "공학·소프트웨어·AI·데이터 계열을 희망하는 학생을 위한 코스입니다. 탐색 알고리즘 비교, AI 윤리, 머신러닝 예시, 3개년 로드맵, 정보·데이터 보고서 서론까지 검증 가능한 계산과 기록을 중심으로 다룹니다.",
    intro: [
      "AI 탐구는 결과 정확도만 보여 주기 쉽지만, 보고서에서 설득력을 만드는 것은 데이터를 어떻게 모으고 나눴는지, 어떤 지표를 왜 골랐는지, 결과를 어디까지 믿을 수 있는지에 대한 설명입니다. 이 코스는 직접 검산할 수 있는 작은 예시로 그 설명을 연습합니다.",
      "예시의 수치는 설명을 위한 가상 자료입니다. 자신의 탐구에서는 실제로 사용한 데이터의 출처와 전처리 과정을 기록하고, 노코드 도구를 썼다면 그 사실과 설정을 함께 남기세요."
    ],
    threeLines: ["두 방법을 같은 조건에서 비교하고 확인 횟수 같은 기준으로 잽니다.", "정확도 하나보다 재현율·정밀도처럼 목적에 맞는 지표를 고릅니다.", "데이터 출처·전처리·한계를 서론과 결론에 분명히 씁니다."],
    lessons: ["engineering-topic-examples", "ai-ethics-research-report", "ai-machine-learning-inquiry-report-examples", "ai-software-textbook-inquiry-three-year-roadmap", "diabetes-machine-learning-follow-up-four-tracks", "information-subject-report-introduction-four-unit-templates", "data-analysis-report-introduction-eda-tfidf"],
    apply: "프로그래밍 경험이 적다면 1편의 탐색 비교처럼 손으로 검산할 수 있는 예시부터 시작하세요. 이미 모델을 만들어 봤다면 3편과 5편으로 지표 선택과 후속 탐구를 점검하고, 보고서를 쓸 때 6·7편의 서론 대본을 활용하면 됩니다.",
    faq: [
      { q: "코딩을 못해도 AI 탐구를 할 수 있나요?", a: "가능합니다. 3편은 노코드 도구로 탐구할 때 남겨야 할 기록을 다룹니다. 도구가 해 준 부분과 본인이 판단한 부분을 구분해 쓰는 것이 중요합니다." },
      { q: "정확도가 높게 나오면 좋은 보고서인가요?", a: "정확도만으로는 부족합니다. 데이터가 한쪽으로 치우쳐 있으면 정확도가 높아도 쓸모없는 모델일 수 있어, 목적에 맞는 지표를 함께 봐야 합니다." },
      { q: "고1 탐구를 고2·고3까지 이어 가야 하나요?", a: "의무는 아니지만 4편과 5편처럼 앞선 탐구의 한계를 다음 질문으로 삼으면 학년 간 흐름을 설명하기 쉬워집니다." }
    ]
  },
  {
    slug: "science-math-inquiry", group: "track", level: "중급", icon: "science-math-inquiry.png",
    title: "자연과학·수학 실험 탐구", short: "모델과 실측을 비교하는 법",
    summary: "물리·화학·생명과학·수학을 실험과 계산으로 연결하는 코스입니다. 수학 주제를 좁히는 법에서 시작해 과목별 측정 예시, 직선 모델과 역행렬, 전자기 유도, 화학 반응의 후속 탐구, 역학 실험까지 다룹니다.",
    intro: [
      "자연과학·수학 탐구의 핵심은 수식이나 모델로 예측한 값과 실제로 잰 값을 비교하고, 그 차이를 설명하는 데 있습니다. 이 코스의 예시는 모두 고등학교 교과 개념과 학교 실험실 조건 안에서 모델을 세우고 측정하고 오차를 해석하는 흐름을 따릅니다.",
      "예시의 측정값은 계산 과정을 보여 주기 위한 가상 자료입니다. 실제 실험은 학교 안전 기준과 교사 지도 아래에서 진행하고, 자신의 측정값과 반복 횟수를 그대로 기록하세요."
    ],
    threeLines: ["교과 개념 하나로 설명할 수 있는 현상을 고릅니다.", "모델이 예측한 값과 직접 잰 값을 같은 표에 놓고 비교합니다.", "차이가 생긴 원인을 측정·조건·모델의 한계로 나눠 설명합니다."],
    lessons: ["math-research-question-guide", "science-subject-inquiry-report-examples-physics-chemistry-biology", "charles-law-linear-equation-inquiry", "inverse-matrix-linear-system-inquiry-guide", "integrated-science-electromagnetic-induction-regenerative-braking", "iodine-clock-temperature-starch-follow-up-inquiry", "mechanics-and-energy-chemistry-major-experiment-topics"],
    apply: "이번 학기 수학이나 과학 단원에서 그래프나 식으로 나타낼 수 있는 현상을 하나 고르고, 2편의 과목별 예시에서 비슷한 측정 방법을 찾아보세요. 3~7편은 그 측정을 모델과 비교하고 후속 질문으로 넘기는 예시입니다.",
    faq: [
      { q: "실험 장비가 부족한 학교에서도 할 수 있나요?", a: "2편은 스마트폰 센서처럼 구하기 쉬운 도구를 쓰는 예시를 포함합니다. 장비보다 변인 통제와 반복 측정이 더 중요합니다." },
      { q: "수학 탐구도 실험이 필요한가요?", a: "꼭 그렇지는 않습니다. 1편과 4편처럼 개념이 실제 상황을 어떻게 설명하는지 계산으로 확인하는 탐구도 충분히 가능합니다." },
      { q: "결과가 이론값과 많이 다르면 어떻게 쓰나요?", a: "차이를 숨기지 말고 원인 후보를 나눠 검토하세요. 6편은 예상과 다른 관찰을 후속 탐구 질문으로 바꾸는 방법을 다룹니다." }
    ]
  },
  {
    slug: "humanities-social-inquiry", group: "track", level: "중급", icon: "humanities-social-inquiry.png",
    title: "인문·사회·상경 계열 탐구", short: "자료와 관점으로 사회 문제 읽기",
    summary: "인문·사회·법·행정·경제 계열을 희망하는 학생을 위한 코스입니다. 주제 예시, 정책의 양면성, 문학·영어 원문 자료, 한국사 사료, 사회 조사 방법, 계열 간 관점 비교와 진로 변경까지 다룹니다.",
    intro: [
      "인문사회 탐구는 의견을 쓰는 글로 오해받기 쉽지만, 설득력은 어떤 자료를 어떤 기준으로 읽었는지에서 나옵니다. 이 코스는 사료·원문·통계·정책 문서처럼 확인 가능한 자료에서 출발해, 같은 문제를 서로 다른 관점과 기준으로 비교하는 연습을 합니다.",
      "정책이나 역사 해석에는 하나의 정답이 없는 경우가 많습니다. 찬반을 나누는 데서 멈추지 않고 판단 기준과 그 기준의 한계를 함께 밝히는 것이 이 코스의 공통 원칙입니다."
    ],
    threeLines: ["주장보다 먼저 어떤 자료를 어떤 기준으로 읽을지 정합니다.", "같은 문제를 둘 이상의 관점이나 학문 분야로 비교합니다.", "판단 기준과 자료의 한계를 결론에 함께 씁니다."],
    lessons: ["humanities-social-topic-examples", "social-policy-two-sides-report", "korean-literature-career-report", "english-source-based-report", "grade-1-korean-history-business-accounting-inquiry", "grade-1-korean-history-before-liberation-four-inquiry-topics", "grade-3-social-culture-four-track-inquiry-guide", "law-police-administration-inquiry-rights-safety", "politics-to-economics-career-change-inquiry-topics",
      "grade-1-integrated-social2-biotechnology-inquiry"],
    apply: "관심 있는 사회 문제를 하나 고르고, 2편처럼 효과와 부작용을 비교할 기준 두세 개를 먼저 정하세요. 자료 종류에 따라 문학·영어는 3·4편, 역사는 5·6편, 조사 방법은 7편을 참고하면 됩니다.",
    faq: [
      { q: "인문사회 보고서에도 자료 출처가 꼭 필요한가요?", a: "필요합니다. 의견만으로는 근거를 확인할 수 없습니다. 공식 통계·사료·원문처럼 다시 찾아볼 수 있는 자료를 쓰고 출처를 밝혀야 합니다." },
      { q: "설문조사를 직접 해도 되나요?", a: "가능하지만 표본과 질문 문항의 한계를 밝혀야 합니다. 7편이 사회 조사에서 표본과 해석의 한계를 점검하는 방법을 다룹니다." },
      { q: "진로가 바뀌면 이전 탐구는 쓸모없어지나요?", a: "아닙니다. 9편은 이전 기록에서 이어지는 관심과 새로 생긴 질문을 연결해 설명하는 방법을 다룹니다." }
    ]
  }
];
