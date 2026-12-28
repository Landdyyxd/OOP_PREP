const EXAM_QUESTION_COUNT = 16;
const EXAM_DURATION_SECONDS = 30 * 60;
const EXAM_PASS_SCORE = 9;
const QUESTION_SECTIONS = ["2026", "2025", "other", "ai"];
const CUSTOM_QUESTIONS_KEY = "oop_cpp_custom_questions";
const AUTH_USERS = {
  OOP: "OOP",
  admin: "chernishovpidor",
};

const root = document.documentElement;
const themeButton = document.getElementById("themeBtn");
const questionList = document.getElementById("questions");
const searchInput = document.getElementById("search");
const topicFilter = document.getElementById("topicFilter");

const examPanel = document.getElementById("examPanel");
const examStartButton = document.getElementById("examStartBtn");
const examSubmitButton = document.getElementById("examSubmitBtn");
const examTimer = document.getElementById("examTimer");
const examProgress = document.getElementById("examProgress");
const examQuestionList = document.getElementById("examQuestions");
const examResult = document.getElementById("examResult");

const loginScreen = document.getElementById("loginScreen");
const loginPassword = document.getElementById("loginPassword");
const loginError = document.getElementById("loginError");
const appShell = document.getElementById("appShell");
const addQuestionForm = document.getElementById("addQuestionForm");
const newQuestionYear = document.getElementById("newYear");
const adminStatus = document.getElementById("adminStatus");

let currentYear = "2026";
let activeUser = null;
let examTimerId = null;
let examSecondsLeft = EXAM_DURATION_SECONDS;
let examQuestions = [];
let examAnswers = [];
let questionBank;

function escapeHtml(value) {
  const escapedCharacters = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(value).replace(/[&<>"']/g, (character) => escapedCharacters[character]);
}

// Каталог: карточки, поиск, темы и вкладки.

function renderQuestionCard(question) {
  const { topic, title, code, image, options, answer, custom, index } = question;
  const codeBlock = code ? `<pre class="code"><code>${escapeHtml(code)}</code></pre>` : "";
  const photo = image ? `<img class="question-photo" src="${image}" alt="Фотография задания">` : "";
  const optionList = options.length
    ? `<ul class="options">${options.map((option) => `<li class="option">${escapeHtml(option)}</li>`).join("")}</ul>`
    : "";
  const answerHtml = custom ? escapeHtml(answer).replace(/\n/g, "<br>") : answer;

  return `<article class="card">
  <div class="card-top"><span class="topic">${escapeHtml(topic)}</span><span class="number">Вопрос ${index + 1}</span></div>
  <h3 class="question">${escapeHtml(title)}</h3>
  ${codeBlock}
  ${photo}
  ${optionList}
  <button class="answer-btn" type="button" aria-expanded="false">Показать разбор</button>
  <div class="answer">${answerHtml}</div>
 </article>`;
}

function renderQuestions() {
  const questions = questionBank[currentYear] || [];
  const term = searchInput.value.trim().toLocaleLowerCase("ru");
  const selectedTopic = topicFilter.value;

  const filteredQuestions = questions
    .map((question, index) => ({ ...question, index }))
    .filter((question) => {
      if (selectedTopic && question.topic !== selectedTopic) {
        return false;
      }
      if (!term) {
        return true;
      }
      const { title, topic, code, options } = question;
      const searchableText = [title, topic, code, ...options].join(" ");
      return searchableText.toLocaleLowerCase("ru").includes(term);
    });

  document.getElementById("countLabel").textContent =
    `Показано ${filteredQuestions.length} из ${questions.length} вопросов`;
  document.getElementById("totalStat").textContent =
    String(questionBank["2026"].length + questionBank["2025"].length + questionBank.ai.length);

  if (!filteredQuestions.length) {
    const message = questions.length
      ? "Ничего не найдено. Попробуй изменить запрос или фильтр."
      : "Вопросы за этот год пока не добавлены.";
    questionList.innerHTML = `<div class="empty">${message}</div>`;
    return;
  }

  questionList.innerHTML = filteredQuestions.map(renderQuestionCard).join("");
}

function refreshTopics() {
  const questions = questionBank[currentYear] || [];
  const topics = new Set(questions.map((question) => question.topic));
  const topicOptions = [...topics].map((topic) =>
    `<option value="${escapeHtml(topic)}">${escapeHtml(topic)}</option>`
  );
  topicFilter.innerHTML = '<option value="">Все темы</option>' + topicOptions.join("");
}

function selectSection(year) {
  currentYear = year;
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.year === year);
  });
}

function toggleAnswer(event) {
  const button = event.target.closest(".answer-btn");
  if (!button) {
    return;
  }
  const answer = button.nextElementSibling;
  const isOpen = answer.classList.toggle("open");
  button.textContent = isOpen ? "Скрыть разбор" : "Показать разбор";
  button.setAttribute("aria-expanded", String(isOpen));
}

function toggleTheme() {
  const isDark = root.dataset.theme !== "dark";
  root.dataset.theme = isDark ? "dark" : "light";
  themeButton.textContent = isDark ? "☀️ Светлая тема" : "🌙 Тёмная тема";
}

