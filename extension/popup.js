const API_ROUTE_URL = "http://localhost:3001/api/route";
const STORAGE_KEY = "vtos_captures";

let activeTab = { title: "", url: "" };
let recognition = null;
let listening = false;

const tabTitleEl = document.getElementById("tabTitle");
const tabUrlEl = document.getElementById("tabUrl");
const noteInput = document.getElementById("noteInput");
const statusBadge = document.getElementById("statusBadge");
const micBtn = document.getElementById("micBtn");
const saveBtn = document.getElementById("saveBtn");
const exportBtn = document.getElementById("exportBtn");
const recentList = document.getElementById("recentList");
const countEl = document.getElementById("count");

function setStatus(text) {
  statusBadge.textContent = text;
}

function getCaptures() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (res) => {
      resolve(Array.isArray(res[STORAGE_KEY]) ? res[STORAGE_KEY] : []);
    });
  });
}

function setCaptures(items) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEY]: items }, () => resolve());
  });
}

async function renderCaptures() {
  const items = await getCaptures();
  countEl.textContent = String(items.length);
  recentList.innerHTML = "";
  items.slice(0, 6).forEach((item) => {
    const li = document.createElement("li");
    li.className = "recent-item";
    const title = document.createElement("div");
    title.className = "recent-item-title";
    title.textContent = item.title || item.raw_transcript.slice(0, 48);
    const meta = document.createElement("div");
    meta.className = "recent-item-meta";
    meta.textContent = `${item.intent || "idea"} • #${item.project_tag || "browser"} • ${
      item.synced_api ? "routed" : "local"
    }`;
    li.appendChild(title);
    li.appendChild(meta);
    recentList.appendChild(li);
  });
}

function toMarkdownBundle(items) {
  return items
    .map(
      (it) =>
        `---\nid: ${JSON.stringify(it.id)}\ntitle: ${JSON.stringify(
          it.title
        )}\nintent: ${it.intent}\nproject_tag: ${it.project_tag}\nsource_url: ${JSON.stringify(
          it.source_url || ""
        )}\ncreated_at: ${JSON.stringify(it.created_at)}\n---\n\n# ${it.title}\n\n${
          it.summary || it.raw_transcript
        }\n`
    )
    .join("\n\n---\n\n");
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs?.[0];
  if (tab) {
    activeTab = { title: tab.title || "Untitled Page", url: tab.url || "" };
    tabTitleEl.textContent = activeTab.title;
    tabUrlEl.textContent = activeTab.url;
  }
});

micBtn.addEventListener("click", () => {
  if (listening && recognition) {
    recognition.stop();
    listening = false;
    micBtn.textContent = "Mic";
    setStatus("Ready");
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    setStatus("Type fallback");
    return;
  }
  recognition = new SpeechRec();
  recognition.lang = "en-US";
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    let text = "";
    for (let i = 0; i < event.results.length; i++) {
      text += event.results[i][0].transcript + " ";
    }
    noteInput.value = text.trim();
  };
  recognition.onend = () => {
    listening = false;
    micBtn.textContent = "Mic";
    setStatus("Ready");
  };
  recognition.start();
  listening = true;
  micBtn.textContent = "Stop";
  setStatus("Listening…");
});

saveBtn.addEventListener("click", async () => {
  const transcript = noteInput.value.trim();
  if (!transcript) return;
  setStatus("Routing…");

  let entry = {
    id: `ext-${Date.now()}`,
    created_at: new Date().toISOString(),
    intent: /remind|tomorrow|friday|due/i.test(transcript) ? "reminder" : "idea",
    title: transcript.split(/\s+/).slice(0, 7).join(" "),
    project_tag: "browser-capture",
    summary: transcript,
    raw_transcript: transcript,
    source_url: activeTab.url,
    source_title: activeTab.title,
    synced_api: false,
  };

  try {
    const res = await fetch(API_ROUTE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript,
        source_url: activeTab.url,
        source_title: activeTab.title,
      }),
    });
    if (res.ok) {
      const routed = await res.json();
      entry = { ...entry, ...routed, synced_api: true };
      setStatus(`Routed: ${routed.intent}`);
    } else {
      setStatus("Saved locally");
    }
  } catch {
    setStatus("Offline saved");
  }

  const existing = await getCaptures();
  existing.unshift(entry);
  await setCaptures(existing.slice(0, 50));
  noteInput.value = "";
  await renderCaptures();
});

exportBtn.addEventListener("click", async () => {
  const items = await getCaptures();
  if (items.length === 0) {
    setStatus("No captures");
    return;
  }
  const md = toMarkdownBundle(items);
  const blob = new Blob([md], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `voice-thought-os-chrome-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus("Exported .md");
});

void renderCaptures();
