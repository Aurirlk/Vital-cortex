import { useCallback, useEffect, useRef, useState } from "react";
import type { QuizAnswerInput, QuizExam, QuizQuestionVO, QuizRecord } from "../services/apiContract";
import { healthApi } from "../services/healthApi";
import { action, card, control, Feedback, useLoad } from "./FeatureControls";

function optionsFor(question: QuizQuestionVO): string[] {
  try {
    const options: unknown = JSON.parse(question.options ?? "[]");
    return Array.isArray(options) ? options.map(String) : [];
  } catch { return []; }
}

type Attempt = { exam: QuizExam; questions: QuizQuestionVO[]; record: QuizRecord; deadline: number };

export function QuizPanel() {
  const exams = useLoad(healthApi.getExams);
  const [revision, setRevision] = useState(0);
  const records = useLoad(useCallback(() => healthApi.getQuizRecords(), [revision]));
  const [attempt, setAttempt] = useState<Attempt>();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resultId, setResultId] = useState<number>();
  const [resultQuestionCount, setResultQuestionCount] = useState<number>();
  const submitting = useRef(false);
  const latestAnswers = useRef(answers);
  const question = attempt?.questions[index];

  async function start(id: number) {
    setBusy(true);
    setError("");
    try {
      const exam = await healthApi.getExam(id);
      const questions = await healthApi.getExamQuestions(id);
      if (!questions.length) throw new Error("该试卷暂无题目");
      const record = await healthApi.startExam(id);
      const duration = Math.max(0, exam.durationMinutes * 60);
      setIndex(0);
      setAnswers({});
      latestAnswers.current = {};
      setSeconds(duration);
      setAttempt({ exam, questions, record, deadline: Date.now() + duration * 1000 });
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  const submit = useCallback(async (active: Attempt) => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const input: QuizAnswerInput[] = Object.entries(latestAnswers.current)
      .filter(([, answer]) => answer !== "")
      .map(([questionId, answer]) => ({ questionId: Number(questionId), answer }));
    try {
      await healthApi.submitExam(active.record.id, input);
      setResultId(active.record.id);
      setResultQuestionCount(active.questions.length);
      setAttempt(undefined);
      setRevision((n) => n + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!attempt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) void submit(attempt);
      return left > 0;
    };
    if (!tick()) return;
    const timer = window.setInterval(() => { if (!tick()) window.clearInterval(timer); }, 250);
    return () => window.clearInterval(timer);
  }, [attempt, submit]);

  function saveAnswer(id: number, answer: string) {
    const updated = { ...latestAnswers.current, [id]: answer };
    latestAnswers.current = updated;
    setAnswers(updated);
  }

  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">健康测评</h1>
    <Feedback busy={busy} error={error} />
    {attempt && question ? <section className={`${card} space-y-4`}>
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-semibold">{attempt.exam.title}</h2>
        <p>剩余 {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</p>
      </div>
      <p className="font-medium">{index + 1}/{attempt.questions.length} · {question.title}</p>
      {question.questionType < 3 ? <div className="grid gap-2">
        {optionsFor(question).map((label, i) => {
          const letter = String.fromCharCode(65 + i);
          const selected = (answers[question.id] ?? "").split(",").filter(Boolean);
          return <label className={control} key={i}>
            <input type={question.questionType === 0 ? "radio" : "checkbox"} name={`answer-${question.id}`}
              checked={selected.includes(letter)} disabled={busy || seconds <= 0}
              onChange={() => saveAnswer(question.id, question.questionType === 0 ? letter
                : selected.includes(letter) ? selected.filter((item) => item !== letter).join(",") : [...selected, letter].join(","))} />
            {" "}{letter}. {label}
          </label>;
        })}
      </div> : <textarea className={`${control} w-full`} aria-label="答案" disabled={busy || seconds <= 0}
        value={answers[question.id] ?? ""} onChange={(e) => saveAnswer(question.id, e.target.value)} />}
      <div className="flex flex-wrap gap-2">
        <button className={control} disabled={index === 0 || busy} onClick={() => setIndex(index - 1)}>上一题</button>
        {index + 1 < attempt.questions.length
          ? <button className={control} disabled={busy} onClick={() => setIndex(index + 1)}>下一题</button>
          : <button className={action} disabled={busy} onClick={() => void submit(attempt)}>交卷</button>}
        {seconds === 0 && index + 1 < attempt.questions.length && <button className={action} disabled={busy} onClick={() => void submit(attempt)}>重试交卷</button>}
      </div>
    </section> : <section className={`${card} space-y-3`}>
      <h2 className="font-semibold">可参加的测评</h2>
      <Feedback {...exams} />
      {exams.data?.length === 0 && <p>暂无可参加的测评。</p>}
      {exams.data?.map((exam) => <article className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" key={exam.id}>
        <div><h3>{exam.title}</h3><p className="text-sm text-slate-500">{exam.durationMinutes} 分钟{exam.description && ` · ${exam.description}`}</p></div>
        <button className={action} disabled={busy} onClick={() => void start(exam.id)}>开始答题</button>
      </article>)}
    </section>}
    <section className={`${card} space-y-3`}>
      <h2 className="font-semibold">测评记录</h2>
      <Feedback {...records} />
      {records.data?.length === 0 && <p>暂无测评记录。</p>}
      {records.data?.map((record) => <article key={record.id} className={record.id === resultId ? "rounded-lg bg-sky-50 p-3" : "border-b pb-2"}>
        {exams.data?.find((exam) => exam.id === record.examId)?.title ?? `测评 ${record.examId}`}
        {record.score == null ? " · 暂无评分" : ` · 得分 ${record.score}/${record.totalScore ?? "—"}`}
        {record.correctCount != null && ` · 答对 ${record.correctCount}/${(record.id === resultId ? resultQuestionCount : record.questionCount) ?? "—"}`}
      </article>)}
    </section>
  </div>;
}
