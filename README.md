# SoapUI Demo: Testing the CourseReg API

Demo repository for **Project 12: Learn & Demo a Testing Tool**. Our tool is **SoapUI Open Source** (tested with 5.10.1, the current release, and 5.7.2).

The repository holds:

- **The system under test (SUT):** *CourseReg*, a small course-registration service with a REST API (JSON) and a SOAP API (WSDL).
- **A SoapUI project:** 5 test suites, 13 test cases and 113 assertions. The tests use equivalence partitioning (EP), boundary value analysis (BVA), a decision table and a state diagram.
- **Two planted defects:** the demo has real failures to find, read and fix.
- **Scripts:** they run everything from the command line and turn the results into an HTML report.

> **Team:** Abdullah Emad (231006822), Hanin Maged Gamal (231014560), Mahmoud Ahmed Adel (231014373), Ahmed Farouk (231014395)

---

## Reproduce the demo in under 15 minutes

```bash
git clone https://github.com/ahmefarouk1234d/soapui-coursereg-demo.git
cd soapui-coursereg-demo
```

### 1. Install the prerequisites (about 8 minutes)

| What | Version | Where |
|---|---|---|
| Node.js | 18 or newer | https://nodejs.org |
| SoapUI Open Source | 5.10.1 (any 5.7+ works) | https://www.soapui.org/downloads/soapui/ (choose "SoapUI Open Source") |

The SoapUI installer includes its own Java. You don't need to install Java separately.

### 2. Start the system under test (1 minute)

```bash
cd sut
npm install
npm start
```

You should see:

```
CourseReg API running:  REST http://localhost:3000/api   SOAP http://localhost:3000/soap/fees?wsdl
```

Leave this terminal open. To check it works, open http://localhost:3000/api/courses in a browser.

### 3. Run the tests in the SoapUI GUI (3 minutes)

1. Open SoapUI. You can close the "Stay Tuned" pop-up (**Skip**) and the *Endpoint Explorer*.
2. Click **File > Import Project**, then choose `soapui/CourseReg-soapui-project.xml`.
3. Double-click the **CourseReg** project, open the **TestSuites** tab, then press the green **Run** button.
4. Expected result: suites 1, 3 and 5 are green. Suites 2 and 4 are red. The red suites are the two planted defects (see below).

![Run all results](docs/screenshots/02-run-all-results.png)

### 4. Run the tests from the command line (2 minutes)

**Windows**

```bat
run-tests.bat
```

**macOS / Linux**

```bash
export SOAPUI_HOME="$HOME/SmartBear/SoapUI-5.10.1"   # your SoapUI folder
./run-tests.sh
```

Both scripts call SoapUI's `testrunner` and write JUnit XML into `reports/`. They then build `reports/index.html`, a readable report of what passed and what failed. If SoapUI is installed somewhere else, set `SOAPUI_HOME` first.

Expected summary:

```
Total TestSuites: 5
Total TestCases: 13 (2 failed)
Total Request Assertions: 113
Total Failed Assertions: 3
```

---

## Repository layout

```
.
├── sut/                          System under test (Node.js + Express + node-soap)
│   ├── src/app.js                REST endpoints, decision table, waitlist logic
│   ├── src/rules.js              Validation, credit limit and state machine (2 planted defects)
│   ├── src/feeService.js         SOAP CalculateFee operation
│   └── wsdl/FeeService.wsdl      WSDL contract for the SOAP service
├── soapui/
│   ├── CourseReg-soapui-project.xml   The SoapUI project (open it in SoapUI)
│   └── data/                     CSV test data for the data-driven tests
│       ├── student-validation.csv    20 EP/BVA rows
│       └── credit-limit.csv          8 BVA rows
├── scripts/junit-report.js       Turns SoapUI's JUnit XML into reports/index.html
├── run-tests.bat / run-tests.sh  Command-line runners
└── docs/
    ├── DEMO-SCRIPT.md            Minute-by-minute live demo plan and who says what
    └── screenshots/              Screenshots used in the slides and the report
```

## The system under test

**REST API** at `http://localhost:3000/api`

| Method and path | What it does |
|---|---|
| `POST /reset` | Deletes all data (test hook, so every test case starts clean) |
| `GET /courses` | Lists the 6 seeded courses with capacity and prerequisite |
| `POST /students` | Creates a student. Validates name, email, age and GPA |
| `GET /students/{id}` | Shows a student with `creditLimit` and `creditsUsed` |
| `POST /registrations` | Registers a student on a course (decision table below) |
| `GET /registrations/{id}` | Shows one registration |
| `POST /registrations/{id}/{approve\|reject\|drop}` | Moves the registration through its state machine |

**SOAP API.** `CalculateFee(creditHours, international, scholarshipPercent)` is at `http://localhost:3000/soap/fees`, and its WSDL is at `?wsdl`.

### The rules being tested

| Rule | Specification |
|---|---|
| Name | 2 to 50 characters after trimming |
| Email | Valid format, unique (case-insensitive) |
| Age | Whole number, 16 to 60 |
| GPA | Number, 0.00 to 4.00 |
| Credit limit | GPA < 2.00 → 12 hours; 2.00 to 2.99 → 18; **≥ 3.00 → 21** |
| Fee (SOAP) | 1500 EGP per credit for local students, 2500 for international; scholarship 0 to 100 %; plus a flat 500 registration fee. Credits outside 1 to 21 or scholarship outside 0 to 100 → SOAP Fault |