// Вход и задания, сохранённые в браузере.

async function loadQuestionBank() {
  const response = await fetch("data/questions.json");
  if (!response.ok) {
    throw new Error(`Не удалось загрузить базу вопросов: HTTP ${response.status}`);
  }

  const { "2026": questions2026, "2025": questions2025, AI: aiQuestions } = await response.json();
  if (![questions2026, questions2025, aiQuestions].every(Array.isArray)) {
    throw new Error("В базе вопросов должны быть разделы 2026, 2025 и AI.");
  }

  questionBank = {
    "2026": questions2026,
    "2025": questions2025,
    // Сохраняем совместимость с прежним форматом заданий в localStorage.
    other: [],
    ai: aiQuestions,
  };
}

function loadCustomQuestions() {
  let savedQuestions;
  try {
    savedQuestions = JSON.parse(localStorage.getItem(CUSTOM_QUESTIONS_KEY) || "{}");
  } catch {
    savedQuestions = {};
  }

  QUESTION_SECTIONS.forEach((year) => {
    if (Array.isArray(savedQuestions[year])) {
      questionBank[year].push(...savedQuestions[year]);
    }
  });
}

function saveCustomQuestions() {
  const customQuestions = {};
  QUESTION_SECTIONS.forEach((year) => {
    customQuestions[year] = questionBank[year].filter((question) => question.custom);
  });

  try {
    localStorage.setItem(CUSTOM_QUESTIONS_KEY, JSON.stringify(customQuestions));
    return true;
  } catch {
    return false;
  }
}

function logIn() {
  const name = document.getElementById("loginName").value;
  if (AUTH_USERS[name] !== loginPassword.value) {
    loginError.textContent = "Неверный логин или пароль.";
    return;
  }

  activeUser = name;
  loginScreen.classList.add("hidden");
  appShell.classList.remove("hidden");
  document.getElementById("userChip").textContent = name === "admin" ? "ADMIN" : "УЧЕНИК";
  document.getElementById("adminPanel").classList.toggle("hidden", name !== "admin");
}

