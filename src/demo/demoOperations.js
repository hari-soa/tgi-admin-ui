import { DEMO_READ_ONLY_MESSAGE } from "./demoConfig";
import {
  buildClassReportCards,
  buildClassTranscripts,
  buildStudentTranscript,
} from "./demoDocuments";
import {
  DEMO_ADMIN,
  DEMO_STAFF,
  DEMO_USERS,
} from "./demoPeople";
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_CLASS_OVERVIEWS,
  DEMO_GRADE_SESSIONS,
  DEMO_SUBJECTS,
  buildDemoAttendanceCards,
} from "./demoAcademics";
import {
  buildDemoHistory,
  buildDemoRemarks,
  buildDemoResults,
} from "./demoStudentRecords";

const DEMO_READ_OPERATIONS = {
  getAuthenticatedUser: () => ({ user: DEMO_ADMIN }),
  listUsers: () => ({ users: DEMO_USERS }),
  listStaff: () => ({ users: DEMO_STAFF }),
  listSubjects: () => ({ subjects: DEMO_SUBJECTS }),
  listAnnouncements: () => ({ announcements: DEMO_ANNOUNCEMENTS }),
  listGradeSessions: () => ({ sessions: DEMO_GRADE_SESSIONS }),
  listResultExports: () => ({ classes: DEMO_CLASS_OVERVIEWS }),
  getDailyAttendance: ({ query }) => ({
    cards: buildDemoAttendanceCards(query.day, query.date),
  }),
  getStudentHistory: ({ pathParams }) => ({
    records: buildDemoHistory(pathParams.studentId),
  }),
  getStudentRemarks: ({ pathParams }) => ({
    remarks: buildDemoRemarks(pathParams.studentId),
  }),
  getStudentResults: ({ pathParams }) => ({
    results: buildDemoResults(pathParams.studentId),
  }),
  exportResultPdf: ({ pathParams }) => buildStudentTranscript(pathParams.id),
  previewClassExamReportCards: ({ pathParams, query }) =>
    buildClassReportCards(pathParams.classGroup, query),
  previewClassAnnualTranscripts: ({ pathParams }) =>
    buildClassTranscripts(pathParams.classGroup),
};

export const runDemoOperation = (operationId, request) => {
  const readOperation = DEMO_READ_OPERATIONS[operationId];

  if (!readOperation) {
    throw new Error(DEMO_READ_ONLY_MESSAGE);
  }
  return readOperation(request);
};
