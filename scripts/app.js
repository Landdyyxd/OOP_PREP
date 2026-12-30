const EXAM_QUESTION_COUNT = 16;
const EXAM_DURATION_SECONDS = 30 * 60;
const EXAM_PASS_POINTS = 51;
const QUESTION_SECTIONS = ["2026", "2025", "other", "ai"];
const CUSTOM_QUESTIONS_KEY = "oop_cpp_custom_questions";
const TEST_HISTORY_KEY = "oop_cpp_session_history";
const TEST_HISTORY_LIMIT = 20;
const testDateFormat = new Intl.DateTimeFormat("ru", { dateStyle: "short", timeStyle: "short" });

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

const historyNote = document.getElementById("historyNote");
const historyToggle = document.getElementById("historyToggle");
const historyPanel = document.getElementById("historyPanel");
const historyList = document.getElementById("historyList");
const addQuestionForm = document.getElementById("addQuestionForm");
const addQuestionButton = addQuestionForm?.querySelector('button[type="submit"]');
const newQuestionYear = document.getElementById("newYear");
const adminStatus = document.getElementById("adminStatus");

let currentYear = "2026";
let testHistory = [];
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

  const isOpen = button.nextElementSibling.classList.toggle("open");
  button.textContent = isOpen ? "Скрыть разбор" : "Показать разбор";
  button.setAttribute("aria-expanded", String(isOpen));
}

function toggleTheme() {
  const isDark = root.dataset.theme !== "dark";
  root.dataset.theme = isDark ? "dark" : "light";
  themeButton.textContent = isDark ? "☀️ Светлая тема" : "🌙 Тёмная тема";
}

// Завершённые тесты в текущей вкладке.

function loadTestHistory() {
  try {
    const entries = JSON.parse(sessionStorage.getItem(TEST_HISTORY_KEY) || "[]");
    if (!Array.isArray(entries)) {
      return;
    }

    for (const entry of entries) {
      if (entry?.type !== "exam" || !Number.isInteger(entry.score)) {
        continue;
      }

      // Прежние записи содержали только число правильных ответов из 16.
      const total = entry.total ?? 16;
      if (!Number.isInteger(total) || total < 1 || entry.score < 0 || entry.score > total) {
        continue;
      }

      const hasQuestions = Array.isArray(entry.questions) && entry.questions.length === total &&
        entry.questions.every((question) => typeof question?.title === "string");
      testHistory.push({ ...entry, total, questions: hasQuestions ? entry.questions : [] });
      if (testHistory.length === TEST_HISTORY_LIMIT) {
        break;
      }
    }
  } catch {
    historyNote.textContent = "Хранилище браузера недоступно. Новые результаты видны до обновления страницы.";
  }
}

function renderTestHistory() {
  const hasAttempts = testHistory.length > 0;
  document.getElementById("historyEmpty").classList.toggle("hidden", hasAttempts);
  historyList.classList.toggle("hidden", !hasAttempts);
  document.getElementById("historyCount").textContent = ` · ${testHistory.length}`;
  historyList.innerHTML = testHistory.map(renderTestAttempt).join("");
}

function toggleTestHistory() {
  const isOpen = !historyPanel.classList.toggle("hidden");
  historyToggle.setAttribute("aria-expanded", String(isOpen));
  document.getElementById("historyToggleLabel").textContent = isOpen ? "Свернуть историю" : "Показать попытки";
}

function renderTestAttempt(attempt) {
  const points = examPoints(attempt.score, attempt.total);
  const passed = points >= EXAM_PASS_POINTS;
  const completedAt = Date.parse(attempt.completedAt);
  const date = Number.isFinite(completedAt) ? ` · ${testDateFormat.format(completedAt)}` : "";
  const questions = attempt.questions.length
    ? `<ol class="history-questions">${attempt.questions.map(renderHistoryQuestion).join("")}</ol>`
    : '<p>Список вопросов для этой попытки не сохранился.</p>';

  return `<li class="history-attempt"><details>
    <summary><strong>${points.toLocaleString("ru")} из 100</strong>
      <span class="${passed ? "exam-correct" : "exam-incorrect"}">${passed ? "Зачёт" : "Незачёт"}</span>
      <span class="history-attempt-meta">${attempt.score} из ${attempt.total} верно${date}</span>
    </summary>
    ${questions}
  </details></li>`;
}

