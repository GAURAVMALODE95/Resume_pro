import api from "./client";

export async function signup({ name, email, mobile, password }) {
  const { data } = await api.post("/auth/signup", {
    name,
    email,
    mobile,
    password,
  });
  return data;
}

export async function login({ email, password }) {
  const { data } = await api.post("/auth/login", { email, password });
  return data;
}

export async function resendVerification({ email, password }) {
  const { data } = await api.post("/auth/resend-verification", {
    email,
    password,
  });
  return data;
}

export async function uploadResume(file) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/upload-resume", form);
  return data;
}

export async function generateChanges(jdText) {
  const { data } = await api.post("/generate", { jd_text: jdText });
  return data;
}

export async function getResumeDownloadUrl() {
  const { data } = await api.get("/resume/download-url");
  return data;
}

export async function convertToPdf(docxBytes, filename = "resume.docx") {
  const form = new FormData();
  form.append(
    "file",
    new Blob([docxBytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filename
  );
  const { data } = await api.post("/convert/convert-pdf", form, {
    responseType: "blob",
  });
  return data;
}

export async function convertToDocx(docxBytes, filename = "resume.docx") {
  const form = new FormData();
  form.append(
    "file",
    new Blob([docxBytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filename
  );
  const { data } = await api.post("/convert/convert-doc", form, {
    responseType: "blob",
  });
  return data;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
