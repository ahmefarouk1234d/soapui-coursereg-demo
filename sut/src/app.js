// CourseReg API: a small course-registration system used as the
// System Under Test (SUT) for the SoapUI demo.
//   REST API : http://localhost:3000/api/...
//   SOAP API : http://localhost:3000/soap/fees   (WSDL at /soap/fees?wsdl)

const express = require('express');
const fs = require('fs');
const path = require('path');
const soap = require('soap');
const { COURSES_SEED, validateStudent, creditLimit, nextState } = require('./rules');
const { feeService } = require('./feeService');

const PORT = Number(process.env.PORT) || 3000;
const ACTIVE = ['PENDING', 'APPROVED', 'WAITLISTED'];

let db;
function reset() {
  db = {
    students: new Map(),
    courses: new Map(COURSES_SEED.map((c) => [c.code, { ...c }])),
    registrations: new Map(),
    nextStudentId: 1,
    nextRegistrationId: 1,
  };
}
reset();

const app = express();
app.use(express.json());

// Return 400 instead of an HTML page when the JSON body is malformed.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'INVALID_JSON', message: 'Body is not valid JSON' });
  return next(err);
});

function creditsUsed(studentId) {
  let total = 0;
  for (const r of db.registrations.values()) {
    if (r.studentId === studentId && ACTIVE.includes(r.status)) total += db.courses.get(r.courseCode).credits;
  }
  return total;
}

function seatsTaken(courseCode) {
  let n = 0;
  for (const r of db.registrations.values()) {
    if (r.courseCode === courseCode && (r.status === 'PENDING' || r.status === 'APPROVED')) n += 1;
  }
  return n;
}

function studentView(s) {
  return { ...s, creditLimit: creditLimit(s.gpa), creditsUsed: creditsUsed(s.id) };
}

// ---------- housekeeping ----------
app.get('/api/health', (req, res) => res.json({ status: 'UP' }));

// Test hook: wipe all data so every SoapUI test case starts clean.
app.post('/api/reset', (req, res) => {
  reset();
  res.json({ status: 'RESET' });
});

// ---------- courses ----------
app.get('/api/courses', (req, res) => {
  res.json([...db.courses.values()].map((c) => ({ ...c, seatsTaken: seatsTaken(c.code) })));
});

app.get('/api/courses/:code', (req, res) => {
  const c = db.courses.get(req.params.code);
  if (!c) return res.status(404).json({ error: 'COURSE_NOT_FOUND' });
  return res.json({ ...c, seatsTaken: seatsTaken(c.code) });
});

// ---------- students ----------
app.post('/api/students', (req, res) => {
  const problem = validateStudent(req.body);
  if (problem) return res.status(400).json({ error: 'VALIDATION_ERROR', ...problem });

  const b = req.body;
  for (const s of db.students.values()) {
    if (s.email.toLowerCase() === b.email.toLowerCase()) return res.status(409).json({ error: 'EMAIL_TAKEN', field: 'email' });
  }
  const student = {
    id: db.nextStudentId++,
    name: b.name.trim(),
    email: b.email,
    age: b.age,
    gpa: b.gpa,
    completedCourses: b.completedCourses || [],
  };
  db.students.set(student.id, student);
  return res.status(201).json(studentView(student));
});

app.get('/api/students/:id', (req, res) => {
  const s = db.students.get(Number(req.params.id));
  if (!s) return res.status(404).json({ error: 'STUDENT_NOT_FOUND' });
  return res.json(studentView(s));
});

// ---------- registrations ----------
// Decision table for POST /api/registrations
//               R1    R2    R3       R4
// Prereq met?   N     Y     Y        Y
// Within limit? -     N     Y        Y
// Seat free?    -     -     Y        N
// Result        422   422   201      201
//               PRE   CRED  PENDING  WAITLISTED
app.post('/api/registrations', (req, res) => {
  const { studentId, courseCode } = req.body || {};
  const student = db.students.get(Number(studentId));
  if (!student) return res.status(404).json({ error: 'STUDENT_NOT_FOUND' });
  const course = db.courses.get(courseCode);
  if (!course) return res.status(404).json({ error: 'COURSE_NOT_FOUND' });

  for (const r of db.registrations.values()) {
    if (r.studentId === student.id && r.courseCode === course.code && ACTIVE.includes(r.status)) {
      return res.status(409).json({ error: 'ALREADY_REGISTERED', registrationId: r.id });
    }
  }

  if (course.prerequisite && !student.completedCourses.includes(course.prerequisite)) {
    return res.status(422).json({ error: 'PREREQUISITE_NOT_MET', prerequisite: course.prerequisite });
  }
  const limit = creditLimit(student.gpa);
  if (creditsUsed(student.id) + course.credits > limit) {
    return res.status(422).json({ error: 'CREDIT_LIMIT_EXCEEDED', creditLimit: limit, creditsUsed: creditsUsed(student.id) });
  }
  const status = seatsTaken(course.code) < course.capacity ? 'PENDING' : 'WAITLISTED';
  const reg = { id: db.nextRegistrationId++, studentId: student.id, courseCode: course.code, status, createdAt: new Date().toISOString() };
  db.registrations.set(reg.id, reg);
  return res.status(201).json(reg);
});

app.get('/api/registrations/:id', (req, res) => {
  const r = db.registrations.get(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'REGISTRATION_NOT_FOUND' });
  return res.json(r);
});

// State transitions: approve | reject | drop
app.post('/api/registrations/:id/:event(approve|reject|drop)', (req, res) => {
  const r = db.registrations.get(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'REGISTRATION_NOT_FOUND' });
  const to = nextState(r.status, req.params.event);
  if (!to) return res.status(409).json({ error: 'INVALID_TRANSITION', from: r.status, event: req.params.event });

  const freedSeat = (r.status === 'PENDING' || r.status === 'APPROVED') && to === 'DROPPED';
  r.status = to;
  if (freedSeat) {
    // First student on the waitlist moves up to PENDING.
    const waiting = [...db.registrations.values()]
      .filter((x) => x.courseCode === r.courseCode && x.status === 'WAITLISTED')
      .sort((a, b) => a.id - b.id)[0];
    if (waiting) waiting.status = 'PENDING';
  }
  return res.json(r);
});

app.use((req, res) => res.status(404).json({ error: 'NOT_FOUND', path: req.path }));

// ---------- start REST + SOAP ----------
const wsdl = fs.readFileSync(path.join(__dirname, '..', 'wsdl', 'FeeService.wsdl'), 'utf8');
const server = app.listen(PORT, () => {
  soap.listen(server, '/soap/fees', feeService, wsdl);
  console.log(`CourseReg API running:  REST http://localhost:${PORT}/api   SOAP http://localhost:${PORT}/soap/fees?wsdl`);
});