function renderHistoryQuestion(question) {
  const code = question.code
    ? `<details><summary>Код задания</summary><pre class="code"><code>${escapeHtml(question.code)}</code></pre></details>`
    : "";
  const selectedAnswer = question.selectedAnswer === null ? "" : `<div>Твой ответ: ${escapeHtml(question.selectedAnswer)}</div>`;
  const correction = question.isCorrect ? "" : `<div>Правильный ответ: ${escapeHtml(question.correctAnswer)}</div>`;
  return `<li>
    <strong>${escapeHtml(question.title)}</strong> · ${renderAnswerStatus(question)}
    ${selectedAnswer}
    ${correction}
    ${code}
  </li>`;
}

function saveTestAttempt(attempt) {
  testHistory.unshift(attempt);
  testHistory.splice(TEST_HISTORY_LIMIT);

  try {
    sessionStorage.setItem(TEST_HISTORY_KEY, JSON.stringify(testHistory));
  } catch {
    historyNote.textContent = "Не удалось сохранить новые записи для следующей загрузки страницы.";
  }
  renderTestHistory();
}

// Каталог и пользовательские задания, сохранённые в браузере.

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
    if (Array.isArray(savedQuestions?.[year])) {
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
  if (addQuestionButton.disabled) {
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
    addQuestionButton.disabled = true;
    try {
      image = await readPhoto(file);
    } catch {
      adminStatus.textContent = "Не удалось прочитать фотографию.";
      return;
    } finally {
      addQuestionButton.disabled = false;
    }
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

function examPoints(score, total) {
  return Number((100 * score / total).toFixed(2));
}

function renderAnswerStatus(question) {
  if (question.isCorrect) {
    return '<span class="exam-correct">Верно</span>';
  }
  const status = question.selectedAnswer === null ? "Нет ответа" : "Неверно";
  return `<span class="exam-incorrect">${status}</span>`;
}

function renderExamResult(question, index) {
  return `<div class="exam-result-item"><b>${index + 1}. ${escapeHtml(question.title)}</b><br>${renderAnswerStatus(question)}<br>Правильный ответ: <b>${escapeHtml(question.correctAnswer)}</b><br><span>${examQuestions[index].answer}</span></div>`;
}

function finishExam() {
  if (!examQuestions.length || examSubmitButton.disabled) {
    return;
  }
  clearInterval(examTimerId);
  examTimerId = null;
  examSubmitButton.disabled = true;
  examQuestionList.querySelectorAll("input[type=radio]").forEach((input) => {
    input.disabled = true;
  });

  const questions = examQuestions.map((question, index) => {
    const selectedOption = examAnswers[index];
    return {
      title: question.title,
      code: question.code,
      selectedAnswer: selectedOption === null ? null : question.options[selectedOption],
      correctAnswer: question.options[question.correctIndex],
      isCorrect: selectedOption === question.correctIndex,
    };
  });
  const total = questions.length;
  const score = questions.filter((question) => question.isCorrect).length;
  const points = examPoints(score, total);
  const heading = points >= EXAM_PASS_POINTS ? "Зачёт" : "Незачёт";

  examResult.classList.add("open");
  examResult.innerHTML = `<h3>${heading}</h3>
    <p>Результат: <b>${points.toLocaleString("ru")} из 100</b> (${score} из ${total} верно). Порог зачёта: ${EXAM_PASS_POINTS} из 100.</p>
    ${questions.map(renderExamResult).join("")}
    <button class="primary" id="examBackBtn" type="button">Вернуться к вопросам</button>`;
  saveTestAttempt({ type: "exam", completedAt: new Date().toISOString(), score, total, questions });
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

async function initialize() {
  themeButton.addEventListener("click", toggleTheme);
  historyToggle.addEventListener("click", toggleTestHistory);
  document.getElementById("examPassNote").textContent = `Порог зачёта: ${EXAM_PASS_POINTS} из 100`;
  loadTestHistory();
  renderTestHistory();

  try {
    await loadQuestionBank();
  } catch (error) {
    console.error(error);
    document.getElementById("catalogStatus").textContent = location.protocol === "file:"
      ? "Открой сайт по ссылке или через локальный сервер, чтобы загрузить вопросы."
      : "Не удалось загрузить базу вопросов. Обнови страницу и попробуй снова.";
    return;
  }

  loadCustomQuestions();
  refreshTopics();
  renderQuestions();

  examStartButton.addEventListener("click", startExam);
  examSubmitButton.addEventListener("click", finishExam);
  document.getElementById("examQuitBtn").addEventListener("click", closeExam);
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.disabled = false;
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

  if (addQuestionButton) {
    addQuestionForm.addEventListener("submit", addQuestion);
    addQuestionButton.disabled = false;
  }
  examStartButton.disabled = false;
  searchInput.disabled = false;
  topicFilter.disabled = false;
}

initialize();
