import { marked } from "https://cdn.jsdelivr.net/npm/marked@15.0.0/lib/marked.esm.js";

const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const messagesList = document.getElementById("messagesList");
const chatContainer = document.getElementById("chatContainer");
const welcomeScreen = document.getElementById("welcomeScreen");
const personaSelect = document.getElementById("personaSelect");
const themeToggle = document.getElementById("themeToggle");
const clearChat = document.getElementById("clearChat");
const sendBtn = document.getElementById("sendBtn");

const PERSONAS = {
  default: "You are Zamlod, a helpful, intelligent, and friendly AI assistant.",
  coder: "You are Zamlod, a senior software architect. Return clean code with brief explanations.",
  writer: "You are Zamlod, a creative writer with vivid prose and strong pacing.",
  concise: "You are Zamlod. Keep replies short, direct, and accurate."
};

let history = [];

themeToggle.addEventListener("click", () => {
  document.documentElement.classList.toggle("dark");
});

userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = `${userInput.scrollHeight}px`;
});

clearChat.addEventListener("click", () => {
  history = [];
  messagesList.innerHTML = "";
  if (welcomeScreen) {
    messagesList.appendChild(welcomeScreen);
    welcomeScreen.style.display = "block";
  }
});

function addBubble(role, htmlOrText, isRawText = false) {
  if (welcomeScreen) welcomeScreen.style.display = "none";

  const row = document.createElement("div");
  row.className = `flex ${role === "user" ? "justify-end" : "justify-start"}`;

  const bubble = document.createElement("div");
  bubble.className =
    role === "user"
      ? "max-w-[82%] rounded-2xl rounded-tr-sm bg-cyan-600 text-white px-4 py-2.5 text-sm"
      : "max-w-[88%] rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm prose dark:prose-invert";

  if (isRawText) {
    bubble.textContent = htmlOrText;
  } else {
    bubble.innerHTML = htmlOrText;
  }

  row.appendChild(bubble);
  messagesList.appendChild(row);
  chatContainer.scrollTop = chatContainer.scrollHeight;
  return bubble;
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const prompt = userInput.value.trim();
  if (!prompt) return;

  userInput.value = "";
  userInput.style.height = "auto";
  sendBtn.disabled = true;

  addBubble("user", prompt, true);
  history.push({ role: "user", parts: [{ text: prompt }] });

  const botBubble = addBubble("model", `<div class="text-[11px] font-bold text-cyan-500 mb-1">ZAMLOD</div><em>Thinking...</em>`);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: history,
        systemInstruction: PERSONAS[personaSelect.value]
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");

    botBubble.innerHTML = `<div class="text-[11px] font-bold text-cyan-500 mb-1">ZAMLOD</div>${marked.parse(data.text)}`;
    history.push({ role: "model", parts: [{ text: data.text }] });
  } catch (err) {
    botBubble.innerHTML = `<span class="text-red-500 font-medium">Error: ${err.message}</span>`;
  } finally {
    sendBtn.disabled = false;
    chatContainer.scrollTop = chatContainer.scrollHeight;
  }
});
