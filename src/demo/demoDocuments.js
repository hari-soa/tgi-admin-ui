import {
  buildReportCardsPdfBase64,
  buildTranscriptsPdfBase64,
  formatNumber,
} from "./demoPdf";
import { DEMO_ACADEMIC_YEAR, DEMO_STUDENTS, getActiveDemoStudentsOfClass } from "./demoPeople";
import { DEMO_EXAM_SEQUENCE } from "./demoAcademics";
import { EXAM_GRADE_FIELDS, buildDemoResults } from "./demoStudentRecords";

const ROMAN_NUMERALS = {
  FIRST_TRIMESTER: "I",
  SECOND_TRIMESTER: "II",
  THIRD_TRIMESTER: "III",
};
const EXAM_TITLES = {
  SEMI_TRIMESTER: { long: "SEMI-TRIMESTRIEL", short: "SEMI-TRIM" },
  TRIMESTER: { long: "TRIMESTRIEL", short: "TRIM" },
};
const RESULT_ID_PREFIX = "demo-result-";

const roundToTwoDecimals = (value) => Math.round(value * 100) / 100;

const sum = (values) => values.reduce((total, value) => total + value, 0);

const toFileName = (segments) =>
  `${segments
    .map((segment) => segment.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))
    .map((segment) => segment.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase())
    .join("_")}.pdf`;

const summarizeExam = (subjects, field) => {
  const totalGrade = roundToTwoDecimals(sum(subjects.map((subject) => subject[field])));
  const totalCoefficients = sum(subjects.map((subject) => subject.coefficient));
  return {
    totalGrade,
    totalCoefficients,
    average: roundToTwoDecimals(totalGrade / totalCoefficients),
  };
};

const buildReportCard = (student, field) => {
  const [result] = buildDemoResults(student.id);
  return {
    student,
    ...summarizeExam(result.subjects, field),
    rows: result.subjects.map((subject) => ({
      subjectName: subject.subjectName,
      coefficient: subject.coefficient,
      grade: subject[field],
    })),
  };
};

const rankReportCards = (reportCards) =>
  reportCards.map((reportCard) => ({
    ...reportCard,
    rank: 1 + reportCards.filter((other) => other.average > reportCard.average).length,
  }));

const buildTranscript = (student) => {
  const [result] = buildDemoResults(student.id);
  const columns = DEMO_EXAM_SEQUENCE.map((exam, index) => {
    const field = EXAM_GRADE_FIELDS[index];
    const title = `${EXAM_TITLES[exam.examType].short} ${ROMAN_NUMERALS[exam.term]}`;
    const isGraded = result.subjects[0][field] !== null;
    if (!isGraded) return { title, total: "", average: "" };

    const summary = summarizeExam(result.subjects, field);
    return {
      title,
      total: formatNumber(summary.totalGrade),
      average: `${formatNumber(summary.average)}/20`,
    };
  });
  const hasEveryExam = columns.every((column) => column.average !== "");

  return {
    student,
    classGroup: result.classGroup,
    academicYear: result.academicYear,
    columns,
    rows: result.subjects.map((subject) => ({
      subjectName: subject.subjectName,
      coefficient: subject.coefficient,
      grades: EXAM_GRADE_FIELDS.map((field) =>
        subject[field] === null ? "" : formatNumber(subject[field]),
      ),
    })),
    totalCoefficients: result.totalCoefficients,
    overallAverage: hasEveryExam ? `${formatNumber(result.overallAverage)}/20` : "…/20",
    decision: hasEveryExam ? result.decision : "PENDING",
  };
};

export const buildClassReportCards = async (classGroup, { term, examType }) => {
  const examIndex = DEMO_EXAM_SEQUENCE.findIndex(
    (exam) => exam.term === term && exam.examType === examType,
  );
  const examTitle = `${EXAM_TITLES[examType].long} ${ROMAN_NUMERALS[term]}`;
  const students = getActiveDemoStudentsOfClass(classGroup);
  const reportCards = rankReportCards(
    students.map((student) => buildReportCard(student, EXAM_GRADE_FIELDS[examIndex])),
  );

  return {
    fileName: toFileName(["bulletins", classGroup, examTitle, DEMO_ACADEMIC_YEAR]),
    pdfBase64: await buildReportCardsPdfBase64({ classGroup, examTitle, reportCards }),
    documentCount: reportCards.length,
  };
};

export const buildClassTranscripts = async (classGroup) => {
  const transcripts = getActiveDemoStudentsOfClass(classGroup).map(buildTranscript);

  return {
    fileName: toFileName(["releves", classGroup, DEMO_ACADEMIC_YEAR]),
    pdfBase64: await buildTranscriptsPdfBase64(transcripts),
    documentCount: transcripts.length,
  };
};

export const buildStudentTranscript = async (resultId) => {
  const studentId = resultId.replace(RESULT_ID_PREFIX, "");
  const student = DEMO_STUDENTS.find((candidate) => candidate.id === studentId);

  return {
    fileName: toFileName(["releve", student.lastName, student.firstName, DEMO_ACADEMIC_YEAR]),
    pdfBase64: await buildTranscriptsPdfBase64([buildTranscript(student)]),
    documentCount: 1,
  };
};
