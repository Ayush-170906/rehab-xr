// Talking to the API. Without it, the three sample patients are shown instead.
import { completePlan } from "./exercises.js";
import { sampleData } from "./sampleData.js";

const sample = sampleData(new Date());

export async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("API unavailable");
  return response.json();
}

export async function postJson(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}

export async function loadPatients() {
  try {
    const { patients } = await getJson("/api/patients");
    return { patients: patients.length ? patients : sample.patients, connected: true };
  } catch {
    return { patients: sample.patients, connected: false };
  }
}

export const samplePlan = (patientId, exercise) => {
  const found = sample.protocols.find((plan) => plan.patientId === patientId
    && (!exercise || plan.exercise === exercise));
  return found ? completePlan(found) : null;
};

// The plan for one exercise, or (without `exercise`) the one the patient does now.
export async function loadPlan(patientId, exercise) {
  const id = encodeURIComponent(patientId);
  try {
    const path = exercise ? `/api/protocol?patientId=${id}&exercise=${exercise}` : `/api/protocol/active?patientId=${id}`;
    const { protocol } = await getJson(path);
    return protocol ? completePlan(protocol) : null;
  } catch {
    return samplePlan(patientId, exercise);
  }
}

// Newest first. Without `exercise`, every exercise.
export async function loadSessions(patientId, exercise) {
  const only = exercise ? `&exercise=${exercise}` : "";
  try {
    const { sessions } = await getJson(`/api/sessions?patientId=${encodeURIComponent(patientId)}${only}`);
    return sessions;
  } catch {
    return sample.sessions
      .filter((session) => session.patientId === patientId && (!exercise || session.exercise === exercise))
      .reverse();
  }
}
