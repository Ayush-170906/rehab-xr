// Three made-up patients for demonstrations. Used by the reset command (server/seed.js) and,
// when there is no API, by the browser. Everything here is marked as sample.

export const CONDITIONS = {
  "frozen-shoulder": "Frozen shoulder",
  stroke: "Stroke recovery",
  "post-surgery": "After surgery",
};

// One row per session, oldest first: [reach, target, form accuracy, pain before, pain after, reps].
// Reps are the plan's unless given. Meena's last row is the bad day the therapist should see.
const PEOPLE = [
  {
    patientId: "sample-ramesh", name: "Ramesh", age: 52, condition: "frozen-shoulder",
    plan: { exercise: "shoulder-flexion", side: "right", targetAngle: 120, maxSafeAngle: 135, targetReps: 8 },
    // Added yesterday, so there is no session of it yet.
    also: [{ exercise: "elbow-flexion", side: "right", targetAngle: 120, maxSafeAngle: 150, targetReps: 8 }],
    history: [
      [82, 80, 78, 5, 5], [88, 85, 82, 5, 4], [94, 90, 85, 4, 5], [101, 100, 84, 4, 4],
      [107, 105, 88, 3, 4], [113, 110, 89, 3, 3], [121, 120, 92, 3, 3], [124, 120, 93, 2, 3],
    ],
  },
  {
    patientId: "sample-meena", name: "Meena", age: 61, condition: "stroke",
    plan: { exercise: "elbow-flexion", side: "left", targetAngle: 90, maxSafeAngle: 110, targetReps: 6 },
    history: [
      [62, 60, 80, 3, 3], [68, 65, 82, 3, 4], [72, 70, 85, 2, 3], [77, 75, 84, 3, 3],
      [81, 80, 88, 3, 3], [85, 85, 90, 2, 3], [89, 85, 91, 3, 3], [74, 90, 55, 3, 7, 0],
    ],
  },
  {
    patientId: "sample-arjun", name: "Arjun", age: 34, condition: "post-surgery",
    plan: { exercise: "shoulder-abduction", side: "right", targetAngle: 80, maxSafeAngle: 90, targetReps: 8 },
    history: [
      [68, 65, 86, 4, 4], [72, 70, 87, 4, 3], [74, 70, 86, 3, 4], [76, 75, 88, 3, 3],
      [79, 75, 87, 2, 3], [81, 80, 89, 3, 3], [82, 80, 88, 2, 2], [82, 80, 89, 2, 2],
    ],
  },
];
const DAYS_AGO = [19, 16, 13, 11, 8, 6, 3, 1];
const DAY = 86400000;

export function sampleData(today) {
  const patients = PEOPLE.map(({ plan, also = [], history, ...patient }) => ({
    ...patient,
    sample: true,
    // Every day is an exercise day, so a demonstration never lands on a rest day.
    programme: { order: [plan, ...also].map(({ exercise }) => exercise), days: [0, 1, 2, 3, 4, 5, 6], paused: false },
  }));
  const protocols = PEOPLE.flatMap(({ patientId, plan, also = [] }) => [plan, ...also].map((each) => ({ patientId, ...each })));
  const sessions = PEOPLE.flatMap(({ patientId, plan, history }) => history.map(
    ([maxAngle, targetAngle, accuracy, painBefore, painAfter, reps = plan.targetReps], i) => ({
      patientId,
      ...plan,
      targetAngle,
      maxAngle,
      repsCompleted: reps,
      accuracy,
      formErrors: accuracy < 85 ? 3 : 1,
      durationSec: 70 - i * 3,
      overLimitCount: 0,
      endedEarly: reps < plan.targetReps,
      painBefore,
      painAfter,
      sample: true,
      createdAt: new Date(today.getTime() - DAYS_AGO[i] * DAY),
    }),
  ));
  // What the therapist changed, read off the targets above, and the exercise added yesterday.
  const changes = PEOPLE.flatMap(({ patientId, plan, also = [], history }) => [
    ...history.flatMap(([, target], i) => (i && target !== history[i - 1][1] ? [{
      patientId,
      kind: "plan",
      exercise: plan.exercise,
      before: { ...plan, targetAngle: history[i - 1][1] },
      after: { ...plan, targetAngle: target },
      createdAt: new Date(today.getTime() - DAYS_AGO[i] * DAY - 3600000),
    }] : [])),
    ...also.map((added) => ({ patientId, kind: "plan", exercise: added.exercise, before: null, after: added, createdAt: new Date(today.getTime() - DAY / 2) })),
  ]);
  return { patients, protocols, sessions, changes };
}

// True only for a MongoDB address on this computer.
export function isLocalDatabase(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(uri);
}
