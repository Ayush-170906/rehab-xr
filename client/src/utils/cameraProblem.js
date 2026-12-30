// Plain words for a camera or tracking failure ("Name: message").
const PROBLEMS = {
  NotAllowedError: "The browser is blocking the camera. Allow it from the camera icon in the address bar.",
  NotReadableError: "Another app is using the camera. Close it and try again.",
  CameraLost: "The camera stopped. Check its cable, then press Try again.",
  NotFoundError: "No camera was found. Plug one in and try again.",
};

export function cameraProblem(error) {
  return PROBLEMS[error.split(":")[0]] ?? "The camera or tracking could not start. Check the connection and try again.";
}
