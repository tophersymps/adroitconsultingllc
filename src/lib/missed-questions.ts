import { parseQuizName, resolveQuizByName, type QuizAttemptRow, type QuizQuestion } from "@/lib/quiz";

export interface MissedQuestionItem {
  id: string;
  quizName: string;
  sourceLabel: string;
  questionIndex: number;
  question: QuizQuestion;
}

function formatSourceLabel(quizName: string, fallbackTitle?: string): string {
  if (fallbackTitle) return fallbackTitle;
  const parsed = parseQuizName(quizName);
  if (!parsed) return "Course Quiz";
  switch (parsed.tier) {
    case "check":
      return `Knowledge Check ${parsed.id}`;
    case "exam":
      return "Certification Practice Exam";
    case "lesson":
      return `Lesson Quiz (${parsed.id})`;
    default:
      return "Course Quiz";
  }
}

export function buildMissedQuestionDrill(
  series: string,
  attemptRows: QuizAttemptRow[],
): MissedQuestionItem[] {
  const latestByKey = new Map<string, QuizAttemptRow>();

  for (const row of attemptRows) {
    if (
      !row ||
      typeof row.quiz_name !== "string" ||
      typeof row.question_index !== "number" ||
      typeof row.is_correct !== "boolean"
    ) {
      continue;
    }
    if (
      row.quiz_name !== series &&
      !row.quiz_name.startsWith(`${series}:`)
    ) {
      continue;
    }
    const key = `${row.quiz_name}::${row.question_index}`;
    latestByKey.set(key, row);
  }

  const missed: MissedQuestionItem[] = [];
  const quizCache = new Map<string, ReturnType<typeof resolveQuizByName>>();

  for (const [key, row] of latestByKey) {
    if (row.is_correct) continue;
    let quiz = quizCache.get(row.quiz_name);
    if (quiz === undefined) {
      quiz = resolveQuizByName(row.quiz_name);
      quizCache.set(row.quiz_name, quiz);
    }
    const q = quiz?.questions[row.question_index];
    if (!q) continue;

    missed.push({
      id: key,
      quizName: row.quiz_name,
      sourceLabel: formatSourceLabel(row.quiz_name, quiz?.title),
      questionIndex: row.question_index,
      question: q,
    });
  }

  return missed;
}