function logOut() {
  activeUser = null;
  appShell.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  loginPassword.value = "";
  loginError.textContent = "";
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function addQuestion(event) {
  event.preventDefault();
  if (activeUser !== "admin") {
    return;
  }

  const file = document.getElementById("newPhoto").files[0];
  let image = "";
  if (file) {
    if (!file.type.startsWith("image/")) {
      adminStatus.textContent = "Можно загрузить только изображение.";
      return;
    }
    if (file.size > 1500000) {
      adminStatus.textContent = "Фото слишком большое. Максимум 1,5 МБ.";
      return;
    }
    image = await readPhoto(file);
  }

  const year = newQuestionYear.value;
  const options = document.getElementById("newOptions").value
    .split(/\r?\n/)
    .map((option) => option.trim())
    .filter(Boolean);
  const question = {
    topic: document.getElementById("newTopic").value.trim(),
    title: document.getElementById("newTitle").value.trim(),
    code: document.getElementById("newCode").value,
    options,
    answer: document.getElementById("newAnswer").value.trim(),
    image,
    custom: true,
  };
  if (!question.topic || !question.title || !question.answer) {
    return;
  }

  questionBank[year].push(question);
  if (!saveCustomQuestions()) {
    questionBank[year].pop();
    adminStatus.textContent = "Не удалось сохранить: переполнено хранилище браузера. Уменьши размер фото.";
    return;
  }

  selectSection(year);
  newQuestionYear.value = year;
  addQuestionForm.reset();
  refreshTopics();
  topicFilter.value = question.topic;
  renderQuestions();
  adminStatus.textContent = "Задание добавлено и сохранено в этом браузере.";
}

// Пробный экзамен: correctIndex в вопросах ИИ задаёт правильный вариант.

function renderExamQuestion(question, index) {
  const { topic, title, code, options } = question;
  const codeBlock = code ? `<pre class="code"><code>${escapeHtml(code)}</code></pre>` : "";
  const optionLabels = options.map((option, optionIndex) =>
    `<label class="exam-option"><input type="radio" name="exam-${index}" value="${optionIndex}"><span>${escapeHtml(option)}</span></label>`
  );
  return `
    <article class="card">
      <div class="card-top"><span class="topic">${escapeHtml(topic)}</span><span class="number">${index + 1} / ${examQuestions.length}</span></div>
      <h3 class="question">${escapeHtml(title)}</h3>
      ${codeBlock}
      ${optionLabels.join("")}
    </article>`;
}

function recordExamAnswer(event) {
  const input = event.currentTarget;
  const questionIndex = Number(input.name.split("-")[1]);
  examAnswers[questionIndex] = Number(input.value);

  input.closest(".card").querySelectorAll(".exam-option").forEach((label) => {
    label.classList.remove("selected");
  });
  input.closest(".exam-option").classList.add("selected");

  const answeredCount = examAnswers.filter((answer) => answer !== null).length;
  examProgress.textContent = `Отвечено: ${answeredCount} из ${examQuestions.length}`;
}

function startExam() {
  const pool = questionBank.ai.filter((question) =>
    Array.isArray(question.options) &&
    question.options.length >= 2 &&
    Number.isInteger(question.correctIndex)
  );
  if (pool.length < EXAM_QUESTION_COUNT) {
    alert(`Для экзамена нужно минимум ${EXAM_QUESTION_COUNT} вопросов с вариантами ответа.`);
    return;
  }

  for (let index = pool.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [pool[index], pool[randomIndex]] = [pool[randomIndex], pool[index]];
  }

  examQuestions = pool.slice(0, EXAM_QUESTION_COUNT);
  examAnswers = new Array(examQuestions.length).fill(null);
  examSecondsLeft = EXAM_DURATION_SECONDS;

  examPanel.classList.remove("hidden");
  examResult.classList.remove("open");
  examQuestionList.innerHTML = examQuestions.map(renderExamQuestion).join("");
  examQuestionList.querySelectorAll("input[type=radio]").forEach((input) => {
    input.addEventListener("change", recordExamAnswer);
  });
  examProgress.textContent = `Отвечено: 0 из ${EXAM_QUESTION_COUNT}`;

  clearInterval(examTimerId);
  updateExamTimer();
  examTimerId = setInterval(() => {
    examSecondsLeft--;
    updateExamTimer();
    if (examSecondsLeft <= 0) {
      finishExam();
    }
  }, 1000);

  examStartButton.classList.add("hidden");
  examPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function updateExamTimer() {
  const minutes = Math.floor(examSecondsLeft / 60);
  const seconds = examSecondsLeft % 60;
  examTimer.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  examTimer.classList.toggle("danger", examSecondsLeft <= 60);
}

function renderExamResult(question, index) {
  const selectedOption = examAnswers[index];
  const isCorrect = selectedOption === question.correctIndex;
  const statusClass = isCorrect ? "exam-correct" : "exam-incorrect";
  let status = "Нет ответа";
  if (selectedOption !== null) {
    status = isCorrect ? "Верно" : "Неверно";
  }
  const correctOption = escapeHtml(question.options[question.correctIndex]);
  return `<div class="exam-result-item"><b>${index + 1}. ${escapeHtml(question.title)}</b><br><span class="${statusClass}">${status}</span><br>Правильный ответ: <b>${correctOption}</b><br><span>${question.answer}</span></div>`;
}

function finishExam() {
  if (!examQuestions.length) {
    return;
  }
  clearInterval(examTimerId);
  examTimerId = null;

  const score = examQuestions.filter((question, index) =>
    examAnswers[index] === question.correctIndex
  ).length;
  const percentage = Math.round(score / examQuestions.length * 100);
  const heading = score >= EXAM_PASS_SCORE ? "Экзамен сдан" : "Экзамен не сдан";

  examResult.classList.add("open");
  examResult.innerHTML = `<h3>${heading}</h3>
    <p>Результат: <b>${score} из ${examQuestions.length}</b> (${percentage}%). Для сдачи нужно ${EXAM_PASS_SCORE} правильных ответов.</p>
    ${examQuestions.map(renderExamResult).join("")}
    <button class="primary" id="examBackBtn" type="button">Вернуться к вопросам</button>`;
  examSubmitButton.disabled = true;
  document.getElementById("examBackBtn").addEventListener("click", closeExam);
  examResult.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeExam() {
  clearInterval(examTimerId);
  examTimerId = null;
  examQuestions = [];
  examAnswers = [];
  examPanel.classList.add("hidden");
  examStartButton.classList.remove("hidden");
  examSubmitButton.disabled = false;
  examTimer.classList.remove("danger");
  examStartButton.scrollIntoView({ behavior: "smooth", block: "center" });
}

function initialize() {
  const questionsReady = loadQuestionBank()
    .then(() => {
      loadCustomQuestions();
      refreshTopics();
      renderQuestions();
      return true;
    })
    .catch((error) => {
      console.error(error);
      loginError.textContent = location.protocol === "file:"
        ? "Открой сайт по ссылке или через локальный сервер, чтобы загрузить вопросы."
        : "Не удалось загрузить базу вопросов. Обнови страницу и попробуй снова.";
      return false;
    });

  examStartButton.addEventListener("click", startExam);
  examSubmitButton.addEventListener("click", finishExam);
  document.getElementById("examQuitBtn").addEventListener("click", closeExam);

  document.getElementById("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (await questionsReady) {
      logIn();
    }
  });
  document.getElementById("logoutBtn").addEventListener("click", logOut);
  addQuestionForm.addEventListener("submit", addQuestion);

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      selectSection(tab.dataset.year);
      topicFilter.value = "";
      refreshTopics();
      renderQuestions();
    });
  });
  searchInput.addEventListener("input", renderQuestions);
  topicFilter.addEventListener("change", renderQuestions);
  questionList.addEventListener("click", toggleAnswer);
  themeButton.addEventListener("click", toggleTheme);
}

initialize();
