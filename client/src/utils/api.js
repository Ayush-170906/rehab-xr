// Talking to the API. Without it, the three sample patients are shown instead.
import { completePlan } from "./exercises.js";
import { programmeFrom } from "./programme.js";
import { sampleData } from "./sampleData.js";
import { sampleReplay } from "./sampleReplay.js";

const sample = sampleData(new Date());

export async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("API unavailable");
  return response.json();
}

export const postJson = (path, payload) => sendJson("POST", path, payload);

export async function sendJson(method, path, payload) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}

// The sample patients as the API would send them.
const samplePatients = sample.patients.map((patient) => ({
  ...patient,
  programme: programmeFrom(patient.programme, sample.protocols.filter((plan) => plan.patientId === patient.patientId)),
}));

export async function loadPatients() {
  try {
    const { patients } = await getJson("/api/patients");
    return { patients: patients.length ? patients : samplePatients, connected: true };
  } catch {
    return { patients: samplePatients, connected: false };
  }
}

const samplePlan = (patientId, exercise) => {
  const found = sample.protocols.find((plan) => plan.patientId === patientId && plan.exercise === exercise);
  return found ? completePlan(found) : null;
};

// The saved settings of one exercise, also one that is no longer in the programme.
export async function loadPlan(patientId, exercise) {
  try {
    const { protocol } = await getJson(`/api/protocol?patientId=${encodeURIComponent(patientId)}&exercise=${exercise}`);
    return protocol ? completePlan(protocol) : null;
  } catch {
    return samplePlan(patientId, exercise);
  }
}

// Newest first. Without `exercise`, every exercise. Throws when the API doesn't answer.
export async function fetchSessions(patientId, exercise) {
  const only = exercise ? `&exercise=${exercise}` : "";
  const { sessions } = await getJson(`/api/sessions?patientId=${encodeURIComponent(patientId)}${only}`);
  return sessions;
}

const sampleSessions = (patientId, exercise) => sample.sessions
  .filter((session) => session.patientId === patientId && (!exercise || session.exercise === exercise))
  .reverse();

// Like fetchSessions, with the sample history when there is no API.
export async function loadSessions(patientId, exercise) {
  try {
    return await fetchSessions(patientId, exercise);
  } catch {
    return sampleSessions(patientId, exercise);
  }
}

// What was changed in the plan, newest first.
export async function loadChanges(patientId, connected) {
  if (!connected) return sample.changes.filter((change) => change.patientId === patientId).reverse();
  try {
    return (await getJson(`/api/patients/${encodeURIComponent(patientId)}/changes`)).changes;
  } catch {
    return [];
  }
}

// The frames of one session. Sample sessions have no recording, so theirs are made up.
export async function loadReplay(session) {
  if (session.sample) return sampleReplay(session);
  return (await getJson(`/api/sessions/${session._id}/replay`)).replay.frames;
}

// Every patient's sessions for the therapist's list. A failed load is null, never an empty history.
export async function loadAllSessions({ patients, connected }) {
  const entries = await Promise.all(patients.map(async ({ patientId }) => [
    patientId,
    connected ? await fetchSessions(patientId).catch(() => null) : sampleSessions(patientId),
  ]));
  return Object.fromEntries(entries);
}
