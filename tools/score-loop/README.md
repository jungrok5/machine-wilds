# score-loop: score it, mend the weakest side, score it again

A way to raise a piece of work (a game, a film, a site) toward a named standard without fooling oneself. It was worked out on machine-wilds
over nine rounds. This folder has no dependencies and knows nothing about this game: copy it into any repository.

| file | what it is |
|---|---|
| `README.md` | the method |
| `BRIEF.md` | the reviewer's brief, with gaps that the sheet fills |
| `score.mjs` | prints the brief, refuses a round without evidence, says what to work on next |
| `score-test.mjs` | the tool's own test |

## Start in another repository

```
cp -r tools/score-loop <other-repo>/tools/
node tools/score-loop/score.mjs init references/score.json      # then fill it in
```

Fill in, in `score.json`:

- `reference`: a named work for 10, and what 5 and 3 are. "Good for its kind" is no scale.
- `categories`: six to ten. Each says what 10 looks like in words one can check, and what it is judged from. One that cannot be measured
  where you work (real ears, a real graphics card, people using it) gets a `cap` and a `capWhy`.
- `look`: the exact commands that make a still, consecutive frames, a session of use. A reviewer who has to find these out judges less.
- `cover`: what must be seen. `taste`: what the owner chose on purpose, so that it is not reported as a fault.

A worked sheet is this repository's `references/score.json`; what was done after each round is told in `references/SCORECARD.md`.

## One round

1. **Freeze a build.** Merge, then check the merge out in a folder of its own. The reviewer looks there while the work goes on elsewhere.
2. **Brief a reviewer who did not make it.** `score.mjs brief` prints the text; give it to a fresh agent (or a person) with no other context.
   It holds neither the earlier scores nor the goal: both pull a score toward them.
3. **The reviewer fixes its scores in writing first**, each with evidence, and only then reads the last round.
4. **Record it.** `score.mjs record references/score.json <round.json> --maker <you>` refuses a score without evidence, one over its cap, a
   category left out, a round without faults, a maker who scores.
5. **Work on the lowest category.** `score.mjs next` lists the faults, the lowest categories first. Look at each fault yourself before mending it:
   some are the way of looking, not the work (here, legs that showed combs only in still mode).
6. **Mend causes.** Compare before and after at the reviewer's own place and hour, at full size.
7. **Write down what the next round needs**: a trap in the lessons, a fault a machine can find in a check, a tool in the repository.
8. **Pass every check on the final build**, then merge. A failed check is mended, or explained and asked about; its limit is never loosened to
   get through, and one that fails and then passes has not passed until you know why.
9. Go to 1. Say what was done "not scored again" until a reviewer has seen it.

## What nine rounds taught

- **Means: 5.40, 5.77, 5.57, 6.11, 5.61, 6.75, 6.72, 6.71, 6.60. The goal, 9.5, was not reached.** More than one reviewer said it is not credible at this
  scope. Report the score that was given, not the one that was asked for.
- **A different reviewer is worth up to about a point in one category.** Of the largest rise (5.61 to 6.75) the reviewer put only 0.3 down to the work.
  Trust a fault that can be shown again more than a score that moved.
- **Mending ten faults a round holds the level.** The last four rounds lie within 0.15 though every fault named was answered: a new eye finds the next ten.
  When `next` says LEVEL, change the kind of work: ask what a full point in the two lowest would take, and make that (here: places, encounters, a story).
- **A mean is cut, never rounded up.**
- **What nobody can judge here stays provisional**, and is said each time.

## What it does not do

It does not look at anything: the stills, the frames, the checks are the project's own. It has not been tried with two reviewers on one build, which would
measure the difference between eyes instead of guessing it from the rounds. It has been used on one project.

## The sheet's own rounds

`score.json` keeps every round (`rounds`), so the next session needs no memory of this one. `score.mjs table` prints one as markdown for the project's notes.
