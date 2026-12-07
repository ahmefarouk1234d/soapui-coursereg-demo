# Live demo script (about 20 minutes, 4 speakers)

Every member speaks. Timings are a guide. Rehearse at least twice with the real laptop and projector.

## Before the session (setup checklist)

- [ ] Laptop on power and notifications off. Font size up: SoapUI **File > Preferences > UI Settings > Editor font**, size 16.
- [ ] Terminal 1: `cd sut && npm start` is running, and the `CourseReg API running` line is visible.
- [ ] SoapUI open with `CourseReg` imported. Close all editors and collapse the tree.
- [ ] Planted defects are **present** (`git diff sut/src/rules.js` shows nothing).
- [ ] `sut/src/rules.js` open in a code editor, scrolled to `creditLimit()`.
- [ ] Backup video (see the end) is on the desktop. Use it only if the live demo fails.

## Running order

| Time | Speaker | Slides / live | What to say and do |
|---|---|---|---|
| 0:00 | **Abdullah Emad** | Slides 1–4 | Title. **What is SoapUI?** Purpose, license (EUPL), platforms, who uses it. **Where does it fit?** API level, mostly functional tests, plus load and security scans, black-box. |
| 4:00 | **Hanin Maged Gamal** | Slides 5–7 | **How it works:** install, the project → suite → case → step tree, assertions, property expansion and transfer, GUI vs `testrunner`. |
| 6:00 | **Hanin Maged Gamal** | LIVE | Show the SUT is up: open `http://localhost:3000/api/courses`. In SoapUI, expand **CourseReg REST** and **FeeBinding**. Say: "We imported the WSDL. SoapUI read the operation and generated this request for us." Open **FeeBinding > CalculateFee > Example**, press Run, and point to the XML response. |
| 8:00 | **Mahmoud Ahmed Adel** | LIVE | **Writing a test.** Open suite 3, test case **R4 - Course full**. Walk through the steps: Reset → Create student A/B → **Property Transfer** (`$.id` → `studentA`) → Register. Open **B registers SE301** and show the body `${#TestCase#studentB}` and the 2 assertions (HTTP 201, `$.status = WAITLISTED`). Run it: green. |
| 10:00 | **Mahmoud Ahmed Adel** | LIVE | **Data-driven BVA.** Open `soapui/data/credit-limit.csv` and point at rows 2.99 / 3.00 / 3.01. Open test case **Credit limit - 8 rows from CSV**, show the `Load CSV` script briefly, then Run. Red row **C6**: *"expected credit limit 21 but got 18"*. Ask the class: "Which technique found this?" (BVA, on-point value). |
| 12:00 | **Mahmoud Ahmed Adel** | Slides 8–9 | **Link to the course:** EP/BVA table, decision table R1–R4, state diagram, and which suite covers each. |
| 13:30 | **Ahmed Farouk** | LIVE | **Run everything from the command line:** `run-tests.bat` (or `./run-tests.sh`). Read the summary aloud: 13 test cases, 2 failed. Open `reports/index.html` and point to the second failure: *Invalid: DROPPED is a final state* got HTTP 200. **Act on it:** in `rules.js`, fix `>` → `>=` and `DROPPED: {}`, restart the SUT, run again: **13/13 green**. |
| 17:00 | **Ahmed Farouk** | Slides 10–12 | **How good is it?** Strengths, limitations (no DataSource in the free version, dated UI, XML project files that are hard to merge), alternatives (Postman, REST Assured, ReadyAPI). When to use it, when not to. Wrap up and the quick-start link. |
| 19:00 | All | | Q&A. Each member should be ready to explain any line of the Groovy scripts and assertions. |

## Lines worth memorising

- "SoapUI tests the **API**, not the screen. It's black-box: we only use the contract (the WSDL, or the documented JSON) and never look at the code."
- "The free version has no DataSource step, so our data-driven tests are about 10 lines of Groovy that read a CSV. That's a real limitation and we'll come back to it."
- "One failing row out of eight, and it's exactly the on-point boundary. That's why we test 2.99, 3.00 *and* 3.01."

## If something breaks live

| Symptom | Quick fix |
|---|---|
| Everything red, *Connection refused* | The SUT stopped. Run `npm start` again in terminal 1. |
| Port 3000 busy | `PORT=3100 npm start`, then set the project property `baseUrl` to `http://localhost:3100`. |
| SoapUI hangs | Switch to the backup video at the matching timestamp. Don't debug in front of the class. |

## Recording the backup video

Record the full live part (6:00 → 17:00) with OBS Studio or the Windows Game Bar (`Win + Alt + R`) at 1080p, with the narration. Name it `backup-demo.mp4` and keep a copy on a USB stick. Use it only if the live demo fails.

## Resetting after the demo

```bash
git checkout sut/src/rules.js   # restore the planted defects for the next run
```