**Registration decision table** (`POST /registrations`)

| Condition / Action | R1 | R2 | R3 | R4 |
|---|---|---|---|---|
| Prerequisite completed? | N | Y | Y | Y |
| Within credit limit? | – | N | Y | Y |
| Seat available? | – | – | Y | N |
| **Result** | 422 PREREQUISITE_NOT_MET | 422 CREDIT_LIMIT_EXCEEDED | 201 PENDING | 201 WAITLISTED |

**Registration state diagram**

```
            approve            drop
 PENDING ───────────► APPROVED ─────► DROPPED (final)
    │  │ reject                        ▲
    │  └──────► REJECTED (final)       │ drop
    │ drop                             │
    └──────────────────────────────────┘
 WAITLISTED ──(a seat frees up)──► PENDING
 WAITLISTED ──drop──► DROPPED
 Any other event → 409 INVALID_TRANSITION
```

## The tests and the course techniques

| Suite | Test design technique | SoapUI features shown |
|---|---|---|
| 1 - Student validation | **EP + BVA**, data-driven from `student-validation.csv` (20 rows) | Groovy data loop, Script Assertion, Valid HTTP Status Codes, JsonPath Match |
| 2 - Credit limit by GPA | **BVA** on the three GPA partitions (8 rows) | Same data-driven pattern, checks a computed field |
| 3 - Registration rules | **Decision table**, one test case per rule R1 to R4 | Property Transfer (JSONPath), property expansion `${#TestCase#studentId}`, Response SLA |
| 4 - Registration lifecycle | **State transition testing**: valid path, invalid transitions, automatic waitlist promotion | Chained requests, path (template) parameters |
| 5 - SOAP fee service | **BVA** on `creditHours` and `scholarshipPercent`, plus valid partitions | WSDL import, XPath Match, Schema Compliance, SOAP Fault / Not SOAP Fault |

**Why the data-driven tests use Groovy.** SoapUI Open Source has no DataSource step. That step is only in the paid ReadyAPI. So `Load CSV`, `Set row` and `Next row` are short Groovy scripts that read the CSV, fill test-case properties and loop back. Each script is commented line by line.

## The planted defects (what the failing tests reveal)

| # | Failing test | What SoapUI shows | Defect | Fix |
|---|---|---|---|---|
| 1 | Suite 2, row **C6 gpa 3.00 (on boundary)** | `expected credit limit 21 but got 18` | `creditLimit()` in `sut/src/rules.js` uses `gpa > 3.0` instead of `>=`: an off-by-one at the boundary | Change it to `if (gpa >= 3.0) return 21;` |
| 2 | Suite 4, **Invalid: DROPPED is a final state** | `Response status code:200 is not in acceptable list` | The transition table lets a `DROPPED` registration be approved again | Change it to `DROPPED: {},` in `TRANSITIONS` |

After fixing both, restart the SUT (`Ctrl+C`, then `npm start`) and run again. All **13 test cases pass and 0 assertions fail**. We checked this before submitting.

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| Every request fails with `Connection refused` | The SUT isn't running. Run `cd sut && npm start` and keep that window open. |
| Port 3000 is already in use | Start the SUT with another port, e.g. `PORT=3100 npm start` (Windows: `set PORT=3100 && npm start`). In SoapUI, change the project property `baseUrl` to `http://localhost:3100`. From the CLI, run `run-tests.bat -PbaseUrl=http://localhost:3100`. |
| `Load CSV` fails with *file not found* | The project uses `${projectDir}`, so keep `soapui/data/` next to the `.xml` file. Don't move the project file on its own. |
| Groovy steps fail with `Unsupported class file major version` | Old SoapUI (5.7.x) has Groovy 3.0.6, which can't read class files from Java 17+ when a script names a JDK class such as `File`. Our scripts avoid that by using `FileUtils.getFile`, and they ran correctly on 5.7.2 and 5.10.1 with Java 17 and 21. In your own scripts, use SoapUI 5.8+ or its bundled Java. |
| SoapUI freezes on start (Linux) | The built-in browser component can hang. Uncomment `-Dsoapui.browser.disabled=true` in `bin/soapui.sh`. |
| Results look stale or tests fail in odd ways | Each test case starts with `Reset data`. If you ran single steps by hand, run the whole test case again. |

## Credits and AI use

- **SoapUI documentation** (https://www.soapui.org/docs/) was used to learn property transfers, assertions and `testrunner` options. No tutorial project was copied: the SUT, test design and test data are our own.
- **Libraries:** Express (https://expressjs.com) and node-soap (https://github.com/vpulim/node-soap) for the SUT.
- **AI disclosure (required by the project rules):** this repository was built with the help of an AI assistant (Claude, by Anthropic). AI-generated code includes the CourseReg system under test (`sut/`), the SoapUI project and its Groovy scripts (`soapui/CourseReg-soapui-project.xml`), the test data (`soapui/data/`) and the report script (`scripts/junit-report.js`). The team reviewed and ran all of it, and every member can explain every line of the tests.
