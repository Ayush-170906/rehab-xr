// Three made-up patients for demonstrations. Used by the reset command (server/seed.js) and,
// when there is no API, by the browser. Everything here is marked as sample.

export const CONDITIONS = {
  "frozen-shoulder": "Frozen shoulder",
  stroke: "Stroke recovery",
  "post-surgery": "After surgery",
};

const PEOPLE = [
  {
    patientId: "sample-ramesh", name: "Ramesh", age: 52, condition: "frozen-shoulder",
    plan: { exercise: "shoulder-flexion", side: "right", targetAngle: 120, maxSafeAngle: 135, targetReps: 8 },
    reaches: [78, 84, 90, 95, 101, 106, 112, 118],
  },
  {
    patientId: "sample-meena", name: "Meena", age: 61, condition: "stroke",
    plan: { exercise: "elbow-flexion", side: "left", targetAngle: 90, maxSafeAngle: 110, targetReps: 6 },
    reaches: [62, 68, 72, 77, 81, 85, 89, 78],
  },
  {
    patientId: "sample-arjun", name: "Arjun", age: 34, condition: "post-surgery",
    plan: { exercise: "shoulder-abduction", side: "right", targetAngle: 80, maxSafeAngle: 90, targetReps: 8 },
    reaches: [68, 72, 74, 76, 78, 79, 80, 80],
  },
];
const DAYS_AGO = [20, 17, 14, 12, 9, 7, 4, 2];
const ACCURACY = [78, 82, 85, 84, 89, 91, 93, 92];
const DAY = 86400000;

export function sampleData(today) {
  const patients = PEOPLE.map(({ plan, reaches, ...patient }) => ({ ...patient, sample: true }));
  const protocols = PEOPLE.map(({ patientId, plan }) => ({ patientId, ...plan }));
  const sessions = PEOPLE.flatMap(({ patientId, plan, reaches }) => reaches.map((maxAngle, i) => ({
    patientId,
    ...plan,
    maxAngle,
    repsCompleted: plan.targetReps,
    accuracy: ACCURACY[i],
    formErrors: ACCURACY[i] < 85 ? 3 : 1,
    durationSec: 70 - i * 3,
    overLimitCount: 0,
    endedEarly: false,
    sample: true,
    createdAt: new Date(today.getTime() - DAYS_AGO[i] * DAY),
  })));
  return { patients, protocols, sessions };
}

// True only for a MongoDB address on this computer.
export function isLocalDatabase(uri) {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(uri);
}
