// Business rules for the CourseReg API.
// These are the rules the SoapUI tests check. Two defects are planted on purpose
// (marked "PLANTED DEFECT") so the demo can show failing tests.

const COURSES_SEED = [
  { code: 'CS101', title: 'Intro to Programming', credits: 3, capacity: 30, prerequisite: null },
  { code: 'CS201', title: 'Data Structures', credits: 3, capacity: 30, prerequisite: 'CS101' },
  { code: 'SE301', title: 'Software Testing', credits: 3, capacity: 1, prerequisite: 'CS201' },
  { code: 'SE302', title: 'Software Architecture', credits: 4, capacity: 25, prerequisite: 'CS201' },
  { code: 'MA101', title: 'Calculus I', credits: 4, capacity: 40, prerequisite: null },
  { code: 'PR499', title: 'Graduation Project', credits: 6, capacity: 20, prerequisite: null },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Validate a new student. Returns null when valid, or { field, message }.
//   name   : 2..50 characters after trimming
//   email  : looks like an email address
//   age    : whole number, 16..60 inclusive
//   gpa    : number, 0.00..4.00 inclusive
function validateStudent(body) {
  const b = body || {};
  if (typeof b.name !== 'string') return { field: 'name', message: 'name is required' };
  const name = b.name.trim();
  if (name.length < 2 || name.length > 50) return { field: 'name', message: 'name must be 2-50 characters' };

  if (typeof b.email !== 'string' || !EMAIL_RE.test(b.email)) return { field: 'email', message: 'email is invalid' };

  if (typeof b.age !== 'number' || !Number.isInteger(b.age)) return { field: 'age', message: 'age must be a whole number' };
  if (b.age < 16 || b.age > 60) return { field: 'age', message: 'age must be between 16 and 60' };

  if (typeof b.gpa !== 'number' || Number.isNaN(b.gpa)) return { field: 'gpa', message: 'gpa must be a number' };
  if (b.gpa < 0 || b.gpa > 4) return { field: 'gpa', message: 'gpa must be between 0.00 and 4.00' };

  if (b.completedCourses !== undefined && !Array.isArray(b.completedCourses)) {
    return { field: 'completedCourses', message: 'completedCourses must be an array of course codes' };
  }
  return null;
}

// Maximum credit hours per term, by GPA (specification):
//   GPA <  2.00          -> 12  (academic probation)
//   2.00 <= GPA < 3.00   -> 18
//   GPA >= 3.00          -> 21
function creditLimit(gpa) {
  if (gpa < 2.0) return 12;
  // PLANTED DEFECT #1 (boundary): the spec says GPA >= 3.00 gets 21 hours,
  // but the code uses ">" so a student with exactly 3.00 only gets 18.
  if (gpa > 3.0) return 21;
  return 18;
}

// Registration state machine.
//   PENDING    --approve--> APPROVED
//   PENDING    --reject---> REJECTED   (final)
//   PENDING    --drop-----> DROPPED    (final)
//   APPROVED   --drop-----> DROPPED    (final)
//   WAITLISTED --drop-----> DROPPED    (final)
//   WAITLISTED --(seat frees up)--> PENDING   (automatic)
// Any other event is an invalid transition (HTTP 409).
const TRANSITIONS = {
  PENDING: { approve: 'APPROVED', reject: 'REJECTED', drop: 'DROPPED' },
  APPROVED: { drop: 'DROPPED' },
  WAITLISTED: { drop: 'DROPPED' },
  REJECTED: {},
  // PLANTED DEFECT #2 (state): DROPPED should be a final state, but this
  // entry lets a dropped registration be approved again.
  DROPPED: { approve: 'APPROVED' },
};

function nextState(current, event) {
  const row = TRANSITIONS[current] || {};
  return row[event] || null;
}

module.exports = { COURSES_SEED, validateStudent, creditLimit, nextState };
