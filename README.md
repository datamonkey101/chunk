# Chunk

Homework and tests, in small bites. A planner built for a teenager with ADHD: put in what's due and when tests are, split it into small steps, and Chunk spreads the steps over the days before the deadline so Today only ever shows what to do now. Installable web app (PWA), works offline, keeps everything on the device (localStorage). No accounts, ads or tracking.

## What it does
- **Tests (formatives and summatives):** name, subject, date and the topics on it, each rated No idea / Kinda / Got it. Chunk builds a study plan: weakest topics first, interleaved so each topic comes back on different days, using summaries, flashcards, blurting and practice questions, ending with mixed practice. Summatives start 10 days before, formatives 4 days before, and studying finishes the day before.
- **Study guide (tap any test):** topic confidence you can update as you go (dropping one to No idea adds more practice), the full plan with dates, and short how-to-study tips. After the test: Went well / Okay / Rough.
- **Quick homework:** most homework is due in 2 days, so the form starts on a 2-day due date with worksheet steps filled in. Type a name and tap Plan it.
- **Add homework:** name, subject, due date (one-tap chips or a date picker) and the kind of work (essay, test, project, worksheet, reading, other). Each kind fills in a starter list of small steps with minutes, which she can edit, add to or remove.
- **Automatic plan:** earliest deadline first; each assignment's steps are spread evenly from today to the day before it's due, skipping her days off and staying under her daily homework time. Missed steps simply move forward; nothing goes red.
- **Today:** one big "Do this now" card, with the next two steps under it and the rest hidden behind "N more". Tap any step to do it first instead.
- **Focus timer:** a countdown ring sized to the step, with tips ("Phone face down…"), +5 min, pause, and at the end: finished / 5 more minutes / 5-minute break.
- **Too big? Split it:** turn a step into 2 or 3 smaller ones, starting with a really easy one.
- **Not today:** moves a step to tomorrow and re-plans around it.
- **Tight warnings:** when there's more work than days before the deadline, it says so early and suggests options (extra step on a free day, shorter steps, ask the teacher early).
- **Hand-in reminders:** "Hand in tomorrow: Macbeth essay. Is it packed or uploaded?" and a check for anything past its due date.
- **Get ahead:** when today is done, offers the next step from a later day.
- **Week:** the next 7 days with deadlines, planned steps and a time bar against her daily limit.
- **Homework:** every assignment with progress, minutes left, and a Handed in list.
- **Settings:** name, daily time, days off, finish on the day / day before / 2 days before, subjects, light/dark, copy/restore backup.
- **Examples:** "Look around with examples first" loads four sample assignments, clearly marked, with one tap to clear them.

## Personal note
Set `GIFT_NOTE` at the top of `app.js` to show a short note on the welcome screen.

## Run locally
    python3 -m http.server 8000

## Deploy
Any static host. GitHub Pages: push these files to a public repo, then Settings > Pages > Deploy from branch > main / root. Bump `VERSION` in `sw.js` whenever files change.
