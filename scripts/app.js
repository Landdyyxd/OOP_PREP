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

function logIn(event) {
  event.preventDefault();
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
  examStartButton.addEventListener("click", startExam);
  examSubmitButton.addEventListener("click", finishExam);
  document.getElementById("examQuitBtn").addEventListener("click", closeExam);

  loadCustomQuestions();
  document.getElementById("loginForm").addEventListener("submit", logIn);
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

  refreshTopics();
  renderQuestions();
}

// Встроенная база вопросов.
const questionBank = {
"2026": [
{topic:"Тема 6 · Уровень 3",title:"Что выдаст программа при цепочке вывода двух объектов?",code:`#include <iostream>
using namespace std;
class Pair {
    int a, b;
public:
    Pair(int x = 0, int y = 0) : a(x), b(y) {}
    friend ostream& operator<<(ostream& os, const Pair& p) {
        os << p.a << ":" << p.b;
        return os;
    }
};
int main() {
    Pair p1(1, 2), p2(3, 4);
    cout << p1 << " " << p2;
}`,options:["1:2 3:4","3:4 1:2","1:2","1 2 3 4"],answer:"Правильный ответ: <b>1:2 3:4</b>. Оператор &lt;&lt; возвращает ссылку на поток, поэтому можно продолжать цепочку вывода. Сначала печатается p1, затем пробел и p2."},
{topic:"Тема 7 · Уровень 3",title:"Что выведет программа со статическим счётчиком в шаблоне класса Pair?",code:`template <class X>
class Pair {
    X a, b;
public:
    static int count;
    Pair(X x1, X x2) : a(x1), b(x2) { count++; }
};
template <class X>
int Pair<X>::count = 0;
int main() {
    Pair<int> p1(1, 2), p2(3, 4);
    Pair<double> p3(1.5, 2.5);
    cout << Pair<int>::count << endl;
    cout << Pair<double>::count << endl;
    { Pair<int> p4(5, 6); }
    cout << p1.count << endl;
    cout << Pair<int>::count << endl;
}`,options:["2 1 2 2","3 2 3 3","2 1 3 3","3 1 3 3"],answer:"Правильный ответ: <b>2 1 3 3</b>. У каждого типа шаблона свой статический счётчик. Для Pair&lt;int&gt; созданы p1 и p2 — 2; для Pair&lt;double&gt; — 1. После создания p4 счётчик int становится 3. p1.count и Pair&lt;int&gt;::count обращаются к одному счётчику."},
{topic:"Тема 6 · Уровень 2",title:"Допишите Inspector::sum, который складывает закрытые поля точки благодаря дружбе классов.",code:`class Point {
    int x, y;
public:
    Point(int a = 0, int b = 0) : x(a), y(b) {}
    friend class Inspector;
};
class Inspector {
public:
    int sum(Point &p) { return ___; }
};`,options:["p.x + p.y","p.x - p.y","x + y"],answer:"Правильный ответ: <b>p.x + p.y</b>. Inspector объявлен другом Point, поэтому его методы могут обращаться к закрытым полям x и y."},
{topic:"Тема 3 · Уровень 3",title:"Оператор присваивания освобождает старую память, но не проверяет самоприсваивание. Что произойдёт при A = A?",code:"",options:["Указатель внутри параметра станет висячим","Копирование будет выполняться из уже освобождённой памяти","Возможны мусорные данные или аварийное завершение","Оператор присваивания вызовется дважды","Компилятор автоматически добавит проверку"],answer:"Правильные ответы: <b>копирование будет выполняться из уже освобождённой памяти</b> и <b>возможны мусорные данные или аварийное завершение</b>. При A = A объект сначала освобождает собственную память, а затем пытается копировать данные из неё же. Это неопределённое поведение. Защита: if (this == &p) return *this;"},
{topic:"Тема 5 · Уровень 3",title:"Какой символ вставить, чтобы функция принимала фигуру по ссылке и не срезала производный объект?",code:`class Figure {
public:
    virtual void draw() const { cout << "Figure "; }
    virtual ~Figure() {}
};
class Square : public Figure {
public:
    void draw() const { cout << "Square "; }
};
void show(const Figure___ f) { f.draw(); }
int main() { Square s; show(s); }`,options:["&","*","без символа"],answer:"Правильный ответ: <b>&</b>. Получится const Figure& f. Ссылка сохраняет динамический тип объекта и полиморфизм. Передача по значению вызвала бы срезку объекта."},
{topic:"Тема 2 · Уровень 2",title:"Что выведет программа после двух вызовов inc()?",code:`class Values {
    const int value;
    int copies;
public:
    Values(int v) : value(v), copies(0) {}
    void inc() { ++copies; }
    int get() const { return value + copies; }
};
int main() {
    Values v(7);
    v.inc(); v.inc();
    cout << v.get();
}`,options:["8","7","Ошибка компиляции","9"],answer:"Правильный ответ: <b>9</b>. value = 7, copies после двух вызовов inc() равен 2. Метод get() возвращает 7 + 2."},
{topic:"Тема 7 · Уровень 3",title:"Какие утверждения о шаблоне Vector<X, n> верны?",code:`template <class X, int n>
class Vector {
    X *coord;
    int current;
public:
    Vector() { coord = new X[n]; current = 0; }
    ~Vector() { delete[] coord; }
    void newCoord(X x) { coord[current++] = x; }
};`,options:["Vector<int,20> и Vector<int,30> — один тип","n можно использовать в new X[n]","Размер из конструктора тоже часть типа","n должен быть известен при компиляции","Vector<int,20> и Vector<int,30> — разные типы"],answer:"Правильные ответы: <b>n можно использовать в new X[n]</b>, <b>n должен быть известен при компиляции</b>, <b>Vector&lt;int,20&gt; и Vector&lt;int,30&gt; — разные типы</b>. Значение n — нетиповой параметр шаблона и является частью типа."},
{topic:"Тема 2 · Уровень 2",title:"Что выведет программа с константным членом класса?",code:`class Tag {
    const int code;
    int extra;
public:
    Tag(int c, int e) : code(c), extra(e) {}
    int total() const { return code + extra; }
};
int main() {
    Tag a(10, 4), b(2, 2);
    cout << a.total() << " " << b.total();
}`,options:["14 14","14 4","0 0","4 14"],answer:"Правильный ответ: <b>14 4</b>. Для объекта a: 10 + 4 = 14; для b: 2 + 2 = 4. const-поле инициализируется в списке инициализации."},
{topic:"Тема 4 · Уровень 2",title:"Производный объект передаётся в функцию с параметром базового класса по значению. Что выведет программа?",code:`class Point {
protected:
    int X, Y;
public:
    Point(int x=0,int y=0) { X=x; Y=y; }
    int GetX(){return X;}
    int GetY(){return Y;}
};
class Circle : public Point {
    int Radius;
public:
    Circle(int x,int y,int r):Point(x,y){Radius=r;}
};
void Print(Point p) { cout << p.GetX() << " " << p.GetY(); }
int main() { Circle c(5,6,7); Print(c); }`,options:["7","5 6","5 6 7","Ошибка компиляции"],answer:"Правильный ответ: <b>5 6</b>. При передаче по значению происходит срезка: копируется только базовая часть Point (X=5, Y=6), поле Radius не попадает в параметр."},
{topic:"Тема 3 · Уровень 3",title:"Что доступно через указатель Parent* p = &child?",code:`class Parent {
protected:
    int m_value;
public:
    const char* getName(){return "Parent";}
    int getValue(){return m_value;}
};
class Child : public Parent {
public:
    const char* getName(){return "Child";}
    int getValueDoubled(){return m_value*2;}
};
int main() {
    Child child, other;
    Parent* p = &child;
    p = &other;
}`,options:["Обратиться к p->m_value","Вызвать p->getName()","Присвоить p адрес другого Child","Вызвать p->getValueDoubled()"],answer:"Правильные ответы: <b>вызвать p-&gt;getName()</b> и <b>присвоить p адрес другого объекта Child</b>. Через Parent* доступны только открытые члены Parent. Поле protected нельзя читать извне, а метод производного класса не виден через указатель базового типа. getName() не virtual, поэтому вызовется Parent::getName()."},
{topic:"Тема 3 · Уровень 2",title:"Что выведет программа с конструктором копирования и возвратом объекта?",code:`class Probe {
public:
    Probe() { cout << "def "; }
    Probe(const Probe&) { cout << "copy "; }
};
Probe make() {
    Probe p;
    return p;
}
int main() { Probe a = make(); }`,options:["def copy","def","copy","def copy copy"],answer:"Точный ответ зависит от оптимизации NRVO. <b>Гарантированно печатается def</b>; при применении NRVO копирование не вызывается, без NRVO дополнительно будет copy. Поэтому исходный вопрос без уточнения условий компиляции не имеет единственного ответа."},
{topic:"Тема 5 · Уровень 3",title:"Что выведет программа, если dynamic_cast ссылки завершится неудачей?",code:`class Animal {
public:
    virtual void sound() {}
    virtual ~Animal() {}
};
class Cat : public Animal {};
class Dog : public Animal {};
int main() {
    Animal* a = new Dog;
    try {
        Cat& c = dynamic_cast<Cat&>(*a);
        c.sound();
    } catch (const bad_cast&) {
        cout << "bad_cast" << endl;
    }
    delete a;
}`,options:["bad_cast","Ошибка компиляции","Meow","Woof"],answer:"Правильный ответ: <b>bad_cast</b>. Фактический объект — Dog, поэтому привести его к Cat& нельзя. Неудачный dynamic_cast для ссылки выбрасывает std::bad_cast."},
{topic:"Тема 2 · Уровень 3",title:"Что выведет программа с объектом Engine внутри Car?",code:`class Engine {
    int power;
public:
    Engine(int p):power(p){cout<<"E"<<power;}
    ~Engine(){cout<<"~E"<<power;}
};
class Car {
    Engine e;
    int speed;
public:
    Car(int p,int s):e(p),speed(s){cout<<"C"<<speed;}
    ~Car(){cout<<"~C"<<speed;}
};
int main(){ Car c(120,60); cout<<"|"; }`,options:["C60E120|~E120~C60","E120C60|~E120~C60","E120C60|~C60","E120C60|~C60~E120"],answer:"Правильный ответ: <b>E120C60|~C60~E120</b>. Сначала конструируется поле Engine, затем выполняется тело конструктора Car. При уничтожении порядок обратный: сначала деструктор Car, затем поле Engine."},
{topic:"Тема 4 · Уровень 1",title:"Вставьте имя базового класса в список инициализации производного класса.",code:`class Base {
protected:
    int a;
public:
    Base(int x):a(x){}
};
class Derived : public Base {
public:
    Derived(int x):___(x){}
};`,options:["Base","Derived","public"],answer:"Правильный ответ: <b>Base</b>. Запись Derived(int x) : Base(x) вызывает конструктор базового класса."},
{topic:"Тема 7 · Уровень 3",title:"Что выведет программа с шаблонным классом Trio?",code:`template <class X>
class Pair {
protected:
    X a,b;
public:
    Pair(X x1,X x2):a(x1),b(x2){}
    X Max(){return a>b?a:b;}
    int isEqual(){return a==b?1:0;}
};
template <class X>
class Trio:public Pair<X> {
    X c;
public:
    Trio(X x1,X x2,X x3):Pair<X>(x1,x2),c(x3){}
    X third(){return c;}
    X Max3(){
        X m=Pair<X>::Max();
        return m<c?c:m;
    }
};
int main(){
    Trio<int> t(5,5,9);
    cout<<t.Max()<<endl<<t.third()<<endl;
    cout<<t.isEqual()<<endl<<t.Max3()<<endl;
}`,options:["5909","5919","9919","5519"],answer:"Правильный ответ: <b>5 9 1 9</b> (слитно: 5919). Max() = 5; third() = 9; isEqual() = 1; Max3() = 9."},
{topic:"Тема 6 · Уровень 2",title:"Как называется оператор унарного минуса?",code:`class Num {
    int v;
public:
    Num(int x=0):v(x){}
    friend Num ___(const Num &a) {
        return Num(-a.v);
    }
};`,options:["operator-","operator--","operator*"],answer:"Правильный ответ: <b>operator-</b>. Унарный минус перегружается как friend Num operator-(const Num& a)."},
{topic:"Тема 8 · Уровень 2",title:"Что выведут функции printArray и sum для двух массивов?",code:`void printArray(int a[],int n){
    for(int i=0;i<n;++i) cout<<a[i];
    cout<<" ";
}
int sum(int a[],int n){
    int s=0;
    for(int i=0;i<n;++i) s+=a[i];
    return s;
}
int main(){
    int a[3]={1,2,3}, b[2]={10,20};
    printArray(a,3); printArray(b,2);
    cout<<sum(a,3)<<" "<<sum(b,2);
}`,options:["123 1020 6 20","123 1020 6 30","123 1020 10 20","1231020 6 30"],answer:"Правильный ответ: <b>123 1020 6 30</b>. Массивы печатаются как 123 и 1020; суммы равны 6 и 30."},
{topic:"Тема 3 · Уровень 3",title:"Что выведет программа после создания и разрушения вложенного объекта Account?",code:`class Account {
    static int total;
public:
    Account(){++total;}
    ~Account(){--total;}
    static int count(){return total;}
};
int Account::total=0;
int main(){
    Account a,b;
    { Account c; }
    cout<<Account::count();
}`,options:["1","2","0","3"],answer:"Правильный ответ: <b>2</b>. После создания a и b счётчик равен 2. В блоке он становится 3, а при выходе c уничтожается и счётчик снова равен 2."},
{topic:"Тема 6 · Уровень 2",title:"Какое имя функции передать в Apply как указатель на функцию?",code:`int square(int x){return x*x;}
void Apply(int* a,int n,int(*f)(int)){
    for(int i=0;i<n;++i) a[i]=f(a[i]);
}
int main(){
    int a[3]={1,2,3};
    Apply(a,3,___);
    cout<<a[2];
}`,options:["square","square()","&a"],answer:"Правильный ответ: <b>square</b> (можно также &amp;square). Имя функции без скобок преобразуется в указатель на функцию."},
{topic:"Тема 8 · Уровень 2",title:"Что выведет reduce при сложении, умножении и поиске максимума?",code:`typedef int (*Operation)(int,int);
int add(int a,int b){return a+b;}
int mul(int a,int b){return a*b;}
int maxv(int a,int b){return a>b?a:b;}
int reduce(int a[],int n,int start,Operation op){
    int r=start;
    for(int i=0;i<n;++i) r=op(r,a[i]);
    return r;
}
int main(){
    int a[4]={2,3,4,5};
    cout<<reduce(a,4,0,add)<<" ";
    cout<<reduce(a,4,1,mul)<<" ";
    cout<<reduce(a,4,0,maxv);
}`,options:["14 120 5","6 7 250","Ошибка компиляции","14 24 5"],answer:"Правильный ответ: <b>14 120 5</b>. Сумма: 0+2+3+4+5=14; произведение: 1·2·3·4·5=120; максимум при начальном 0 равен 5. В исходном наборе вариантов правильного ответа не было — это исправлено."},
{topic:"Тема 4 · Уровень 2",title:"Какой модификатор доступа нужен, чтобы balance был закрыт от внешнего кода?",code:`class Account {
___:
    int balance;
public:
    Account():balance(0){}
    int GetBalance(){return balance;}
};`,options:["private","protected","public"],answer:"Правильный ответ: <b>private</b>. К полю имеют доступ методы класса и дружественные функции/классы. В class закрытый доступ установлен по умолчанию."},
{topic:"Тема 4 · Уровень 3",title:"Что выведет программа: изменение базовой части по значению и через указатель?",code:`class Point {
protected:
    int X,Y;
public:
    Point(int x=0,int y=0):X(x),Y(y){}
    int GetX(){return X;} int GetY(){return Y;}
    void MoveTo(int x,int y){X=x;Y=y;}
};
class Circle:public Point {
    int Radius;
public:
    Circle(int x,int y,int r):Point(x,y),Radius(r){}
};
void ByValue(Point p){p.MoveTo(90,90);}
void ByPointer(Point* p){p->MoveTo(60,60);}
int main(){
    Circle c(3,4,0);
    ByValue(c);
    cout<<c.GetX()<<" "<<c.GetY()<<" / ";
    ByPointer(&c);
    cout<<c.GetX()<<" "<<c.GetY();
}`,options:["3 4 / 60 60","90 90 / 60 60","3 4 / 3 4","60 60 / 60 60"],answer:"Правильный ответ: <b>3 4 / 60 60</b>. ByValue изменяет копию базовой части, оригинал не меняется. ByPointer получает адрес исходного объекта и меняет его координаты."},
{topic:"Тема 4 · Уровень 2",title:"Что выведет программа после копирования Circle в отдельный объект Point?",code:`class Point {
protected:
    int X,Y;
public:
    Point(int x=0,int y=0):X(x),Y(y){}
    int GetX(){return X;} int GetY(){return Y;}
    void SetY(int y){Y=y;}
};
class Circle:public Point {
    int Radius;
public:
    Circle(int x,int y,int r):Point(x,y),Radius(r){}
    int GetR(){return Radius;}
};
int main(){
    Circle c(5,6,7);
    Point p=c;
    p.SetY(99);
    cout<<p.GetX()<<" "<<p.GetY()<<" / ";
    cout<<c.GetX()<<" "<<c.GetY()<<" "<<c.GetR();
}`,options:["5 6 / 5 6 7","5 99 / 5 6 7","5 99 / 5 99 7","Ошибка компиляции"],answer:"Правильный ответ: <b>5 99 / 5 6 7</b>. Point p = c создаёт отдельный базовый объект. Изменение p не влияет на c."},
{topic:"Тема 5 · Уровень 2",title:"Как обратиться к виртуальному методу через элемент массива указателей?",code:`class Shape {
public:
    virtual void draw() const=0;
    virtual ~Shape(){}
};
class Circle:public Shape { public: void draw() const{cout<<"C";} };
class Square:public Shape { public: void draw() const{cout<<"S";} };
int main(){
    Shape* figs[2];
    Circle c; Square s;
    figs[0]=&c; figs[1]=&s;
    for(int i=0;i<2;++i) figs[i]___draw();
}`,options:["->",".","::"],answer:"Правильный ответ: <b>-&gt;</b>. figs[i] — указатель, поэтому используется оператор ->: figs[i]-&gt;draw()."},
{topic:"Тема 1 · Уровень 2",title:"Какие утверждения об определении статического члена класса верны?",code:"",options:["int Thing::n = 1; обычно определяют в одном .cpp","Определение обычного static-члена в заголовке может вызвать множественное определение","Любой static-член нельзя инициализировать внутри класса","Для inline static-члена C++17 допускается определение внутри класса"],answer:"Верные ответы: <b>1, 2 и 4</b>. Обычный статический член данных объявляют в классе, а определяют в одном .cpp. Начиная с C++17 можно использовать inline static и определить его прямо в классе. Для const/constexpr целочисленных членов есть отдельные правила и нюансы ODR-use."},
{topic:"Тема 5 · Уровень 3",title:"Что выведет программа, если друг-класс вызывает закрытый конструктор?",code:`class Secret {
    int code;
    Secret(int c):code(c){}
public:
    friend class Factory;
    int Get() const{return code;}
};
class Factory {
public:
    Secret Make(int c){return Secret(c);}
};
int main(){
    Factory f;
    Secret s=f.Make(42);
    cout<<s.Get();
}`,options:["Ошибка компиляции: конструктор закрыт","Неопределённое значение","42","0"],answer:"Правильный ответ: <b>42</b>. Factory объявлен другом Secret, поэтому его метод Make имеет доступ к закрытому конструктору."},
{topic:"Тема 6 · Уровень 2",title:"Что выведет программа с закрытым полем balance и методами управления?",code:`class Account {
    int balance;
public:
    Account():balance(0){}
    void put(int x){balance+=x;}
    bool take(int x){
        if(x>balance) return false;
        balance-=x; return true;
    }
    int get() const{return balance;}
};
int main(){
    Account a;
    a.put(50);
    cout<<a.take(70)<<" ";
    cout<<a.take(30)<<" ";
    cout<<a.get();
}`,options:["0 1 50","0 1 20","1 1 20","1 0 20"],answer:"Правильный ответ: <b>0 1 20</b>. После put баланс 50. take(70) возвращает false и баланс не меняет. take(30) возвращает true, остаток — 20."},
{topic:"Тема 5 · Уровень 3",title:"Что выведет программа, если виртуальный метод вызывается из деструкторов? Запишите четыре слова через пробел.",code:`#include <iostream>
using namespace std;

class Base {
public:
    virtual ~Base() { bye(); }
    virtual void bye() { cout << "Base bye" << endl; }
};

class Derived : public Base {
public:
    ~Derived() { bye(); }
    void bye() { cout << "Derived bye" << endl; }
};

int main() {
    Derived d;
    return 0;
}`,options:[],answer:"Ответ: <b>Derived bye Base bye</b>. Сначала работает ~Derived(), и bye() вызывает Derived::bye. Затем работает ~Base(), и на этом этапе вызов идёт в Base::bye. Каждая пара слов выводится на отдельной строке."},
{topic:"Тема 6 · Уровень 3",title:"Оператор + перегружен методом класса. Какое выражение вызовет ошибку компиляции?",code:`class Complex {
    double re;
public:
    Complex(double r = 0) : re(r) {}
    Complex operator+(const Complex& b) const {
        return Complex(re + b.re);
    }
};

int main() {
    Complex c(1.5);
    Complex d = c + 2.5;
    return 0;
}`,options:["2.5 + c", "c + Complex(2.5)", "c + 2.5", "Complex(2.5) + c"],answer:"Ответ: <b>2.5 + c</b>. Слева стоит double, поэтому метод Complex::operator+ вызвать нельзя. В выражении c + 2.5 левый операнд уже Complex, а правый неявно преобразуется конструктором Complex(double)."},
{topic:"Тема 5 · Уровень 3",title:"Что выведет программа при удалении Derived через Base* с невиртуальным деструктором?",code:`#include <iostream>
using namespace std;

class Base {
public:
    ~Base() { cout << "~Base "; }
};

class Derived : public Base {
public:
    ~Derived() { cout << "~Derived "; }
};

int main() {
    Base* p = new Derived;
    delete p;
    cout << endl;
    return 0;
}`,options:["~Derived ~Base", "~Base ~Derived", "~Derived", "~Base"],answer:"Ответ: <b>Неопределённое поведение</b>. В вариантах на фото нет корректного ответа по стандарту C++. Объект создан как Derived и удаляется через Base* с невиртуальным деструктором. Даже если на конкретном компиляторе видно ~Base, этот вывод не гарантирован."},
{topic:"Тема 3 · Уровень 3",title:"Класс не определяет конструктор копирования. Что произойдёт после b.setValue(1, 9) и при выходе объектов из области видимости?",code:`#include <iostream>
using namespace std;

class Massiv {
    int* m_array;
    int m_length;
public:
    Massiv(int length) {
        m_array = new int[length];
        m_length = length;
        for (int i = 0; i < length; ++i)
            m_array[i] = 0;
    }
    ~Massiv() { delete[] m_array; }
    void setValue(int index, int value) { m_array[index] = value; }
    int getValue(int index) const { return m_array[index]; }
};

int main() {
    Massiv a(3);
    a.setValue(1, 5);
    Massiv b = a;
    b.setValue(1, 9);
    cout << a.getValue(1);
    return 0;
}`,options:["Будут созданы два разных буфера, и каждый деструктор освободит свой", "Будет создана копия массива, поэтому a.getValue(1) останется равным 5", "Программа не скомпилируется: объекты с указателями копировать нельзя", "Оба объекта будут указывать на один буфер: a.getValue(1) вернёт 9, а при удалении объектов буфер освободится дважды"],answer:"Ответ: <b>Оба объекта указывают на один буфер</b>. Неявный конструктор копирует адрес из m_array. До освобождения памяти a.getValue(1) считывает 9. При выходе из main оба деструктора пытаются освободить один буфер, что приводит к неопределённому поведению."},
{topic:"Тема 3 · Уровень 1",title:"Что выведет программа, использующая inline-методы? Запишите два числа через пробел.",code:`#include <iostream>
using namespace std;

class Calc {
    int total;
public:
    Calc() : total(0) {}
    void add(int v) { total += v; }
    int twice() const { return total * 2; }
    int get() const;
};

inline int Calc::get() const { return total; }

int main() {
    Calc c;
    c.add(2);
    c.add(3);
    c.add(4);
    cout << c.get() << " " << c.twice() << endl;
    return 0;
}`,options:["9 0", "9 9", "5 10", "9 18"],answer:"Ответ: <b>9 18</b>. После трёх вызовов add значение total равно 2 + 3 + 4 = 9. twice() возвращает удвоенное значение, то есть 18."},
{topic:"Тема 7 · Уровень 3",title:"Вставьте имя конструктора шаблона, определяемого вне класса.",code:`template <class X>
class Pair {
    X a, b;
public:
    Pair(X x1, X x2);
};

template <class X>
Pair<X>::___(X x1, X x2) : a(x1), b(x2) {}`,options:["Вставка кода"],answer:"Ответ: <b>Pair</b>. Перед :: уже указан класс Pair&lt;X&gt;. После :: ставится имя конструктора Pair без списка аргументов шаблона."},
{topic:"Тема 6 · Уровень 1",title:"Как выглядит предварительное объявление класса Circle?",code:``,options:["Circle class;", "class Circle;", "class Circle {};", "class Circle();"],answer:"Ответ: <b>class Circle;</b>. Такое объявление вводит имя Circle как неполный тип. Запись с телом в фигурных скобках уже является определением класса."},
{topic:"Тема 6 · Уровень 2",title:"Допишите оператор вывода: поля объекта Pair должны быть напечатаны через пробел.",code:`class Pair {
    int a, b;
public:
    Pair(int A = 0, int B = 0) : a(A), b(B) {}
    friend ostream& operator<<(ostream& os, const Pair& p) {
        os << ___;
        return os;
    }
};`,options:["Вставка кода"],answer:"Ответ: <b>p.a &lt;&lt; &quot; &quot; &lt;&lt; p.b</b>. Дружественная функция читает закрытые поля через параметр p. Возвращаемый поток os позволяет продолжать цепочку вывода."},
{topic:"Тема 7 · Уровень 2",title:"Что выведет minOf, если в одном вызове тип задан явно, а в другом char приведён к int?",code:`#include <iostream>
using namespace std;

template <class X>
X minOf(X a, X b) {
    return a < b ? a : b;
}

int main() {
    int i = minOf<int>('a', 100);
    int j = minOf((int)'z', 90);
    cout << i << endl;
    cout << j << endl;
    return 0;
}`,options:["97 90", "97 100", "97 122", "90 97"],answer:"Ответ: <b>97 90</b>. При ASCII-совместимой кодировке &#x27;a&#x27; преобразуется в 97, а &#x27;z&#x27; — в 122. Сравниваются пары 97 и 100, затем 122 и 90. Оба результата выводятся как int."},
{topic:"Тема 8 · Уровень 2",title:"Какая операция Stack возвращает информацию об объекте, не изменяя его?",code:`class Stack {
    int data[100];
    int n;
public:
    Stack() : n(0) {}
    void push(int v) { data[n++] = v; }
    int pop() { return data[--n]; }
    void clear() { n = 0; }
    int size() const { return n; }
};`,options:["Stack()", "clear()", "push(int)", "size()"],answer:"Ответ: <b>size()</b>. size() читает количество элементов и объявлен const. push() и clear() меняют состояние, а Stack() конструирует объект."},
{topic:"Тема 7 · Уровень 2",title:"Какие определения конструктора шаблона класса Pair допустимы? Выберите все верные варианты.",code:`template <class X>
class Pair {
    X a, b;
public:
    Pair(X x1, X x2);
    X Min();
};`,options:["template <class X> inline Pair<X>::Pair(X x1, X x2) : a(x1), b(x2) {}", "template <class X> Pair::Pair(X x1, X x2) : a(x1), b(x2) {}", "template <class X> Pair<X>::Pair<X>(X x1, X x2) : a(x1), b(x2) {}", "template <class X> Pair<X>::Pair(X x1, X x2) : a(x1), b(x2) {}", "Pair<X>::Pair(X x1, X x2) : a(x1), b(x2) {}"],answer:"Ответ: <b>Варианты 1 и 4</b>. Для определения вне шаблона класса нужен template &lt;class X&gt; и квалификатор Pair&lt;X&gt;::. Имя конструктора пишется Pair. Ключевое слово inline здесь допустимо, но необязательно."},
{topic:"Тема 5 · Уровень 1",title:"Как объявляется чисто виртуальная функция?",code:``,options:["virtual void Show() = null;", "virtual void Show() {} = 0;", "virtual void Show() = 0;", "void Show() = 0;"],answer:"Ответ: <b>virtual void Show() = 0;</b>. Спецификатор = 0 делает виртуальную функцию чисто виртуальной. Чтобы класс-наследник стал конкретным, он должен получить обычное переопределение этого метода."},
{topic:"Тема 5 · Уровень 2",title:"Что напечатает программа при удалении объекта через указатель на базу с виртуальным деструктором?",code:`#include <iostream>
using namespace std;

class Base {
public:
    virtual ~Base() { cout << "destroy Base" << endl; }
};

class Derived : public Base {
public:
    ~Derived() { cout << "destroy Derived" << endl; }
};

int main() {
    Base* p = new Derived;
    delete p;
    return 0;
}`,options:[],answer:"Ответ: <b>destroy Derived, затем destroy Base</b>. Виртуальный деструктор Base обеспечивает вызов деструктора фактического типа. После тела ~Derived автоматически разрушается базовая часть."},
{topic:"Тема 3 · Уровень 2",title:"Какие два числа выведет программа с цепочкой вызовов add?",code:`#include <iostream>
using namespace std;

class Value {
    int v;
public:
    Value(int v) { this->v = v * 2; }
    Value& add(int v) { this->v += v; return *this; }
    int get() const { return v; }
};

int main() {
    Value a(3);
    a.add(2).add(5);
    Value b(1);
    a.add(b.get());
    cout << a.get() << " " << b.get() << endl;
    return 0;
}`,options:[],answer:"Ответ: <b>15 2</b>. У a начальное значение 6, у b — 2. add возвращает ссылку на a, поэтому оба вызова изменяют тот же объект. Итог для a: 6 + 2 + 5 + 2 = 15."},
{topic:"Тема 4 · Уровень 2",title:"Что выведет программа, если конструктор передаёт в базовый класс частное и остаток? Укажите три числа через пробел.",code:`#include <iostream>
using namespace std;

class BaseClass {
    int i, j;
public:
    BaseClass(int ii, int jj) { i = ii; j = jj; }
    int GetI() { return i; }
    int GetJ() { return j; }
};

class DerivedClass : public BaseClass {
    int n;
public:
    DerivedClass(int nn);
    int GetN() { return n; }
};

DerivedClass::DerivedClass(int nn) : BaseClass(nn / 2, nn % 2) {
    n = nn;
}

int main() {
    DerivedClass obj(15);
    cout << obj.GetI() << " ";
    cout << obj.GetJ() << " ";
    cout << obj.GetN();
    return 0;
}`,options:[],answer:"Ответ: <b>7 1 15</b>. 15 / 2 при целочисленном делении даёт 7, а 15 % 2 даёт 1. Поле производного класса n получает исходное значение 15."},
{topic:"Тема 8 · Уровень 3",title:"Почему операции включают в определение типа данных? Выберите все верные утверждения.",code:``,options:["Если пользователь обращается к полям напрямую, изменение представления ломает его программы", "Если пользователь работает только через операции, изменение представления требует переписать только операции", "Чем больше полей открыто, тем полнее абстракция данных", "Наличие операций позволяет отложить окончательный выбор структуры данных", "Абстракция данных запрещает использовать встроенные типы"],answer:"Ответ: <b>Варианты 1, 2 и 4</b>. Клиентский код зависит от открытого интерфейса. Если сигнатуры и поведение операций сохранены, внутреннее представление можно изменить внутри реализации."},
{topic:"Тема 7 · Уровень 3",title:"Что выведет программа со статическим счётчиком, который уменьшается в деструкторе шаблона класса?",code:`#include <iostream>
using namespace std;

template <class X>
class Item {
    X v;
public:
    static int live;
    Item(X x) : v(x) { live++; }
    ~Item() { live--; }
    X value() { return v; }
};

template <class X>
int Item<X>::live = 0;

int main() {
    Item<int> a(1);
    {
        Item<int> b(2);
        Item<double> c(3.5);
        cout << Item<int>::live << endl;
        cout << Item<double>::live << endl;
    }
    cout << Item<int>::live << endl;
    return 0;
}`,options:[],answer:"Ответ: <b>2 1 1</b>. Внутри блока живы два Item&lt;int&gt; и один Item&lt;double&gt;. По выходе из блока b и c уничтожаются. Остаётся только a, поэтому последний вывод — 1."},
{topic:"Тема 4 · Уровень 3",title:"Что выведет программа при создании массива из двух объектов класса B, производного от A?",code:`#include <iostream>
using namespace std;

class A {
public:
    A() { cout << "a"; }
    ~A() { cout << "d"; }
};

class B : public A {
public:
    B() { cout << "b"; }
    ~B() { cout << "e"; }
};

int main() {
    B arr[2];
    return 0;
}`,options:["aabbddee", "ababeded", "abbaedde", "ababdede"],answer:"Ответ: <b>ababeded</b>. Для каждого элемента сначала создаётся A, затем B. При выходе деструкторы идут от последнего элемента к первому. В каждом элементе сначала разрушается B, затем A."},
{topic:"Тема 2 · Уровень 2",title:"Какие утверждения о приведённых объявлениях верны? Выберите все верные варианты.",code:`typedef struct { double re, im; } COMPLEX;
typedef int* PINT;`,options:["COMPLEX — синоним безымянной структуры с полями re и im", "PINT pi; объявляет указатель на int", "После такого объявления переменную нужно описывать как struct COMPLEX c;", "COMPLEX можно использовать как имя типа при объявлении переменных", "typedef создаёт новый тип, несовместимый с исходным"],answer:"Ответ: <b>Варианты 1, 2 и 4</b>. typedef даёт существующему типу дополнительное имя. Записи COMPLEX c; и PINT pi; корректны. struct COMPLEX здесь не нужен: COMPLEX — псевдоним безымянной структуры."},
{topic:"Тема 3 · Уровень 1",title:"Какой оператор отделяет имя класса от имени метода при определении метода вне класса?",code:`class Vector3D {
    double x, y, z;
public:
    Vector3D(double a = 0, double b = 0, double c = 0) : x(a), y(b), z(c) {}
    Vector3D operator+(const Vector3D& b);
    double getX() const { return x; }
};

inline Vector3D Vector3D ___ operator+(const Vector3D& b) {
    return Vector3D(x + b.x, y + b.y, z + b.z);
}

int main() {
    Vector3D a(1, 1, 1), b(2, 2, 2);
    cout << (a + b).getX();
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>::</b>. Оператор разрешения области видимости указывает, что operator+ является методом Vector3D. В определении пишут Vector3D::operator+."},
{topic:"Тема 8 · Уровень 1",title:"Как называется процесс разбиения программы на модули, взаимодействующие через определённые интерфейсы?",code:``,options:["Вставка слова"],answer:"Ответ: <b>декомпозиция</b>. Декомпозиция разбивает задачу или программу на части. Взаимодействие частей задаётся их интерфейсами."},
{topic:"Тема 6 · Уровень 1",title:"Вставьте тип возвращаемого значения функции IsInside, которая отвечает, лежит ли точка внутри окружности.",code:`class Circle;
class Point {
    int x, y;
public:
    Point(int a = 0, int b = 0) : x(a), y(b) {}
    friend ___ IsInside(Circle& c, Point& p);
};

class Circle {
    int cx, cy, r;
public:
    Circle(int a, int b, int R) : cx(a), cy(b), r(R) {}
    friend bool IsInside(Circle& c, Point& p);
};`,options:["Вставка кода"],answer:"Ответ: <b>bool</b>. Результат проверки — true или false. Одинаковая friend-декларация в обоих классах даёт одной функции доступ к их закрытым полям."},
{topic:"Тема 6 · Уровень 2",title:"Вставьте имя функции, которая объявлена другом классов Point и Circle.",code:`class Circle;
class Point {
    int x, y;
public:
    Point(int a = 0, int b = 0) : x(a), y(b) {}
    friend bool IsInside(Circle& c, Point& p);
};

class Circle {
    int cx, cy, r;
public:
    Circle(int a, int b, int R) : cx(a), cy(b), r(R) {}
    friend bool IsInside(Circle& c, Point& p);
};

bool IsInside(Circle& c, Point& p) {
    int dx = c.cx - p.x;
    int dy = c.cy - p.y;
    return dx * dx + dy * dy <= c.r * c.r;
}

int main() {
    Circle c(0, 0, 5);
    Point p(3, 4);
    cout << ___(c, p);
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>IsInside</b>. IsInside — свободная функция, которой оба класса предоставили доступ. Вызываем её с c и p. У точки расстояние от центра равно 5, поэтому проверка с &lt;= даёт true."},
{topic:"Тема 4 · Уровень 3",title:"Какие утверждения о совместимости типов при открытом наследовании верны? Выберите все верные варианты.",code:``,options:["При присваивании объекта базового класса объекту производного поля производного заполняются нулями", "При присваивании объекта производного класса объекту базового копируются только поля базового", "Указатель на базовый класс можно присвоить указателю на производный без явного приведения", "Объект производного класса можно передать в функцию, параметр которой имеет тип базового класса", "Указатель на производный класс можно присвоить указателю на базовый"],answer:"Ответ: <b>Варианты 2, 4 и 5</b>. При передаче базового объекта по значению и обычном присваивании копируется базовая часть. Указатель Derived* неявно приводится к Base* при доступном и однозначном наследовании. Обратного неявного преобразования нет."},
{topic:"Тема 4 · Уровень 2",title:"Вставьте имя класса, которому принадлежит определяемый вне класса конструктор.",code:`class Base {
protected:
    int a;
public:
    Base(int x) : a(x) {}
};

class Derived : public Base {
public:
    Derived(int x);
};

___::Derived(int x) : Base(x) {}`,options:["Вставка кода"],answer:"Ответ: <b>Derived</b>. В определении Derived::Derived имя слева от :: указывает класс, которому принадлежит конструктор. Base(x) отдельно инициализирует базовый подобъект."},
{topic:"Тема 2 · Уровень 3",title:"Что выведет программа с массивом объектов и отдельным объектом, созданным с параметром?",code:`#include <iostream>
using namespace std;

class Item {
    int id;
public:
    Item() : id(0) { cout << "c" << id; }
    Item(int i) : id(i) { cout << "p" << id; }
    ~Item() { cout << "d" << id; }
};

int main() {
    Item a[3];
    Item b(5);
    cout << "|";
    return 0;
}`,options:["c0c0c0p5|d0d0d0d5", "c0c0c0p5|d5d0d0", "p0p0p0p5|p5d0d0d0", "c0c0c0p5|d5d0d0d0"],answer:"Ответ: <b>c0c0c0p5|d5d0d0d0</b>. Три элемента создаются конструктором по умолчанию. b создаётся последним и разрушается первым, после чего разрушаются три элемента массива в обратном порядке."},
{topic:"Тема 3 · Уровень 3",title:"Какие значения счётчиков копирования и присваивания будут напечатаны?",code:`#include <iostream>
using namespace std;

class Tracked {
    int v;
public:
    static int copies;
    static int assigns;
    Tracked(int a = 0) : v(a) {}
    Tracked(const Tracked& o) : v(o.v) { ++copies; }
    Tracked& operator=(const Tracked& o) {
        v = o.v;
        ++assigns;
        return *this;
    }
    int get() const { return v; }
};

int Tracked::copies = 0;
int Tracked::assigns = 0;

int main() {
    Tracked a(1);
    Tracked b = a;
    Tracked c;
    c = a;
    Tracked d(a);
    b = d;
    cout << Tracked::copies << " " << Tracked::assigns << endl;
    return 0;
}`,options:["3 3", "3 2", "2 3", "2 2"],answer:"Ответ: <b>2 2</b>. Объявления b и d создают новые объекты через конструктор копирования. Строки c = a и b = d вызывают присваивание существующим объектам."},
{topic:"Тема 4 · Уровень 2",title:"В массиве указателей на базовый класс хранятся адреса объектов Point и Circle. Что выведет программа?",code:`#include <iostream>
using namespace std;

class Point {
protected:
    int X, Y;
public:
    Point(int x = 0, int y = 0) { X = x; Y = y; }
    int GetX() { return X; }
    int GetY() { return Y; }
    void MoveTo(int nx, int ny) { X = nx; Y = ny; }
};

class Circle : public Point {
    int Radius;
public:
    Circle(int x, int y, int r) : Point(x, y) { Radius = r; }
    int GetR() { return Radius; }
};

int main() {
    Point p(1, 2);
    Circle c(3, 4, 5);
    Point* arr[2];
    arr[0] = &p;
    arr[1] = &c;
    for (int i = 0; i < 2; ++i) {
        arr[i]->MoveTo(arr[i]->GetX() + 10, arr[i]->GetY() + 10);
    }
    cout << p.GetX() << " " << p.GetY() << " / ";
    cout << c.GetX() << " " << c.GetY() << " / " << c.GetR();
    return 0;
}`,options:["1 2 / 3 4 / 5", "11 12 / 13 14 / 5", "11 12 / 13 14 / 15", "11 12 / 3 4 / 5"],answer:"Ответ: <b>11 12 / 13 14 / 5</b>. Оба указателя ведут к исходным объектам. Цикл добавляет 10 к обеим координатам каждого объекта. Радиус не затрагивается."},
{topic:"Тема 8 · Уровень 2",title:"Вставьте выражение, которое получает размер стека через его открытый интерфейс.",code:`class Stack {
    int data[100];
    int n;
public:
    Stack() : n(0) {}
    void push(int v) { data[n++] = v; }
    int pop() { return data[--n]; }
    int size() const { return n; }
};

int main() {
    Stack s;
    s.push(1);
    s.push(2);
    s.push(3);
    cout << ___;
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>s.size()</b>. size() — открытая операция объекта s. Она возвращает количество элементов и скрывает внутреннее поле n."},
{topic:"Тема 3 · Уровень 2",title:"Где указывается inline, если тело метода определено вне класса?",code:``,options:["Перед типом возвращаемого значения в определении функции", "После списка параметров перед телом функции", "Внутри класса перед прототипом метода", "После имени класса перед операцией ::"],answer:"Ответ: <b>Перед типом возвращаемого значения в определении функции</b>. Например, inline int Calc::get() const { return total; }. Спецификатор входит в последовательность спецификаторов объявления, перед квалифицированным именем функции. Его также можно указать в объявлении метода."},
{topic:"Тема 7 · Уровень 1",title:"Вставьте возвращаемый тип функции min, чтобы результат имел тип первого аргумента.",code:`template <class X1, class X2>
___ min(X1 a, X2 b) {
    return a < (X1)b ? a : (X1)b;
}`,options:["Вставка кода"],answer:"Ответ: <b>X1</b>. Первый аргумент имеет тип X1. Вторая величина приводится к X1 и перед сравнением, и в ветке, где она возвращается."},
{topic:"Тема 6 · Уровень 3",title:"Что выведет дружественный оператор <<, который проходит по цепочке узлов Node?",code:`#include <iostream>
using namespace std;

class Node {
    int value;
    Node* next;
public:
    Node(int v, Node* n = 0) : value(v), next(n) {}
    friend ostream& operator<<(ostream& os, const Node& n);
};

ostream& operator<<(ostream& os, const Node& n) {
    const Node* cur = &n;
    while (cur != 0) {
        os << cur->value;
        cur = cur->next;
        if (cur != 0)
            os << "-";
    }
    return os;
}

int main() {
    Node c(3);
    Node b(2, &c);
    Node a(1, &b);
    cout << a;
    return 0;
}`,options:["3-2-1", "123", "1 2 3", "1-2-3"],answer:"Ответ: <b>1-2-3</b>. Обход начинается у a и по next идёт к b, затем к c. Дефис выводится только между узлами: после c следующий узел отсутствует."},
{topic:"Тема 2 · Уровень 3",title:"Вставьте вызов метода, на результат которого делится скалярное произведение при вычислении проекции.",code:`class Vector3D {
    double x, y, z;
public:
    double mod() const { return sqrt(x * x + y * y + z * z); }

    double projection(const Vector3D& r) const {
        return (x * r.x + y * r.y + z * r.z) / ___;
    }
};`,options:["Вставка кода"],answer:"Ответ: <b>r.mod()</b>. Скалярная проекция текущего вектора на направление r равна их скалярному произведению, делённому на длину r. Формула применима при ненулевом r."},
{topic:"Тема 5 · Уровень 2",title:"Какое слово нужно вставить, чтобы вызов area() через указатель Shape* выбрал реализацию Square?",code:`class Shape {
public:
    ___ double area() const { return 0; }
    virtual ~Shape() {}
};

class Square : public Shape {
    double side;
public:
    Square(double s = 0) : side(s) {}
    double area() const { return side * side; }
};

int main() {
    Square s(3);
    Shape* p = &s;
    cout << p->area();
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>virtual</b>. После объявления Shape::area виртуальной вызов через Shape* определяется фактическим типом объекта. Здесь выполняется Square::area."},
{topic:"Тема 3 · Уровень 2",title:"В каких случаях вызывается конструктор копирования? Выберите все подходящие случаи.",code:``,options:["При вызове конструктора по умолчанию", "При передаче объекта в функцию по значению", "При создании временного объекта в момент возврата объекта из функции", "При присваивании уже существующему объекту, b = a;", "При инициализации объекта другим объектом: Pair B = A;"],answer:"Ответ: <b>Типовые случаи — варианты 2, 3 и 5</b>. В 5 явно создаётся новый объект из существующего. В 2 копирование происходит, например, при передаче lvalue того же типа. В 3 вызов копирования возможен, но возврат по значению также допускает перемещение или устранение копирования. Присваивание уже созданному b вызывает operator=."},
{topic:"Тема 6 · Уровень 2",title:"Что выведет программа? Дружественный оператор << выводит символьное поле Student.",code:`#include <iostream>
#include <cstring>
using namespace std;

class Student {
    char name[16];
    int mark;
public:
    Student(const char* n, int m) : mark(m) { strcpy(name, n); }
    friend ostream& operator<<(ostream& os, const Student& s) {
        os << s.name << " " << s.mark;
        return os;
    }
};

int main() {
    Student s("Ann", 5);
    cout << s;
    return 0;
}`,options:[],answer:"Ответ: <b>Ann 5</b>. Конструктор копирует строку Ann в массив name, а mark равен 5. Оператор выводит строку, пробел и оценку."},
{topic:"Тема 6 · Уровень 3",title:"Что выведет программа, если дружественный оператор << использует fixed и setprecision(3)?",code:`#include <iostream>
#include <iomanip>
using namespace std;

class Fraction {
    int num, den;
public:
    Fraction(int n, int d) : num(n), den(d) {}
    friend ostream& operator<<(ostream& os, const Fraction& f) {
        os << fixed << setprecision(3) << (double)f.num / f.den;
        return os;
    }
};

int main() {
    Fraction a(1, 8);
    cout << a;
    return 0;
}`,options:["0.1", "1.25", "0.125", "0.13"],answer:"Ответ: <b>0.125</b>. Приведение числителя к double даёт вещественное деление. При fixed точность 3 означает ровно три цифры после десятичной точки."},
{topic:"Тема 3 · Уровень 2",title:"Вставьте имя оператора, чтобы обращаться к элементу массива по индексу в квадратных скобках.",code:`class Array {
    int data[4];
public:
    Array() { for (int i = 0; i < 4; ++i) data[i] = i; }
    int& ___(int i) { return data[i]; }
};

int main() {
    Array a;
    a[2] = 10;
    cout << a[2];
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>operator[]</b>. Выражение a[2] вызывает a.operator[](2). Результат int&amp; даёт доступ к самому элементу, в том числе для записи."},
{topic:"Тема 2 · Уровень 3",title:"Вставьте тип поля val, чтобы Node мог хранить связь с ещё не определённым типом Value.",code:`struct Value;

struct Node {
    ___ val;
    Node* next;
};`,options:["Вставка кода"],answer:"Ответ: <b>Value*</b>. Для поля-указателя достаточно предварительного объявления Value. Поле по значению типа Value потребовало бы полного определения типа."},
{topic:"Тема 2 · Уровень 2",title:"Добавьте параметр для третьей координаты со значением по умолчанию, чтобы Vector3D можно было создать с одним аргументом.",code:`class Vector3D {
    double x, y, z;
public:
    Vector3D(double ix, double iy = 0, ___ = 0) : x(ix), y(iy), z(iz) {}
};`,options:["Вставка кода"],answer:"Ответ: <b>double iz</b>. Значение по умолчанию = 0 уже указано после пропуска. Параметр iz передаётся в инициализатор z(iz). При одном аргументе координаты y и z получат нули."},
{topic:"Тема 3 · Уровень 3",title:"Что выведет программа? Укажите порядок работы конструкторов и деструкторов.",code:`#include <iostream>
using namespace std;

class A {
public:
    A() { cout << "A"; }
    ~A() { cout << "~A"; }
};

class B {
public:
    B() { cout << "B"; }
    ~B() { cout << "~B"; }
};

class Outer {
    B b;
    A a;
public:
    Outer() { cout << "O"; }
    ~Outer() { cout << "~O"; }
};

int main() {
    {
        Outer o;
    }
    cout << endl;
    return 0;
}`,options:["ABO~O~B~A", "BAO~O~A~B", "BAO~A~B~O", "BAO~O~B~A"],answer:"Ответ: <b>BAO~O~A~B</b>. Члены создаются в порядке объявления: b, a. Затем выполняется тело Outer(). При разрушении сначала работает тело ~Outer(), затем уничтожаются a и b."},
{topic:"Тема 8 · Уровень 3",title:"Дана заготовка Matrix. Какие утверждения о категориях операций верны? Выберите все подходящие.",code:`class Matrix {
    double a[3][3];
public:
    Matrix();
    Matrix add(const Matrix& o) const;
    void scale(double k);
    double get(int i, int j) const;
    int rows() const;
};`,options:["get — модификатор", "rows — конструктор", "Matrix() — примитивный конструктор", "add — конструктор: по двум матрицам создаёт новую", "scale — модификатор"],answer:"Ответ: <b>Варианты 3, 4 и 5 в классификации операций АТД</b>. Matrix() создаёт исходную матрицу, add по двум матрицам строит новую, scale изменяет текущую. Термин «конструктор» в варианте 4 описывает категорию операции абстрактного типа. В синтаксисе C++ add — обычный метод с возвращаемым типом Matrix."},
{topic:"Тема 2 · Уровень 2",title:"Что выведет программа с динамическим массивом, выделяемым в конструкторе? Укажите три числа через пробел.",code:`#include <iostream>
using namespace std;

class Array {
    int* data;
    int n;
public:
    Array(int size) : data(0), n(size) { data = new int[n]; }
    ~Array() { delete[] data; }
    void set(int i, int v) { data[i] = v; }
    int get(int i) const { return data[i]; }
    int size() const { return n; }
};

int main() {
    Array a(4);
    for (int i = 0; i < a.size(); ++i)
        a.set(i, (i + 1) * (i + 1));
    cout << a.get(0) << " " << a.get(3) << " " << a.size();
    return 0;
}`,options:[],answer:"Ответ: <b>1 16 4</b>. Элементы массива равны 1, 4, 9 и 16. Выводятся первый элемент, четвёртый элемент и размер массива."},
{topic:"Тема 4 · Уровень 1",title:"Вставьте имя объекта, который можно присвоить объекту базового класса.",code:`class Point {
protected:
    int X;
    int Y;
public:
    Point(int x = 0, int y = 0) : X(x), Y(y) {}
};

class Circle : public Point {
    int Radius;
public:
    Circle(int x, int y, int r) : Point(x, y), Radius(r) {}
};

int main() {
    Point p;
    Circle c(1, 2, 3);
    p = ___;
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>c</b>. При p = c вызывается присваивание Point с базовой частью c. В p попадут X = 1 и Y = 2. Поле Radius относится к Circle."},
{topic:"Тема 8 · Уровень 1",title:"Дополните формулировку: абстракция данных состоит из набора объектов и набора чего?",code:``,options:["Вставка слова"],answer:"Ответ: <b>операций</b>. Операции задают, как работать с объектами абстрактного типа. Конкретное внутреннее представление скрывается за этим интерфейсом."},
{topic:"Тема 5 · Уровень 3",title:"Какое число выведет программа, суммирующая площади фигур через указатели Shape*?",code:`#include <iostream>
using namespace std;

class Shape {
public:
    virtual int area() const = 0;
    virtual ~Shape() {}
};

class Rect : public Shape {
    int w, h;
public:
    Rect(int a, int b) : w(a), h(b) {}
    int area() const { return w * h; }
};

class Square : public Shape {
    int side;
public:
    Square(int s) : side(s) {}
    int area() const { return side * side; }
};

int main() {
    Shape* shapes[3];
    shapes[0] = new Rect(2, 3);
    shapes[1] = new Square(4);
    shapes[2] = new Rect(1, 5);
    int total = 0;
    for (int i = 0; i < 3; ++i) {
        total += shapes[i]->area();
    }
    cout << total << endl;
    for (int i = 0; i < 3; ++i) {
        delete shapes[i];
    }
    return 0;
}`,options:[],answer:"Ответ: <b>27</b>. Вызовы area выбираются по фактическим типам объектов. Сумма равна 2 × 3 + 4 × 4 + 1 × 5 = 27."},
{topic:"Тема 4 · Уровень 2",title:"Вставьте имя защищённого поля, которое конструктор Derived может изменить.",code:`class Base {
protected:
    int v;
public:
    Base(int x) : v(x) {}
};

class Derived : public Base {
public:
    Derived(int x) : Base(x) {
        ___ = x * 2;
    }
    int get() { return v; }
};

int main() {
    Derived d(4);
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>v</b>. Поле v объявлено protected в Base. Метод Derived обращается к нему в собственной базовой части. Конструктор сначала вызывает Base(x), затем выполняет присваивание в своём теле."},
{topic:"Тема 6 · Уровень 3",title:"Base объявляет класс Friend своим другом. От Base наследуется Derived. Какие утверждения верны?",code:`class Friend;

class Base {
    int a;
protected:
    int b;
public:
    Base(int v = 1) : a(v), b(v + 1) {}
    friend class Friend;
};

class Derived : public Base {
    int c;
public:
    Derived(int v = 1) : Base(v), c(v + 2) {}
};

int main() {
    Derived d(2);
    return 0;
}`,options:["Friend получает доступ к private-членам Derived, потому что эти члены были private в Base", "Дружественность передаётся классам, производным от Friend", "Friend имеет доступ к private-членам Base", "Если Derived объявит другом класс Other, тот не получит доступ к private-членам Base", "Friend не получает автоматически доступ к private-членам Derived"],answer:"Ответ: <b>Варианты 3, 4 и 5</b>. Дружба даёт доступ к членам того класса, который её предоставил. Friend может обращаться к закрытым членам Base, а на собственное закрытое поле Derived::c это право не распространяется. Дружба также не наследуется потомками Friend."},
{topic:"Тема 3 · Уровень 3",title:"Поле класса и параметр конструктора называются одинаково: int w и Box(int w). Какие записи передают значение параметра полю?",code:``,options:["Box(int w) { w = w; }", "Box(int w) : w(w) {}", "Box(int w) : this->w(w) {}", "Box(int w) : this.w(w) {}", "Box(int w) { this->w = w; }"],answer:"Ответ: <b>Варианты 2 и 5</b>. В списке инициализации w слева — имя поля, а w в скобках — параметр. В теле конструктора this-&gt;w явно обозначает поле. Запись w = w присваивает параметр самому себе."},
{topic:"Тема 2 · Уровень 2",title:"Какое число выведет программа при вычислении скалярного произведения двух Vector3D?",code:`#include <iostream>
using namespace std;

class Vector3D {
    double x, y, z;
public:
    Vector3D(double a, double b, double c) : x(a), y(b), z(c) {}
    double dot(Vector3D r) const { return x * r.x + y * r.y + z * r.z; }
};

int main() {
    Vector3D a(1, 2, 3);
    Vector3D b(4, 5, 6);
    cout << a.dot(b);
    return 0;
}`,options:["Ошибка компиляции", "32", "26", "45"],answer:"Ответ: <b>32</b>. Скалярное произведение равно 1 × 4 + 2 × 5 + 3 × 6 = 32. Метод класса может обращаться к закрытым полям другого объекта этого класса."},
{topic:"Тема 3 · Уровень 2",title:"Какой спецификатор нужен, чтобы метод fsx можно было вызывать через имя класса без создания объекта?",code:`class X {
    int x1, x2;
    static int sx1, sx2;
public:
    ___ void fsx(int k, int l) {
        sx1 = k;
        sx2 = l;
    }
    static int getSx1() { return sx1; }
};

int X::sx1 = 1;
int X::sx2 = 2;

int main() {
    X::fsx(3, 4);
    cout << X::getSx1();
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>static</b>. Статический метод можно вызвать как X::fsx(...). У такого метода нет указателя this, но он может использовать статические поля класса."},
{topic:"Тема 8 · Уровень 1",title:"Дополните второй принцип декомпозиции: каждая подзадача может быть решена ___ от остальных.",code:``,options:["Вставка слова"],answer:"Ответ: <b>независимо</b>. Слабая связанность и чёткие интерфейсы дают возможность менять реализацию одного модуля без изменения других."},
{topic:"Тема 7 · Уровень 3",title:"Что выведет программа, если в одном вызове minOf тип задан как char, а в другом — как double?",code:`#include <iostream>
using namespace std;

template <class X>
X minOf(X a, X b) {
    return a < b ? a : b;
}

int main() {
    cout << minOf<char>(65, 97) << endl;
    cout << minOf<double>(3, 2.5) << endl;
    return 0;
}`,options:["z 2.5", "A 3", "65 2.5", "A 2.5"],answer:"Ответ: <b>A 2.5</b>. В ASCII-совместимой кодировке результат типа char с кодом 65 выводится как A. Во втором вызове сравниваются 3.0 и 2.5, поэтому выводится 2.5."},
{topic:"Тема 3 · Уровень 2",title:"Что выведет программа после присваивания объектов с указателем? Запишите два числа через пробел.",code:`#include <iostream>
using namespace std;

class Holder {
    int* p;
public:
    Holder(int v = 0) { p = new int(v); }
    void set(int v) { *p = v; }
    int get() const { return *p; }
};

int main() {
    Holder a(1), b(2);
    b = a;
    a.set(9);
    int x = b.get();
    b.set(4);
    cout << x << " " << a.get() << endl;
    return 0;
}`,options:["1 4", "9 4", "1 2", "9 2"],answer:"Ответ: <b>9 4</b>. После b = a указатели содержат один и тот же адрес. После a.set(9) x получает 9, затем b.set(4) меняет общую ячейку на 4. В примере память, выделенная через new, не освобождается."},
{topic:"Тема 8 · Уровень 2",title:"Как записать абстракцию данных для типа «матрица» в терминах раздела 8.5?",code:``,options:["Класс Matrix и его конструктор", "Двумерный массив double и пара индексов", "Набор матриц и набор операций: сложение, умножение, транспонирование", "Число строк и число столбцов матрицы"],answer:"Ответ: <b>Набор матриц и набор операций</b>. Абстрактный тип описывается множеством значений и операциями над ними. Способ хранения матриц относится к реализации."},
{topic:"Тема 2 · Уровень 3",title:"Вставьте инициализатор first, чтобы second гарантированно получил значение v + 1.",code:`class Pair {
    int first;
    int second;
public:
    Pair(int v) : ___, second(first + 1) {}
    int get() const { return first * 10 + second; }
};`,options:["Вставка кода"],answer:"Ответ: <b>first(v)</b>. first объявлен перед second, поэтому к моменту вычисления first + 1 уже инициализирован. Порядок определяется объявлениями полей."},
{topic:"Тема 7 · Уровень 3",title:"Сколько различных классов соответствует использованию Pair<int>, Pair<double> и снова Pair<int>?",code:`template <class X>
class Pair {
    X a, b;
public:
    Pair(X x1, X x2) : a(x1), b(x2) {}
    X Min() { return a < b ? a : b; }
};`,options:["3", "2", "1", "Ни одного: Pair остаётся шаблоном"],answer:"Ответ: <b>2</b>. Типы Pair&lt;int&gt; и Pair&lt;double&gt; являются разными специализациями. Повторное использование Pair&lt;int&gt; даёт тот же тип."},
{topic:"Тема 4 · Уровень 3",title:"Что выведет программа, если производный метод явно вызывает Base::Show()?",code:`#include <iostream>
using namespace std;

class Base {
public:
    void Show() { cout << "Base "; }
    void Hide() { cout << "BaseHide "; }
};

class Derived : public Base {
public:
    void Show() { Base::Show(); cout << "Derived "; }
    void Both() { Show(); Hide(); }
};

int main() {
    Derived d;
    d.Both();
    cout << "| ";
    d.Base::Show();
    return 0;
}`,options:["Base Derived BaseHide | Derived", "Derived Derived BaseHide | Base", "Base Derived BaseHide | Base", "Base Base BaseHide | Base"],answer:"Ответ: <b>Base Derived BaseHide | Base</b>. Both() вызывает Derived::Show(), который сначала печатает Base, затем Derived. Унаследованный Hide() печатает BaseHide. После разделителя явно вызывается Base::Show()."},
{topic:"Тема 3 · Уровень 3",title:"Что выведет программа с вложенным классом Queue::Node?",code:`#include <iostream>
using namespace std;

class Queue {
public:
    class Node {
        int value;
        Node* next;
    public:
        Node(int v = 0) : value(v), next(0) {}
        void setNext(Node* n) { next = n; }
        int get() const { return value; }
        int nextValue() const { return next ? next->get() : -1; }
    };
private:
    Node* head;
public:
    Queue() : head(0) {}
    void push(int v) {
        Node* n = new Node(v);
        n->setNext(head);
        head = n;
    }
    int first() const { return head ? head->get() : -1; }
    int second() const { return head ? head->nextValue() : -1; }
};

int main() {
    Queue q;
    q.push(1);
    q.push(2);
    q.push(3);
    Queue::Node a(7), b(8);
    a.setNext(&b);
    cout << q.first() << " " << q.second() << " "
         << a.get() << a.nextValue() << endl;
    return 0;
}`,options:["1 2 78", "3 2 78", "3 1 78", "3 2 87"],answer:"Ответ: <b>3 2 78</b>. push вставляет каждый узел в голову цепочки, так что первые значения — 3 и 2. Отдельно создаётся цепочка 7 → 8. Последние два числа выведены без пробела."},
{topic:"Тема 7 · Уровень 3",title:"Что напечатает программа, в которой метод шаблона описан вне класса?",code:`#include <iostream>
using namespace std;

template <class X>
class Pair {
    X a, b;
public:
    Pair(X x1, X x2) : a(x1), b(x2) {}
    X Max();
};

template <class X>
X Pair<X>::Max() {
    return a > b ? a : b;
}

int main() {
    Pair<double> p(1.5, 2.5);
    Pair<int> q(3, 8);
    cout << p.Max() << " " << q.Max();
    return 0;
}`,options:["2.5 8", "Ошибка компиляции", "1.5 8", "2.5 3"],answer:"Ответ: <b>2.5 8</b>. Внешнее определение Max корректно связано с Pair&lt;X&gt;. Для p максимум — 2.5, для q — 8."},
{topic:"Тема 5 · Уровень 3",title:"Что выведет программа при неудачном dynamic_cast указателя Animal* к типу Cat*?",code:`#include <iostream>
#include <string>
using namespace std;

class Animal {
    string name;
public:
    Animal(string Name) : name(Name) {}
    string getName() const { return name; }
    virtual void makeSound() { cout << "Какой-то звук" << endl; }
    virtual ~Animal() {}
};

class Cat : public Animal {
public:
    Cat(string Name) : Animal(Name) {}
    void makeSound() { cout << "Мяу-мяу" << endl; }
    void leakMilk() { cout << "Лакаю молоко" << endl; }
};

class Dog : public Animal {
public:
    Dog(string Name) : Animal(Name) {}
    void makeSound() { cout << "Гав-гав" << endl; }
    void serve() { cout << "Служу хозяину" << endl; }
};

int main() {
    Animal* a = new Dog("Шарик");
    Cat* c = dynamic_cast<Cat*>(a);
    if (c) {
        c->leakMilk();
    } else {
        cout << "не Cat" << endl;
    }
    delete a;
    return 0;
}`,options:["Программа завершится исключением", "Ошибка компиляции", "Лакаю молоко", "не Cat"],answer:"Ответ: <b>не Cat</b>. Объект имеет тип Dog, поэтому приведение указателя к Cat* возвращает nullptr. Срабатывает ветка else. Для ссылочной формы неудачное приведение привело бы к std::bad_cast."},
{topic:"Тема 8 · Уровень 2",title:"Класс Point содержит конструкторы и наблюдатели. Как назвать модификатор, который сдвигает точку на dx и dy?",code:`class Point {
    int x, y;
public:
    Point() : x(0), y(0) {}
    Point(int a, int b) : x(a), y(b) {}
    int getX() const { return x; }
    int getY() const { return y; }
    void ___(int dx, int dy) { x += dx; y += dy; }
};`,options:["Вставка кода"],answer:"Ответ: <b>move</b>. Подойдёт осмысленное имя move или shift. Метод сдвигает точку на заданные приращения и меняет её поля, поэтому относится к модификаторам."},
{topic:"Тема 7 · Уровень 2",title:"Какие утверждения о шаблонах и макроподстановках верны? Выберите все подходящие варианты.",code:``,options:["Шаблон функции позволяет описать алгоритм один раз для разных типов", "Шаблон нельзя применить к типу, созданному пользователем", "Шаблоны обеспечивают контроль типов, а макроподстановка — нет", "Тело макроса подставляется в каждом месте его использования", "Макрос всегда порождает отдельную функцию с проверкой типов"],answer:"Ответ: <b>Варианты 1, 3 и 4</b>. Компилятор проверяет типы при инстанцировании шаблона, включая пользовательские типы. Макросы раскрываются препроцессором заменой токенов. Проверка типов уже раскрытого кода происходит позднее."},
{topic:"Тема 7 · Уровень 1",title:"Явно укажите тип аргумента шаблона, чтобы min принимал 'a' и 100 и сравнивал их как int.",code:`template <class X>
X min(X a, X b) {
    return a < b ? a : b;
}

int main() {
    int j = min___('a', 100);
    std::cout << j;
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>&lt;int&gt;</b>. При неявном выводе первый аргумент предлагает char, а второй — int. В min&lt;int&gt;(&#x27;a&#x27;, 100) тип уже выбран, поэтому char преобразуется в int."},
{topic:"Тема 6 · Уровень 3",title:"Что выведет программа, где дружественный operator+ позволяет записать 2.5 + c?",code:`#include <iostream>
using namespace std;

class Complex {
    double re;
public:
    Complex(double r = 0) : re(r) {}
    friend Complex operator+(const Complex& a, const Complex& b) {
        return Complex(a.re + b.re);
    }
    double get() const { return re; }
};

int main() {
    Complex c(1.5);
    Complex d = 2.5 + c;
    cout << d.get();
    return 0;
}`,options:["4", "1.5", "Ошибка компиляции", "2.5"],answer:"Ответ: <b>4</b>. Дружественный оператор — свободная функция, найденная по аргументу c типа Complex. Конструктор неявно преобразует 2.5 в Complex, после чего оператор складывает 2.5 и 1.5."},
{topic:"Тема 2 · Уровень 1",title:"Вставьте модификатор доступа, чтобы поля структуры Vector3D были закрыты.",code:`struct Vector3D {
___:
    double x, y, z;
public:
    double getX() const { return x; }
};`,options:["Вставка кода"],answer:"Ответ: <b>private</b>. У struct доступ по умолчанию public. Здесь нужен явный private перед полями, а public ниже оставляет getX() доступным извне."},
{topic:"Тема 2 · Уровень 1",title:"Вставьте имя метода, через который пользователь задаёт координату x.",code:`class Vector3D {
    double vec[3];
public:
    void setX(double newX) { vec[0] = newX; }
    double getX() const { return vec[0]; }
};

int main() {
    Vector3D a;
    a.___(7.0);
    cout << a.getX();
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>setX</b>. Метод setX() записывает 7.0 в закрытый элемент vec[0]. Следующий вызов getX() возвращает это значение."},
{topic:"Тема 5 · Уровень 2",title:"Вставьте спецификатор, чтобы show() производного класса совпал по сигнатуре с виртуальным методом базового класса.",code:`class Base {
public:
    virtual void show() const { cout << "Base "; }
    virtual ~Base() {}
};

class Derived : public Base {
public:
    void show() ___ { cout << "Derived "; }
};

int main() {
    Derived d;
    Base* p = &d;
    p->show();
    return 0;
}`,options:["Вставка кода"],answer:"Ответ: <b>const</b>. Квалификатор const должен совпадать у базового и производного методов. После его добавления вызов через Base* напечатает Derived. Запись const override дополнительно попросит компилятор проверить переопределение."},
{"topic": "Тема 2 · Уровень 1", "title": "Вставьте ключевое слово, чтобы поля x, y, z по умолчанию были закрыты и открытым оставался только метод mod().", "code": "___ Vector3D {\n    double x, y, z;\npublic:\n    double mod();\n};", "options": ["Вставка кода"], "answer": "Ответ: <b>class</b>. У class члены до первого спецификатора доступа закрыты по умолчанию. Метка public делает метод mod() открытым."},
{"topic": "Тема 4 · Уровень 2", "title": "Какие пары «модификатор наследования — доступ члена в производном классе» соответствуют таблице из лекции? Выберите все подходящие.", "code": "", "options": ["public-наследование, private-член → private", "private-наследование, public-член → private", "protected-наследование, public-член → private", "private-наследование, protected-член → недоступен", "public-наследование, protected-член → protected"], "answer": "Верные ответы: <b>2 и 5</b>. При private-наследовании открытые и защищённые члены базового класса становятся закрытыми в производном классе. При protected-наследовании открытые члены становятся защищёнными. При public-наследовании защищённые члены сохраняют свой уровень доступа. К закрытым членам базового класса методы производного класса напрямую обращаться не могут."},
{"topic": "Тема 2 · Уровень 2", "title": "Вставьте операцию освобождения памяти, чтобы деструктор корректно удалял динамический массив.", "code": "class Massiv {\n    int* m_array;\n    int m_length;\npublic:\n    Massiv(int length) {\n        m_array = new int[length];\n        m_length = length;\n    }\n    ~Massiv() { ___ m_array; }\n};", "options": ["Вставка кода"], "answer": "Ответ: <b>delete[]</b>. Память выделена выражением new int[length], поэтому её освобождают выражением delete[] m_array."},
{"topic": "Тема 8 · Уровень 3", "title": "Два варианта поиска максимума отличаются тем, какой из равных максимальных элементов они возвращают. Какую информацию допустимо отбросить в спецификации, оставаясь в рамках абстракции через спецификацию?", "code": "", "options": ["Что максимальный элемент вообще найден", "Тип возвращаемого значения", "Какой именно из равных максимальных элементов найден", "Что массив непуст"], "answer": "Верный ответ: <b>3</b>. Спецификация может обещать возврат любого максимального элемента. Правило выбора между равными можно опустить, если пользователь функции может принять любой из них. Условие непустого массива, тип результата и гарантия его максимальности остаются частью спецификации."},
{"topic": "Тема 6 · Уровень 1", "title": "Почему программа не компилируется: что не объявлено до friend-объявления?", "code": "class Point {\n    int x, y;\npublic:\n    Point(int a = 0, int b = 0) : x(a), y(b) {}\n    friend bool IsInside(Circle &c, Point &p);\n};\n\nclass Circle {\n    int cx, cy, r;\npublic:\n    Circle(int a, int b, int R) : cx(a), cy(b), r(R) {}\n    friend bool IsInside(Circle &c, Point &p);\n};\n\nint main() {\n    Circle c(0, 0, 5);\n    Point p(3, 4);\n    return 0;\n}", "options": ["Функция не может быть другом двух классов одновременно", "Объявление friend допустимо только в разделе public", "Параметр Point &p нельзя указывать в friend-объявлении", "Класс Circle ещё не объявлен в точке объявления friend, нужен прототип class Circle;"], "answer": "Верный ответ: <b>4</b>. Перед определением Point нужно написать предварительное объявление class Circle;. Для параметра типа Circle&amp; этого достаточно. Одна функция может быть другом обоих классов, а объявление friend допустимо в любой секции доступа."},
{"topic": "Тема 1 · Уровень 2", "title": "Вставьте определение статического члена класса с начальным значением 1.", "code": "#include <iostream>\nusing namespace std;\n\nclass TBase {\n    int size;\npublic:\n    static int nw;\n    TBase() : size(0) {}\n};\n\n___ = 1;\n\nint main() {\n    cout << TBase::nw;\n    return 0;\n}", "options": ["Вставка кода"], "answer": "Ответ: <b>int TBase::nw</b>. Полная строка определения выглядит так: int TBase::nw = 1;. Объявление внутри класса указывает, что поле статическое. В определении снаружи указывают тип и имя с квалификатором TBase::."},
{"topic": "Тема 7 · Уровень 3", "title": "Вставьте тип возвращаемого значения метода Max, описанного вне класса.", "code": "template <class X>\nclass Pair {\n    X a, b;\npublic:\n    Pair(X x1, X x2) : a(x1), b(x2) {}\n    X Max();\n};\n\ntemplate <class X>\n___ Pair<X>::Max() {\n    return a > b ? a : b;\n}", "options": ["Вставка кода"], "answer": "Ответ: <b>X</b>. Метод объявлен как X Max(), поэтому его определение начинается с X Pair&lt;X&gt;::Max(). Тип X задан параметром шаблона."}
],
"2025": [
{"topic": "2025 · Шаблоны и наследование", "title": "Дан класс с полями int n; int **arr, где arr — двумерный массив n×n. Напишите конструктор, который принимает размерность и исходную матрицу и создаёт собственную копию.", "code": "class Matrix {\n    int n;\n    int **arr;\npublic:\n    // конструктор\n};", "options": [], "answer": "<pre class=\"code answer-code\">Matrix(int _n, int** _arr) : n(_n) {\n    arr = new int*[n];\n    for (int i = 0; i < n; ++i) {\n        arr[i] = new int[n];\n        for (int j = 0; j < n; ++j)\n            arr[i][j] = _arr[i][j];\n    }\n}</pre>Это глубокое копирование: выделяется память под строки и копируется каждый элемент. В полноценном классе также нужны деструктор, конструктор копирования и operator=."},
{"topic": "2025 · Наследование", "title": "Какие из присваиваний допустимы?", "code": "class A { public: A(int) {} };\nclass B : public A { public: B(int x) : A(x) {} };\nclass C : public B { public: C(int x) : B(x) {} };\nA a(1); B b(2); C c(3);", "options": ["A* p = &b;", "B* p = &a;", "A* p = &c;", "C* p = &b;"], "answer": "Допустимы <b>A* p = &b;</b> и <b>A* p = &c;</b>. Указатель на базовый класс может ссылаться на объект производного класса (upcasting). Обратное присваивание без явного безопасного преобразования недопустимо."},
{"topic": "2025 · Виртуальные функции", "title": "Что будет выведено?", "code": "class A {\nprotected: int x;\npublic:\n    A(int v=10):x(v){}\n    virtual void plus(){ x+=10; }\n    void print(){ cout<<x<<\" \"; }\n};\nclass B: public A {\npublic:\n    B(int v):A(v){}\n    void plus() override { x+=50; }\n};\nint main(){ A a; B b(20); a.print(); b.print(); A* p=&b; p->plus(); p->print(); }", "options": [], "answer": "<b>10 20 70</b>. Указатель A* указывает на объект B, а plus() виртуальный, поэтому вызывается B::plus(). Метод print() не виртуальный, но он печатает текущее значение x."},
{"topic": "2025 · Статические члены", "title": "Что будет выведено?", "code": "class MyClass {\n    static int b;\n    int a;\npublic:\n    MyClass(int v):a(v){ b=2*a; }\n    void show(){ cout<<a<<\" \"<<b<<\" \"; }\n};\nint MyClass::b=0;\nint main(){ MyClass obj1(20); MyClass obj2(30); obj1.show(); obj2.show(); }", "options": [], "answer": "<b>20 60 30 60</b>. Поле b общее для всех объектов. После создания obj2 его значение становится 60, поэтому оба вызова show() выводят b=60."},
{"topic": "2025 · Виртуальные функции", "title": "Что будет выведено?", "code": "class A {\nprotected: int x;\npublic:\n    A(int v=0):x(v){}\n    virtual void plus(){ x+=5; }\n    void print(){ cout<<x<<\" \"; }\n};\nclass B: public A {\npublic:\n    B(int v):A(v){}\n    void plus() override { x*=5; }\n};\nint main(){ A a(30); B b(50); a.print(); b.print(); A* p=&b; p->plus(); p->print(); }", "options": [], "answer": "<b>30 50 250</b>. Виртуальный вызов p->plus() выполняет B::plus(), поэтому 50 умножается на 5."},
{"topic": "2025 · Наследование полей", "title": "Напишите B::print(), чтобы вывести оба одноимённых поля a — из A и из B.", "code": "class A {\nprotected: int a;\npublic: A(int x):a(x){}\n};\nclass B: public A {\n    int a;\npublic:\n    B(int x,int y):A(x),a(y){}\n    // print()\n};", "options": [], "answer": "<pre class=\"code answer-code\">void print() {\n    cout << A::a << \" \" << a << endl;\n}</pre>A::a обозначает унаследованное поле базового класса, а просто a — поле класса B."},
{"topic": "2025 · Наследование полей", "title": "Чему равны поля объекта b после выполнения кода?", "code": "class A {\n    int n, m;\npublic:\n    A(int x,int y):n(x),m(y){}\n};\nclass B: public A {\n    int n;\npublic:\n    B(int x,int y):A(x,y),n(y){}\n};\nint main(){ B b(0,1); }", "options": [], "answer": "<b>A::n = 0, A::m = 1, B::n = 1</b>. В B объявлено собственное поле n, которое не заменяет поле A::n, а скрывает его по обычному имени."},
{"topic": "2025 · Виртуальные функции", "title": "Что выведет программа?", "code": "class Parent {\nprotected: int x;\npublic:\n    Parent(int a=10):x(a){}\n    virtual void print(){ cout<<\"Попытка № \"<<x; }\n};\nclass Child: public Parent {\npublic:\n    Child(int a):Parent(a){}\n    void print() override { cout<<\"Попытка № \"<<x; }\n};\nint main(){ Parent* p=new Child(5); p->print(); delete p; }", "options": [], "answer": "<b>Попытка № 5</b>. print() виртуальный, поэтому вызывается Child::print(). В реальном коде у Parent должен быть виртуальный деструктор, если удаляем производный объект через Parent*."},
{"topic": "2025 · Классы и static", "title": "Опишите класс AgeMaximum: name, age и статическое поле максимального возраста среди созданных объектов. Добавьте конструктор, геттеры и сеттеры.", "code": "", "options": [], "answer": "<pre class=\"code answer-code\">class AgeMaximum {\n    string name;\n    int age;\n    static int maxAge;\npublic:\n    AgeMaximum(string n, int a):name(n),age(a) {\n        if (age > maxAge) maxAge = age;\n    }\n    string getName() const { return name; }\n    int getAge() const { return age; }\n    void setName(string n) { name = n; }\n    void setAge(int a) {\n        age = a;\n        if (age > maxAge) maxAge = age;\n    }\n    static int getMaxAge() { return maxAge; }\n};\nint AgeMaximum::maxAge = 0;</pre>Это хранит максимум среди текущих/когда-либо обновлённых значений, но не пересчитывает максимум вниз, если самый старший объект уменьшил возраст или был удалён. Для точного максимума среди живых объектов нужна дополнительная структура учёта."},
{
  "topic": "2025 · Конструкторы и наследование",
  "title": "Какие поля получат obj(2, 3) и objB(5), если B не указывает конструктор A?",
  "code": "include <iostream>\nusing namespace std;\nclass A\n{\n    int a,b;\npublic:\n    A(int _a = 10, int _b = 20) : a(_a), b(_b) {}\n};\nclass B: public A\n{\n    int c;\npublic:\n    B(int _c) : c(_c) {}\n};\nint main()\n{\n    A obj(2, 3);\n    B objB(5);\n    return 0;\n}",
  "options": [],
  "answer": "<b>obj: a = 2, b = 3. objB: A::a = 10, A::b = 20, c = 5<\/b>. Для базовой части objB не указан инициализатор. Подходит A(), поскольку оба параметра A имеют значения по умолчанию."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет objA->print(), если print и f виртуальные, а B::print вызывает A::print()?",
  "code": "#include <iostream>\nusing namespace std;\nclass A\n{\nprotected:\n    int a;\npublic:\n    A(int _a) : a(_a) {}\n    A() : a(15) {}\n    virtual int f() { return a * 10; }\n    virtual void print(){ cout << f() << ' '; }\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _b) : b(_b) {}\n    B(int _a, int _b) : A(_a), b(_b) {}\n    int f() { return a + b; }\n    void print() { A::print(); cout << ' ' << f() << ' '; }\n};\nint main()\n{\n    A *objA = new B(10, 20);\n    objA->print();\n    return 0;\n}",
  "options": [],
  "answer": "<b>30  30<\/b>. Вызов через указатель попадает в B::print(). Вызванный явно A::print() внутри всё равно вызывает виртуальную B::f(), которая возвращает 10 + 20. Затем B::print() ещё раз вызывает B::f(). Между числами два пробела."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет программа, если f невиртуальный, print виртуальный, а B явно вызывает A(_b)?",
  "code": "#include <iostream>\nusing namespace std;\nclass A\n{\n    protected:int a;\npublic:\n    A(int _a = 0) :a(_a)\n    {}\n    void f()\n    {\n        a += 10;\n    }\n    virtual void print()\n    {\n        cout << a << ' ';\n    }\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _b = 0) : A(_b), b(_b) {}\n    void f() { b += 100; }\n    void print()\n    {\n        cout << a << ' ' << b << ' ';\n    }\n};\nvoid main()\n{\n    A* objA = new A(5);\n    A* objB = new B(20);\n    objA->f();\n    objB->f();\n    objA->print();\n    objB->print();\n}",
  "options": [],
  "answer": "<b>15 30 20<\/b>. Оба вызова f() через A* выполняют A::f(). В объектах получаются a = 15 и a = 30. Для B виртуальный print() выводит и b = 20, которое не изменялось. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Классы",
  "title": "Опишите Numbers с закрытыми double-полями a, b, c, методом setValues() и выводом в формате <a, b, c>.",
  "code": "",
  "options": [],
  "answer": "<b>Запишите значения через setValues и выведите их методом print<\/b>. Поля доступны методам самого класса. Одноимённые параметры отделяются от полей с помощью this-&gt;. В примере print вызывается после setValues.<pre class=\"code answer-code\"><code>#include &lt;iostream&gt;\n\n\nclass Numbers {\n    double a, b, c;\npublic:\n    void setValues(double a, double b, double c) {\n        this-&gt;a = a;\n        this-&gt;b = b;\n        this-&gt;c = c;\n    }\n    void print() {\n        std::cout &lt;&lt; &quot;&lt;&quot; &lt;&lt; a &lt;&lt; &quot;, &quot; &lt;&lt; b &lt;&lt; &quot;, &quot; &lt;&lt; c &lt;&lt; &quot;&gt;&quot;;\n    }\n};<\/code><\/pre>"
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что выведут невиртуальные f и print через A*, если B не передаёт аргумент базовому конструктору?",
  "code": "class A {\nprotected:\n    int a;\npublic:\n    A(int _a = 0) : a(_a) {}\n    void f() { a += 10; }\n    void print() { cout << a << ' '; }\n};\nclass B : public A {\n    int b;\npublic:\n    B(int _b = 0) : b(_b) {}\n    void f() { b += 100; }\n    void print() {\n        cout << b << \"\";\n    }\n};\nvoid main() {\n    A* objA = new A(5);\n    A* objB = new B(20);\n    objA->f();\n    objB->f();\n    objA->print();\n    objB->print();\n}",
  "options": [],
  "answer": "<b>15 10<\/b>. У отдельного A значение a начинается с 5, у базового подобъекта внутри B — с 0. Оба вызова f и print через A* выбираются по типу указателя и идут в A. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Изменит ли B::f поля, если обе функции вызываются через A*? Что выведет программа?",
  "code": "class A {\nprotected:\n    int a;\npublic:\n    A(int _a = 0) : a(_a) {}\n    void f() { a += 10; }\n    void print() { cout << a << \" \"; }\n};\nclass B : public A {\nprivate:\n    int b;\npublic:\n    B(int _b = 0) :A(_b), b(_b) {}\n    void f() { a = 50; b = -50; }\n    void print() { cout << a << \" \" << b << \" \"; }\n};\nvoid main() {\n    A* objA = new A(5);\n    A* objB = new B(20);\n    objA->f();\n    objB->f();\n    objA->print();\n    objB->print();\n}",
  "options": [],
  "answer": "<b>15 30<\/b>. Невиртуальные вызовы выбираются по A*. Базовая часть B начинается с a = 20, поскольку B вызывает A(_b). A::f добавляет 10, а B::f не вызывается. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет виртуальный print после невиртуального f, если B не инициализирует базовую часть явно?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a=0): a(_a){}\n    void f() {\n        a += 10;\n    }\n    virtual void print() {\n        cout << a << ' ';\n    }\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _b=0):b(_b){}\n    void f() {\n        b += 100;\n    }\n    virtual void print() {\n        cout << a << ' '<<b << ' ';\n    }\n};\nint main()\n{\n    A* objA = new A(5);\n    A* objB = new B(20);\n    objA->f();\n    objB->f();\n    objA->print();\n    objB->print();\n}",
  "options": [],
  "answer": "<b>15 10 20<\/b>. Для B конструктор A получает 0 по умолчанию, затем A::f меняет a на 10. Виртуальный B::print печатает a = 10 и b = 20."
},
{
  "topic": "2025 · Конструкторы и деструкторы",
  "title": "В каком порядке выводятся сообщения для отдельного BaseClass и объекта DerivedClass?",
  "code": "#include <iostream>\nusing namespace std;\nclass BaseClass\n{\npublic:\n    BaseClass()\n    {\n        cout << \"Работа конструктора базового класса\\n\";\n    }\n    ~BaseClass()\n    {\n        cout << \"Работа деструктора базового класса \\n\";\n    }\n};\nclass DerivedClass : public BaseClass\n{\npublic:\n    DerivedClass()\n    {\n        cout << \"Работа конструктора производного класса\\n\";\n    }\n    ~DerivedClass()\n    {\n        cout << \"Работа деструктора производного класса\\n\";\n    }\n};\nvoid main()\n{\n    setlocale(LC_ALL, \"rus\");\n    cout << \"Создание объекта базового класса:\\n\";\n    BaseClass objBase;\n    cout << \"Создание объекта производного классa:\\n\";\n    DerivedClass objDerived;\n}",
  "options": [],
  "answer": "<b>Создание базы → конструктор базы → создание производного → конструктор базы → конструктор производного → деструктор производного → деструктор базы → деструктор отдельной базы<\/b>. При создании DerivedClass сначала конструируется его базовый подобъект. Локальные объекты разрушаются в обратном порядке. У производного сначала выполняется его деструктор, затем базовый. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Перегрузите << для Point, чтобы два объекта печатались как Point(3, 4.7, 5) Point(9, 10.5, 11).",
  "code": "class Point\n{\nprivate:\n    double _x, _y, _z;\npublic:\n    Point(double x = 0.0, double y = 0.0, double z = 0.0) :_x(x), _y(y), _z(z) {};\n};\n\nint main()\n{\n    Point point1(3.0, 4.7, 5.0);\n    Point point2(9.0, 10.5, 11.0);\n    cout << point1 << \" \" << point2 << '\\n';\n    system(\"pause\");\n    return 0;\n}",
  "options": [],
  "answer": "<b>Добавьте дружественный operator&lt;&lt; в класс Point<\/b>. Первый параметр — поток, второй — точка по константной ссылке. Возвращаем ссылку на тот же поток для цепочки вывода.<pre class=\"code answer-code\"><code>friend std::ostream&amp; operator&lt;&lt;(std::ostream&amp; out, const Point&amp; point) {\n    return out &lt;&lt; &quot;Point(&quot; &lt;&lt; point._x &lt;&lt; &quot;, &quot; &lt;&lt; point._y &lt;&lt; &quot;, &quot; &lt;&lt; point._z &lt;&lt; &#x27;)&#x27;;\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что напечатают objA->show() и objB.show(), если оба show невиртуальные?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a = 0) : a(_a){}\n    void show() {cout << a << \" \"; }\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _a, int _b) : A(_a), b(_b) {}\n    void show() {cout << a << \" \" << b << \" \";}\n};\nvoid main()\n{\n    B objB(2,3);\n    A* objA = &objB;\n    objA->show();\n    objB.show();\n}",
  "options": [],
  "answer": "<b>2 2 3<\/b>. Через A* вызывается A::show(), который выводит a = 2. Прямой вызов у B выбирает B::show(), который выводит a = 2 и b = 3. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Указатели",
  "title": "Что выводит cout << \"a=\" << a, если a — int*, указывающий на выделенное число 3?",
  "code": "class A\n{\n    int* a;\npublic:\n    A(int _a) { a = new int; *a = _a;}\n    void show() {cout << \"a=\" << a;}\n};\nvoid main()\n{\n    A obj(3);\n    obj.show();\n}",
  "options": [],
  "answer": "<b>a= и представление адреса<\/b>. В поток передаётся указатель int*. Конкретный адрес и его текстовый формат не фиксированы. Для вывода числа 3 нужно передать *a. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что выведут прямые вызовы f и print у A и B, если B не передаёт аргумент конструктору A?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a = 0) :a(_a) {}\n    void f() { a += 10; }\n    void print() { cout << a << ' '; }\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _b = 0) :b(_b) {}\n    void f() { b += 100; }\n    void print() { cout << a << ' '<<b<<' '; }\n};\nint main()\n{\n    A objA(5);\n    B objB(20);\n    objA.f();\n    objB.f();\n    objA.print();\n    objB.print();\n}",
  "options": [],
  "answer": "<b>15 0 120<\/b>. У A вызов f меняет a с 5 на 15. У B выполняется B::f и меняется только b: 20 + 100 = 120. Поле a его базового подобъекта остаётся равным 0."
},
{
  "topic": "2025 · Конструкторы",
  "title": "Напишите конструктор Values со списком инициализации и значениями 3, 4.5 и 'd' по умолчанию.",
  "code": "class Values {\n    int _value1;\n    double _value2;\n    char _value3;\npublic:\n    // Конструктор\n};",
  "options": [],
  "answer": "<b>Укажите аргументы по умолчанию и инициализируйте каждое поле<\/b>. Инициализация происходит до тела конструктора. Благодаря значениям по умолчанию можно передать от нуля до трёх аргументов.<pre class=\"code answer-code\"><code>Values(int value1 = 3, double value2 = 4.5, char value3 = &#x27;d&#x27;)\n    : _value1(value1), _value2(value2), _value3(value3) {}<\/code><\/pre>"
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что выведет show через A*, указывающий на A, и через B*, указывающий на B?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a = 0) : a(_a) {};\n    void show() { cout << a << \" \"; };\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _a, int _b) : A(_a), b(_b) {};\n    void show() { cout << a << \" \" << b << \" \"; }\n};\nvoid main()\n{\n    B* objB = new B(2, 3);\n    A* objA = new A(10);\n    objA->show();\n    objB->show();\n}",
  "options": [],
  "answer": "<b>10 2 3<\/b>. По A* вызывается A::show() и печатается 10. По B* выполняется B::show(), который печатает унаследованное поле a = 2 и своё b = 3. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы",
  "title": "Что выведет show, если конструктор A(3) инициализирует целочисленное поле a?",
  "code": "class A\n{\n    int a;\npublic:\n    A(int _a) : a(_a) {};\n    void show() { cout << \"a=\" << a; }\n};\nvoid main()\n{\n    A obj(3);\n    obj.show();\n}",
  "options": [],
  "answer": "<b>a=3<\/b>. Поле a имеет тип int. В список инициализации передаётся значение 3, поэтому поток печатает его после подписи. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Абстрактные классы",
  "title": "Можно ли создать B(3, 4, 5), если у A есть чисто виртуальный show, а B его переопределяет?",
  "code": "class A\n{\n    int a, b;\npublic:\n    A(int _a=10,int _b=20):a(_a),b(_b){}\n    virtual void show() = 0;\n};\nclass B :public A\n{\n    public:int c;\n    B(int _a, int _b, int _c) :A(_a,_b), c(_c) {}\n    void show() { cout << c << \" \"; }\n};\nint main()\n{\n    B objB(3, 4, 5);\n}",
  "options": [],
  "answer": "<b>Да. A::a = 3, A::b = 4, B::c = 5<\/b>. Непосредственно A создать нельзя, однако базовый подобъект A может быть частью конкретного B. Конструктор B вызывает A(3, 4), затем инициализирует c значением 5."
},
{
  "topic": "2025 · Конструкторы",
  "title": "Опишите три конструктора Friend: имя; имя и возраст; имя, возраст и пол.",
  "code": "class Friend {\n    std::string name;\n    int age;\n    char sex;\npublic:\n    // Три конструктора\n};",
  "options": [],
  "answer": "<b>Инициализируйте все поля, в том числе те, которые не передали<\/b>. Условие не задаёт значения для отсутствующих аргументов. Здесь 0 используется для неизвестного возраста, а &#x27;?&#x27; — для неизвестного пола.<pre class=\"code answer-code\"><code>explicit Friend(const std::string&amp; n) : Friend(n, 0, &#x27;?&#x27;) {}\nFriend(const std::string&amp; n, int a) : Friend(n, a, &#x27;?&#x27;) {}\nFriend(const std::string&amp; n, int a, char s) : name(n), age(a), sex(s) {}<\/code><\/pre>"
},
{
  "topic": "2025 · Уровни доступа",
  "title": "Какие функции могут получить доступ к защищённым полям класса?",
  "code": "",
  "options": [],
  "answer": "<b>Методы класса, его друзья, а также методы и друзья производных классов в пределах правил protected<\/b>. Например, метод Derived может обращаться к Base::x через объект Derived, но обычно не через произвольный объект Base. Обычная внешняя функция доступа не получает."
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что выведут objA.print() и objB.print(), если A::print вызывает невиртуальный f()?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a) : a(_a)\n    {}\n    A() : a(15) {}\n    int f()\n    {\n        return a * 10;\n    }\n    void print()\n    {\n        cout << f() << ' ';\n    }\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _b ) : b(_b) {}\n    B(int _a, int _b) :A(_a), b(_b) {}\n    int f()\n    {\n        return a + b;\n    }\n    void print()\n    {\n        A::print();\n        cout << ' ' << f() << ' ';\n    }\n};\nvoid main()\n{\n    A objA(10);\n    B objB(20);\n    objA.print();\n    objB.print();\n}",
  "options": [],
  "answer": "<b>100 150  35<\/b>. У objA f() возвращает 10 × 10. Внутри A::print для objB невиртуальный вызов A::f даёт 15 × 10, а B::f, вызванный прямо из B::print, даёт 15 + 20. Перед 35 два пробела. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Указатели",
  "title": "Скомпилируется ли A(int _a) : a(_a), если поле a имеет тип int* и вызывается A(3)?",
  "code": "class A\n{\n    int* a;\npublic:\n    A(int _a) : a(_a) {};\n    void show() { cout << \"a=\" << a; };\n};\nvoid main()\n{\n    A obj(3);\n    obj.show();\n}",
  "options": [],
  "answer": "<b>Ошибка компиляции<\/b>. Нельзя неявно инициализировать int* значением параметра типа int. Для хранения числа используйте поле int, а для выделения отдельной ячейки — например, new int(_a) с корректным управлением памятью. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Уровни доступа",
  "title": "Какие пронумерованные строки дают ошибку при закрытом наследовании Child от Parent?",
  "code": "class Parent\n{\npublic:\n    int a;//1\nprivate:\n    int b;//2\nprotected:\n    int c; //3\n};\nclass Child : private Parent\n{\npublic:\n    Child()\n    {\n        a = 1;//4\n        b = 2;//5\n        c = 3; //6\n    }\n};\nvoid main()\n{\n    Parent parent;//7\n    parent.a = 1;//8\n    parent.b = 2;//9\n    parent.c = 3;//10\n    Child child; //11\n    child.a = 1;//12\n    child.b = 2; //13\n    child.c = 3; //14\n}",
  "options": [],
  "answer": "<b>5, 9, 10, 12, 13 и 14<\/b>. Child не имеет доступа к private-полю b. Внешний код видит только public-поле a у Parent. При private-наследовании доступные public и protected члены базы становятся закрытыми для внешнего доступа через Child. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет невиртуальный print после виртуального f у двух объектов, доступных через A*?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a = 0) :a(_a) {}\n    virtual void f() { a+= 10; }\n    void print() { std::cout << a << ' '; }\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _b = 0) : b(_b) {}\n    void f() { b += 100; }\n    void print() {std::cout << b << ' '; }\n};\nvoid main()\n{\n    A* objA = new A(5);\n    A* objB = new B(20);\n    objA->f();\n    objB->f();\n    objA->print();\n    objB->print();\n}",
  "options": [],
  "answer": "<b>15 0<\/b>. Первый f вызывает A::f, а второй — B::f, меняющий b. print в обоих случаях вызывает A::print. У объекта B поле a осталось равным 0, поскольку B не передавал аргументы конструктору A. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Абстрактные классы",
  "title": "Скомпилируется ли программа, которая создаёт A objA(50) и B objB(3, 4, 5), если A::show чисто виртуальный?",
  "code": "class A\n{\n    int a, b;\npublic:\n    A(int _a = 10, int _b = 20) : a(_a), b(_b) {}\n    virtual void show() = 0;\n};\nclass B : public A\n{\n    int c;\npublic:\n    B(int _a, int _b, int _c) : A(_a, _b), c(_c) {}\n    void show() { cout << c << \" \"; }\n};\nvoid main()\n{\n    A objA(50);\n    B objB(3, 4, 5);\n}",
  "options": [],
  "answer": "<b>Ошибка компиляции на A objA(50)<\/b>. Класс A абстрактный, поэтому самостоятельный объект A создать нельзя. B реализует show и сам по себе допускает создание объекта. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы",
  "title": "Какие из пронумерованных строк допустимы, если у A есть только A(int) без аргумента по умолчанию?",
  "code": "class A\n{\n    int a;\npublic:\n    A(int _a) : a(_a) {}\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _b) : A(_b), b(_b) {}\n};\nvoid main()\n{\n    A obj1(32); // 1\n    A* pobjl; // 2\n    pobjl = &obj1; // 3\n    A obj2; // 4\n    A array[80]; // 5\n}",
  "options": [],
  "answer": "<b>Строки 1, 2 и 3<\/b>. Для obj1 аргумент указан. Объявление указателя A* не создаёт A, а оператор &amp; берёт адрес уже существующего объекта. Для obj2 и массива нужен конструктор, вызываемый без аргументов. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Абстрактные классы",
  "title": "Что произойдёт при линковке, если B::show() явно вызывает чисто виртуальную A::show() без определения?",
  "code": "class A\n{\n    int a,b;\npublic:\n    A(int _a = 10, int _b = 20) : a(_a), b(_b) {}\n    virtual void show() = 0;\n};\nclass B: public A\n{\n    int c;\npublic:\n    B(int _a, int _b, int _c) : A(_a, _b), c(_c) {}\n    void show() { A::show(); cout << c << \" \";}\n};\nvoid main()\n{\n    B objB(3,4,5);\n}",
  "options": [],
  "answer": "<b>Ошибка линковки<\/b>. B переопределяет show, поэтому он конкретный. Квалифицированный вызов A::show() делает обычный прямой вызов базовой реализации. Для него нужно определение A::show вне класса, которого в задаче нет. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы и наследование",
  "title": "В каком порядке вызываются конструкторы при создании C obj(3) в цепочке A → B → C?",
  "code": "class A\n{\n    int a;\npublic:\n    A(int _a):a(_a) {}\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _b) :b(_b), A(_b) {}\n};\nclass C :public B\n{\n    int c;\npublic:\n    C(int _c) :c(_c), B(_c) {}\n};\nint main()\n{\n    C obj(3);\n}",
  "options": [],
  "answer": "<b>A(3), B(3), C(3)<\/b>. Перед выполнением тела C конструируется его базовая часть B, а внутри B сначала конструируется A. Запись собственных полей перед базовым классом в списке инициализации не меняет порядок."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет getName для Child, ссылки Parent& и указателя Parent* на тот же объект?",
  "code": "class Parent\n{\nprotected:\n    int value;\npublic:\n    Parent(int _value) : value(_value) {}\n    virtual const char* getName() { return \"Parent\"; }\n    int getValue() { return value; }\n};\nclass Child : public Parent\n{\npublic:\n    Child(int value) : Parent(value) {}\n    const char* getName() { return \"Child\"; }\n    int getValueDoubled() { return value * 2; }\n};\nvoid main()\n{\n    Child child(7);\n    cout << \"child is a \" << child.getName() << \" value = \" << child.getValue()\n    << \"\\n\";\n    Parent &rParent = child;\n    cout << \"rParent is a \" << rParent.getName()\n    << \" value = \" << rParent.getValue() << \"\\n\";\n    Parent * pParent = &child;\n    cout << \"pParent is a \" << pParent->getName()\n    << \" value = \" << pParent->getValue() << \"\\n\";\n}",
  "options": [],
  "answer": "<b>Во всех трёх вызовах getName вернёт Child, а getValue вернёт 7<\/b>. getName виртуален и определяется фактическим типом Child. Невиртуальный getValue реализован в Parent, но читает поле текущего объекта, изначально равное 7. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Классы",
  "title": "Добавьте в Numbers метод isEqual для сравнения всех трёх координат двух объектов.",
  "code": "class Numbers\n{\nprivate:\n    double a, b, c;\npublic:\n    void setValues(double _a, double _b, double _c)\n    {\n        a = _a;\n        b = _b;\n        c = _c;\n    }\n    void print()\n    {\n        cout << \"<\" << a << \", \" << b << \", \" << c << \">\";\n    }\n};\n\nvoid main()\n{\n    Numbers point1;\n    point1.setValues(3.0, 4.0, 5.0);\n    Numbers point2;\n    point2.setValues(3.0, 4.0, 5.0);\n    if (point1.isEqual(point2)) cout << \"point1 and point2 are equal\\n\";\n    else cout << \"point and point2 are not equal\\n\";\n    Numbers point3;\n    point3.setValues(7.0, 8.0, 9.0);\n    if (point1.isEqual(point3)) cout << \"point1 and point3 are equal\\n\";\n    else cout << \"point1 and point3 are not equal\\n\";\n}",
  "options": [],
  "answer": "<b>Верните true, если совпадают все три поля<\/b>. Метод класса имеет доступ к закрытым полям другого объекта того же класса. Для данных в примере достаточно точного сравнения: значения задаются одинаковыми представимыми числами. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main().<pre class=\"code answer-code\"><code>bool isEqual(const Numbers&amp; other) const {\n    return a == other.a &amp;&amp; b == other.b &amp;&amp; c == other.c;\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Почему objB.print() выводит одно и то же число дважды, хотя A::print невиртуальный?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a):a(_a){}\n    A(): a(15){}\n    virtual int f() { return a * 10; }\n    void print() { std::cout << f() << ' '; }\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _b): b(_b){}\n    B(int _a, int _b): A(_a), b(_b){}\n    int f() { return a + b; }\n    void print() { A::print(); std::cout << ' ' << f() << ' '; }\n};\nvoid main()\n{\n    A objA(10);\n    B objB(20);\n    objA.print();\n    objB.print();\n}",
  "options": [],
  "answer": "<b>100 35  35<\/b>. Прямой вызов у B выбирает B::print. Его вызов A::print внутри вызывает виртуальный B::f. Второй вызов B::f даёт тот же результат 15 + 20. Для objA A::f возвращает 10 × 10. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведут objA.print() и objB.print(), если objA создан по умолчанию, а objB — как B(10, 20)?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int a):a( a){}\n    A() :a(15) {}\n    virtual int f() { return a * 10; }\n    virtual void print() { cout << f() << ' '; }\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int b):b( b){}\n    B(int a,int b):A( a),b( b){}\n    int f() { return a + b; }\n    void print() { A::print();cout << ' ' << f() << ' '; }\n};\nvoid main()\n{\n    A objA;\n    B objB(10, 20);\n    objA.print();\n    objB.print();",
  "options": [],
  "answer": "<b>150 30  30<\/b>. Для objA значение a = 15 и A::f возвращает 150. B::print выводит 30 дважды: один раз через виртуальный f внутри A::print и второй раз напрямую. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Наследование полей",
  "title": "Какими будут четыре поля B obj(1, 2), если и A, и B объявляют свои a и b?",
  "code": "class A\n{\n    int a, b;\npublic:\n    A(int _a = 10, int _b = 20) :a(_a), b(_b) {}\n};\nclass B :public A\n{\n    int a, b;\npublic:\n    B(int _a, int _b) { a = _a; b = _b; }\n};\nvoid main()\n{\n    B obj(1, 2);\n}",
  "options": [],
  "answer": "<b>A::a = 10, A::b = 20, B::a = 1, B::b = 2<\/b>. Базовая часть конструируется с аргументами по умолчанию. Присваивания в теле B меняют одноимённые поля, объявленные в B. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы и наследование",
  "title": "В каком порядке выполняются тела конструкторов, если D наследует C, а C содержит поле A?",
  "code": "class A\n{\n    int a;\npublic:\n    A(int _a = 0) : a(_a) { }\n};\nclass B\n{\n    int b;\npublic:\n    B(int _b = 0) :b(_b) { }\n};\nclass C\n{\n    int c;\n    A a;\npublic:\n    C(int _c) : c(_c), a(_c) { }\n};\nclass D : public C\n{\n    int d;\npublic:\n    D(int _d) :C(_d), d(_d) { }\n};\nvoid main()\n{\n    D obj(10);\n}",
  "options": [],
  "answer": "<b>A(10), C(10), D(10)<\/b>. Поле a строится до тела C. Тело конструктора D выполняется после инициализации всей базовой части C. Класс B лишь объявлен, его объектов здесь нет. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы и наследование",
  "title": "В каком порядке выполняются тела конструкторов, если C содержит A, а производный D содержит B?",
  "code": "class A\n{\n    int a;\npublic:\n    A(int _a = 0) : a(_a) { }\n};\nclass B\n{\n    int b;\npublic:\n    B(int _b = 0) :b(_b) { }\n};\nclass C\n{\n    int c;\n    A a;\npublic:\n    C(int _c) : c(_c), a(_c) { }\n};\nclass D : public C\n{\n    int d;\n    B b;\npublic:\n    D(int _d) :C(_d), b(_d), d(_d) { }\n};\nvoid main()\n{\n    D obj(10);\n}",
  "options": [],
  "answer": "<b>A(10), C(10), B(10), D(10)<\/b>. Сначала целиком инициализируется базовая часть C вместе со своим A, затем поле B у D, затем выполняется тело D. Примитивные поля c и d не вызывают конструкторов классов. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет программа, если и f, и print виртуальные, а B::f добавляет 100 к b?",
  "code": "class A {\n    protected :\n    int a;\n    public:A(int _a = 0) :a(_a) {}\n    virtual void f() { a += 10; }\n    virtual void print() { cout << a << ' '; }\n};\nclass B :public A\n{\n    int b;\npublic:\n    B(int _b = 0) :b(_b) {}\n    void f() { b += 100; }\n    void print() { cout <<b<<' '; }\n};\nint main()\n{\n    A* objA = new A(5);\n    A* objB = new B(20);\n    objA->f();\n    objB->f();\n    objA->print();\n    objB->print();\n}",
  "options": [],
  "answer": "<b>15 120<\/b>. Для объекта A вызываются A::f и A::print, дающие 5 + 10. Для фактического B виртуальный вызов выбирает B::f и B::print. Поле b меняется с 20 на 120."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет виртуальный B::print через A*, если f() у A не виртуальный?",
  "code": "class A {\nprotected:\n    int a;\npublic:\n    A(int _a) : a(_a) {}\n    A() : a(15) {}\n    int f() { return a * 10; }\n    virtual void print() { cout << f() << ' '; }\n};\nclass B: public A {\n    int b;\npublic:\n    B(int _b) : b(_b) {}\n    B(int _a, int _b) : A(_a), b(_b) {}\n    int f() { return a + b; }\n    void print() { A::print(); cout << ' ' << f() << ' '; }\n};\nint main() {\n    A* objA = new B(20);\n    objA->print();\n}",
  "options": [],
  "answer": "<b>150  35<\/b>. Вызов print идёт в B::print. Внутри A::print невиртуальный вызов A::f возвращает 15 × 10. Следующий вызов f находится в B::print и выбирает B::f, то есть 15 + 20."
},
{
  "topic": "2025 · Статические поля",
  "title": "Что напечатают first.value и second.value после first.value = 4, если value объявлено static?",
  "code": "#include <iostream>\nusing namespace std;\nclass A\n{\npublic:\n    static int value;\n};\nint A:: value = 3;\nint main()\n{\n    A first;\n    A second;\n    first.value =4;\n    cout<< first.value <<second.value;\n}",
  "options": [],
  "answer": "<b>44<\/b>. Поле A::value общее для всех объектов A. Оба обращения дают 4. В выбранном фрагменте между значениями нет разделителя."
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Перегрузите префиксный ++ для номера месяца: после 12 должен снова идти 1.",
  "code": "class Number {\nprivate:\n    int number;\npublic:\n    Number(int _number = 1) :number(_number) {}\n};",
  "options": [],
  "answer": "<b>Верните ссылку на изменённый объект<\/b>. Префикс увеличивает номер на единицу, а в декабре устанавливает номер 1. Ссылка указывает на этот же объект.<pre class=\"code answer-code\"><code>Number&amp; operator++() {\n    number = (number == 12 ? 1 : number + 1);\n    return *this;\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Конструкторы и const",
  "title": "Скомпилируется ли Values(), если const int m получает значение через присваивание m = 3 в теле?",
  "code": "class Values\n{\nprivate:\n    const int m;\npublic:\n    Values()\n    {\n        m = 3;\n    }\n};",
  "options": [],
  "answer": "<b>Ошибка компиляции<\/b>. Константное поле нужно инициализировать до начала тела конструктора. Присваивание константному полю внутри тела также запрещено. Здесь подходит Values() : m(3) {}."
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Перегрузите + для Dollars как метод класса. Сложите Dollars(7) и Dollars(9).",
  "code": "class Dollars\n{\nprivate:\n    int d;\npublic:\n    Dollars(int _d) { d = _d; };\n    int getDollars() const { return d; };\n};",
  "options": [],
  "answer": "<b>Сумма равна 16<\/b>. Левый операнд становится текущим объектом, а правый передаётся параметром. Возвращается новый Dollars, поэтому исходные операнды сохраняют свои значения.<pre class=\"code answer-code\"><code>Dollars operator+(const Dollars&amp; other) const {\n    return Dollars(d + other.d);\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Дружественные классы",
  "title": "Какое направление доступа задаёт friend class D внутри класса V?",
  "code": "Class V\n{\nprivate:\n    int intValue;\n    double dValue;\npublic:\n    Value(int intV, double dV)\n    {\n        intValue=intV;\n        dValue=dV;\n    }\n    friend class D;\n};",
  "options": [],
  "answer": "<b>Методы D получают доступ к закрытым членам V<\/b>. Класс V сам предоставляет доступ классу D. Чтобы у V появился доступ к закрытым членам D, требуется отдельное предоставление доступа в D."
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Перегрузите постфиксный ++ для номера дня недели: после 7 должен снова идти 1.",
  "code": "class Number\n{\nprivate:\n    int number;\npublic:\n    Number(int _number = 1) : number(_number) {}\n};",
  "options": [],
  "answer": "<b>Верните копию старого значения<\/b>. Фиктивный параметр int отличает постфиксную форму. Сначала сохраняется копия до увеличения, затем меняется текущий номер, и возвращается старая копия по значению.<pre class=\"code answer-code\"><code>Number operator++(int) {\n    Number old = *this;\n    number = (number == 7 ? 1 : number + 1);\n    return old;\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Конструкторы",
  "title": "Опишите три конструктора Dog: имя; имя и рост; имя, рост и цвет.",
  "code": "class Dog {\n    std::string name;\n    int height;\n    std::string color;\npublic:\n    // Три конструктора\n};",
  "options": [],
  "answer": "<b>Короткие конструкторы могут вызвать полный конструктор<\/b>. Для неуказанных полей здесь выбраны рост 0 и пустая строка цвета. Каждый объект получает определённые значения всех полей.<pre class=\"code answer-code\"><code>explicit Dog(const std::string&amp; n) : Dog(n, 0, &quot;&quot;) {}\nDog(const std::string&amp; n, int h) : Dog(n, h, &quot;&quot;) {}\nDog(const std::string&amp; n, int h, const std::string&amp; c)\n    : name(n), height(h), color(c) {}<\/code><\/pre>"
},
{
  "topic": "2025 · Дружественные классы",
  "title": "Добавьте в S метод isEqual для сравнения закрытых value у объектов A и S.",
  "code": "class A\n{\nprivate:\n    int value;\npublic:\n    A() { value = 0; }\n    void add(int _value) { value += _value; }\n};\nclass S\n{\nprivate:\n    int value;\npublic:\n    S(int _value) { value = _value; }\n};",
  "options": [],
  "answer": "<b>Дайте методу доступ к A::value<\/b>. Одного метода в S недостаточно: A::value закрыто, а открытого метода чтения нет. Можно объявить S другом класса A, затем сравнить поля. Если разрешено изменить интерфейс A, открытый const-геттер тоже подходит.<pre class=\"code answer-code\"><code>class A {\n    int value = 0;\n    friend class S;\npublic:\n    void add(int amount) { value += amount; }\n};\n\nclass S {\n    int value;\npublic:\n    S(int v) : value(v) {}\n    bool isEqual(const A&amp; other) const {\n        return value == other.value;\n    }\n};<\/code><\/pre>"
},
{
  "topic": "2025 · Наследование полей",
  "title": "Какие поля B obj(1, 2) инициализируются, если B объявляет свои a и b, но вызывает только A(_a, _b)?",
  "code": "class A\n{\n    int a, b;\npublic:\n    A(int _a, int _b) : a(_a), b(_b) { }\n};\nclass B : public A\n{\n    int a, b;\npublic:\n    B(int _a, int _b) : A(_a, _b) { }\n};\nvoid main()\n{\n    B obj(1, 2);\n}",
  "options": [],
  "answer": "<b>A::a = 1 и A::b = 2. У B::a и B::b определённых значений нет<\/b>. Список инициализации передаёт значения базовому подобъекту. Собственные поля B — отдельные int без инициализаторов. Для локального объекта их нельзя читать как гарантированные числа. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы",
  "title": "Опишите три конструктора Circle: радиус; координаты и радиус; координаты, радиус и цвет.",
  "code": "class Circle {\n    double centerX, centerY, radius;\n    int color;\npublic:\n    // Три конструктора\n};",
  "options": [],
  "answer": "<b>Полный конструктор инициализирует четыре поля<\/b>. Короткие конструкторы делегируют ему и подставляют центр (0, 0) и цвет 0 там, где этих аргументов нет. Конкретный цвет по умолчанию в условии не задан.<pre class=\"code answer-code\"><code>explicit Circle(double r) : Circle(0.0, 0.0, r, 0) {}\nCircle(double x, double y, double r) : Circle(x, y, r, 0) {}\nCircle(double x, double y, double r, int c)\n    : centerX(x), centerY(y), radius(r), color(c) {}<\/code><\/pre>"
},
{
  "topic": "2025 · Копирование и память",
  "title": "Напишите конструктор копирования класса с полями int val1 и double* val2.",
  "code": "class Value {\n    int val1;\n    double* val2;\n};",
  "options": [],
  "answer": "<b>Для владеющего указателя скопируйте объект, на который он указывает<\/b>. Если val2 владеет одним double, выделяем отдельный double и копируем значение, отдельно обрабатывая nullptr. Деструктор должен освобождать свою память. Для невладеющего указателя копируют сам адрес.<pre class=\"code answer-code\"><code>Value(const Value&amp; other)\n    : val1(other.val1),\n      val2(other.val2 ? new double(*other.val2) : nullptr) {}<\/code><\/pre>"
},
{
  "topic": "2025 · Уровни доступа",
  "title": "Какие пронумерованные строки дают ошибку при открытом наследовании Child от Parent?",
  "code": "class Parent\n{\npublic:\n    int a; // 1\nprivate:\n    int b; // 2\nprotected:\n    int c; // 3\n};\nclass Child : public Parent\n{\npublic:\n    Child() {\n        a = 1; // 4\n        b = 2; // 5\n        c = 3; // 6\n    }\n};\nvoid main()\n{\n    Parent parent; // 7\n    parent.a = 1; // 8\n    parent.b = 2; // 9\n    parent.c = 3; // 10\n    Child child; // 11\n    child.a = 1; // 12\n    child.b = 2; // 13\n    child.c = 3; // 14\n}",
  "options": [],
  "answer": "<b>5, 9, 10, 13 и 14<\/b>. Конструктор Child может обращаться к a и c, но не к private-полю b. Извне public-поле a доступно и через Parent, и через Child. Поля b и c извне недоступны. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Конструкторы",
  "title": "Какие из пронумерованных строк допустимы, если у конструктора A есть аргумент по умолчанию?",
  "code": "class A\n{\n    int a;\npublic:\n    A(int _a = 0) :a(_a) {}\n};\nclass B : public A {\n    int b;\npublic:\n    B(int _b) :A(_b), b(_b) {}\n};\nvoid main()\n{\n    A obj1(32); // 1)\n    A* pobj1; // 2)\n    pobj1 = &obj1; // 3)\n    A obj2; // 4)\n    A array[80]; //5\n    return;\n}",
  "options": [],
  "answer": "<b>Все пять строк: 1, 2, 3, 4 и 5<\/b>. A(32) передаёт аргумент явно. Объявление указателя и получение адреса obj1 не требуют создания A. A obj2 и A array[80] используют A(0) через параметр по умолчанию. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Ссылки и цепочки вызовов",
  "title": "Что выведет Mathem, если выполнить operation.add(7).sub(5)?",
  "code": "class Mathem\n{\nprivate:\n    int value;\npublic:\n    Mathem() { value = 0; }\n    Mathem& add(int _value) { value += _value; return *this; }\n    Mathem& sub(int _value) { value -= _value; return *this; }\n    int getValue() { return value; }\n};\nint main()\n{\n    Mathem operation;\n    operation.add(7).sub(5);\n    cout << operation.getValue() << \"\\n\";\n    return 0;\n}",
  "options": [],
  "answer": "<b>2<\/b>. add возвращает Mathem&amp; на текущий объект, поэтому sub вызывается для того же operation. Значение меняется с 0 на 7 и затем на 2."
},
{
  "topic": "2025 · Копирование и память",
  "title": "Напишите конструктор копирования класса с полями int* val1 и float val2.",
  "code": "class Value {\n    int* val1;\n    float val2;\n};",
  "options": [],
  "answer": "<b>Скопируйте float и создайте отдельный int, если val1 им владеет<\/b>. Копия не должна освобождать память исходного объекта. Для nullptr сохраняем nullptr. Если val1 указывает на массив, для глубокого копирования нужна длина массива.<pre class=\"code answer-code\"><code>Value(const Value&amp; other)\n    : val1(other.val1 ? new int(*other.val1) : nullptr),\n      val2(other.val2) {}<\/code><\/pre>"
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Перегрузите + для Dollars как дружественную функцию. При сложении 7 и 9 должен получиться Dollars(16).",
  "code": "class Dollars\n{\nprivate:\n    int d;\npublic:\n    Dollars(int _d) { d = _d; }\n    int getDollars() const { return d; }\n};\n\nint main()\n{\n    Dollars dollars1(7);\n    Dollars dollars2(9);\n    Dollars dollarsSum = dollars1 + dollars2;\n    cout << \"I have \" << dollarsSum.getDollars() << \" dollars.\" << endl;\n    return 0;\n}",
  "options": [],
  "answer": "<b>Свободный operator+ принимает оба операнда<\/b>. Дружба даёт доступ к d у обоих объектов. Результат возвращается по значению. Добавьте определение friend в тело класса.<pre class=\"code answer-code\"><code>friend Dollars operator+(const Dollars&amp; lhs, const Dollars&amp; rhs) {\n    return Dollars(lhs.d + rhs.d);\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что выведут прямые вызовы objA.show() и objB.show() при A objA(1) и B objB(2, 3)?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int _a = 0) : a(_a) {}\n    void show() { cout << a << \" \"; }\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _a, int _b) :A(_a), b(_b) {}\n    void show() { cout << a << \" \" << b << \" \"; }\n};\nvoid main()\n{\n    A objA(1);\n    B objB(2, 3);\n    objA.show();\n    objB.show();\n}",
  "options": [],
  "answer": "<b>1 2 3<\/b>. Прямой вызов у A выводит 1. У B вызывается его собственный show(), который выводит a = 2 и b = 3. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Перегрузите * как дружественную функцию для Dollars(5) * 5 и 5 * Dollars(5).",
  "code": "class Dollars\n{\nprivate:\n    int d;\npublic:\n    Dollars(int _d) { d = _d; }\n    int getDollars() const { return d; }\n};\n\nint main()\n{\n    Dollars d1 = Dollars(5) * 5;\n    Dollars d2 = 5 * Dollars(5);\n    cout << \"I have \" << d1.getDollars() << \" dollars.\" << endl;\n    cout << \"I have \" << d2.getDollars() << \" dollars.\" << endl;\n    return 0;\n}",
  "options": [],
  "answer": "<b>Оба выражения дают Dollars(25)<\/b>. Нужны две сигнатуры, по одной на каждый порядок операндов. Вторая перегрузка делегирует умножение первой.<pre class=\"code answer-code\"><code>friend Dollars operator*(const Dollars&amp; amount, int factor) {\n    return Dollars(amount.d * factor);\n}\n\nfriend Dollars operator*(int factor, const Dollars&amp; amount) {\n    return amount * factor;\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Статическое связывание",
  "title": "Что выведет программа, если modifyX виртуальный только в Derived, а вызовы идут через Base*?",
  "code": "class Base\n{\nprotected:\n    int x;\npublic:\n    Base(int _x = 10) { x = _x; }\n    void showX() { cout << \"x=\" << x << \"\"; }\n    void modifyX() { x *= 2; }\n};\nclass Derived : public Base\n{\npublic:\n    virtual void modifyX() { x /= 2; }\n};\nvoid main() {\n    Base b;\n    Derived d;\n    b.showX();\n    d.showX();\n    Base* pB;\n    pB = &b;\n    pB->modifyX();\n    pB->showX();\n    pB = &d;\n    pB->modifyX();\n    pB->showX();\n}",
  "options": [],
  "answer": "<b>x=10x=10x=20x=20<\/b>. В Base метод modifyX невиртуален. Вызов через Base* всегда выбирает Base::modifyX, поэтому оба значения умножаются на 2. Вывод идёт без разделителей. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет objA->print() при new B(20), если у B также есть двухаргументный конструктор?",
  "code": "class A\n{\nprotected:\n    int a;\npublic:\n    A(int a) : a(a) {}\n    A() : a(15) {}\n    virtual int f() { return a * 10; }\n    virtual void print() { cout << f() << \" \"; }\n};\nclass B : public A\n{\n    int b;\npublic:\n    B(int _b) : b(_b) {}\n    B(int _a, int _b) : A(a), b(_b) {}\n    int f() { return a + b; }\n    void print() { A::print(); cout << \" \" << f() << \" \"; }\n};\nvoid main()\n{\n    A* objA = new B(20);\n    objA->print();\n}",
  "options": [],
  "answer": "<b>35  35<\/b>. Вызывается одноаргументный B(20), который инициализирует b = 20 и использует A() с a = 15. Оба вызова f выбирают B::f и возвращают 35. Двухаргументный конструктор в этой программе не выполняется. Разбор относится к телу учебного примера. В стандартном C++ точка входа имеет сигнатуру int main()."
},
{
  "topic": "2025 · Виртуальные функции",
  "title": "Что выведет один A*, последовательно указывающий на A и на B с разными реализациями plus()?",
  "code": "class A {\nprotected:\n    int x;\npublic:\n    A(int _x = 10) { x = _x; }\n    virtual void plus() { x += 10; }\n    void print() { cout << x << \" \"; }\n};\n\nclass B : public A {\npublic:\n    B(int _x = 1) : A(_x) {}\n    void plus() { x += 500; }\n};\n\nint main() {\n    A a;\n    B b(3);\n    a.print();\n    b.print();\n    A* p = &a;\n    p->plus();\n    p->print();\n    p = &b;\n    p->plus();\n    p->print();\n}",
  "options": [],
  "answer": "<b>10 3 20 503<\/b>. Сначала печатаются начальные значения 10 и 3. Через p на A плюсует 10. Когда p указывает на B, виртуальный plus добавляет 500 к 3. Общий невиртуальный print читает поле текущего объекта."
},
{
  "topic": "2025 · Абстрактные классы",
  "title": "Что выведет программа, если B наследует plus() и реализует чисто виртуальный print()?",
  "code": "class A {\nprotected:\n    int x, y;\npublic:\n    A(int _x = 10, int _y = 20) : x(_x), y(_y) {}\n    virtual void plus() { x += 10; }\n    virtual void print() = 0;\n};\n\nclass B : public A {\npublic:\n    B(int _x = 1) : A(_x) {}\n    void print() { cout << x + y; }\n};\n\nint main() {\n    A* p = new B();\n    p->plus();\n    p->print();\n}",
  "options": [],
  "answer": "<b>31<\/b>. B() передаёт базе x = 1, а y получает 20 по умолчанию. A::plus увеличивает x до 11. Виртуальный B::print печатает сумму 11 + 20."
},
{
  "topic": "2025 · Копирование и память",
  "title": "Напишите конструктор копирования класса с полями int n и int* arr, где arr хранит одномерный массив из n элементов.",
  "code": "class Array {\n    int n;\n    int* arr;\n};",
  "options": [],
  "answer": "<b>Выделите собственный массив и скопируйте n элементов<\/b>. При обычном копировании указателя оба объекта делили бы память. Глубокая копия сохраняет размер и выделяет свой буфер. У владеющего массива нужен деструктор с delete[] и согласованный оператор присваивания.<pre class=\"code answer-code\"><code>Array(const Array&amp; other)\n    : n(other.n), arr(n &gt; 0 ? new int[n] : nullptr) {\n    for (int i = 0; i &lt; n; ++i)\n        arr[i] = other.arr[i];\n}<\/code><\/pre>"
},
{
  "topic": "2025 · Перегрузка операторов",
  "title": "Как объявить перегрузку для std::cout << obj, если obj имеет тип MyClass? Какой способ выбрать?",
  "code": "std::cout << obj;",
  "options": [],
  "answer": "<b>Свободный std::ostream&amp; operator&lt;&lt;(std::ostream&amp; out, const MyClass&amp; obj)<\/b>. Левый операнд имеет тип std::ostream, поэтому метод MyClass не подходит для такого порядка. Если реализация должна читать закрытые поля, объявите свободную функцию другом MyClass. При достаточном открытом интерфейсе подойдёт обычная свободная функция.<pre class=\"code answer-code\"><code>friend std::ostream&amp; operator&lt;&lt;(std::ostream&amp; out, const MyClass&amp; obj);<\/code><\/pre>"
},
{
  "topic": "2025 · Наследование полей",
  "title": "Какие значения имеют одноимённые поля x у objA(1), objB(2) и objC(3)?",
  "code": "class A {\n    int x;\npublic:\n    A(int a = 10) : x(a) {}\n};\n\nclass B : public A {\n    int x;\npublic:\n    B(int b) { x = b; }\n};\n\nclass C : public B {\n    int x;\npublic:\n    C(int z) : B(z - 10) { x = z; }\n};\n\nint main() {\n    A objA(1);\n    B objB(2);\n    C objC(3);\n}",
  "options": [],
  "answer": "<b>objA: A::x = 1. objB: A::x = 10, B::x = 2. objC: A::x = 10, B::x = -7, C::x = 3<\/b>. Поле x каждого класса — отдельное. B не передаёт аргумент конструктору A, поэтому A::x получает 10. C вызывает B(3 − 10), затем присваивает своему x исходное значение 3."
}
],
"other":[],
"ai": [
{"topic": "ИИ · Наследование", "title": "Что выведет программа?", "code": "class A {\npublic:\n    void show() { cout << \"A\"; }\n};\nclass B : public A {\npublic:\n    void show() { cout << \"B\"; }\n};\nint main() {\n    B obj;\n    obj.show();\n}", "options": ["A", "B", "AB", "Ошибка компиляции"], "correctIndex": 1, "answer": "Правильный ответ: <b>B</b>. Вызывается метод B::show(), потому что объект имеет тип B. Это обычное скрытие метода базового класса, не виртуальный вызов."},
{"topic": "ИИ · Виртуальные функции", "title": "Что выведет программа?", "code": "class A {\npublic:\n    virtual void print() { cout << \"A\"; }\n};\nclass B : public A {\npublic:\n    void print() override { cout << \"B\"; }\n};\nint main() {\n    B b;\n    A* p = &b;\n    p->print();\n}", "options": ["A", "B", "AB", "Ошибка компиляции"], "correctIndex": 1, "answer": "Правильный ответ: <b>B</b>. print() виртуальная. Вызов через A* выбирает реализацию фактического типа объекта — B::print()."},
{"topic": "ИИ · Виртуальные функции", "title": "Что выведет программа?", "code": "class A {\npublic:\n    virtual void f() { cout << 1; }\n};\nclass B : public A {\npublic:\n    void f() override { cout << 2; }\n};\nint main() {\n    B b;\n    A& r = b;\n    r.f();\n}", "options": ["1", "2", "12", "Ошибка компиляции"], "correctIndex": 1, "answer": "Правильный ответ: <b>2</b>. Ссылка базового типа привязана к объекту B. Виртуальный вызов выполняет B::f()."},
{"topic": "ИИ · Статические члены", "title": "Какой результат?", "code": "class Counter {\npublic:\n    static int n;\n    Counter() { ++n; }\n};\nint Counter::n = 0;\nint main() {\n    Counter a, b;\n    cout << Counter::n;\n}", "options": ["0", "1", "2", "Ошибка компиляции"], "correctIndex": 2, "answer": "Правильный ответ: <b>2</b>. n — общий член класса. Конструктор каждого объекта увеличивает его на единицу; создано два объекта."},
{"topic": "ИИ · Статические члены", "title": "Как правильно обратиться к статическому полю count класса Item?", "code": "", "options": ["Item.count", "Item::count", "Item->count", "this.count"], "correctIndex": 1, "answer": "Правильный ответ: <b>Item::count</b>. Статический член принадлежит классу, поэтому стандартная запись обращения — Item::count. Через объект тоже возможно, но это менее наглядно."},
{"topic": "ИИ · Friend", "title": "Для чего используется friend-функция?", "code": "", "options": ["Чтобы функция стала виртуальной", "Чтобы функция получила доступ к private/protected членам класса", "Чтобы создать объект без конструктора", "Чтобы запретить наследование"], "correctIndex": 1, "answer": "Правильный ответ: <b>Чтобы функция получила доступ к private/protected членам класса</b>. Объявление friend предоставляет указанной функции доступ к закрытым членам класса. При этом сама функция не становится методом класса."},
{"topic": "ИИ · Перегрузка операторов", "title": "Что должен возвращать operator<< для поддержки цепочки cout << a << b?", "code": "", "options": ["void", "ostream", "ostream&", "const ostream&"], "correctIndex": 2, "answer": "Правильный ответ: <b>ostream&</b>. Оператор вывода обычно принимает ostream& и возвращает ostream&. Возврат ссылки позволяет продолжить цепочку вывода."},
{"topic": "ИИ · Перегрузка операторов", "title": "Какой параметр обычно принимает operator<< при выводе объекта obj класса X?", "code": "", "options": ["X obj", "const X& obj", "X* obj", "X&& obj обязательно"], "correctIndex": 1, "answer": "Правильный ответ: <b>const X& obj</b>. Объект обычно передают как const X&, чтобы не копировать его и разрешить вывод константных объектов."},
{"topic": "ИИ · Перегрузка операторов", "title": "Какой оператор нельзя перегрузить в C++?", "code": "", "options": ["+", "[]", "::", "=="], "correctIndex": 2, "answer": "Правильный ответ: <b>::</b>. Оператор разрешения области видимости :: нельзя перегрузить. +, [] и == перегружаются."},
{"topic": "ИИ · Конструкторы", "title": "Что такое список инициализации конструктора?", "code": "class A {\n    const int x;\npublic:\n    A(int v) : x(v) {}\n};", "options": ["Способ вызвать деструктор", "Способ инициализировать поля до выполнения тела конструктора", "Оператор копирования", "Обязательная часть любого метода"], "correctIndex": 1, "answer": "Правильный ответ: <b>Способ инициализировать поля до выполнения тела конструктора</b>. Список инициализации задаёт начальные значения базовых классов и полей. Он необходим для const-полей и ссылок."},
{"topic": "ИИ · Деструкторы", "title": "Какой деструктор нужен базовому классу, если объекты производных классов удаляются через указатель на базовый?", "code": "", "options": ["Обычный невиртуальный", "Виртуальный", "Статический", "Приватный без friend"], "correctIndex": 1, "answer": "Правильный ответ: <b>Виртуальный</b>. У базового класса должен быть virtual-деструктор, чтобы удаление через Base* корректно вызвало деструктор производного класса."},
{"topic": "ИИ · Наследование", "title": "Какой тип наследования используется по умолчанию для class B : A?", "code": "", "options": ["public", "protected", "private", "virtual"], "correctIndex": 2, "answer": "Правильный ответ: <b>private</b>. Для class наследование по умолчанию private. Для struct — public."},
{"topic": "ИИ · Наследование", "title": "Что будет доступно в производном классе из protected-поля базового класса?", "code": "", "options": ["Нигде недоступно", "Доступно напрямую в методах производного класса", "Только через объект базового класса извне", "Только в main"], "correctIndex": 1, "answer": "Правильный ответ: <b>Доступно напрямую в методах производного класса</b>. protected-члены доступны методам производного класса, но не становятся общедоступными для внешнего кода."},
{"topic": "ИИ · Шаблоны", "title": "Что выведет функция-шаблон?", "code": "template<class T>\nT add(T a, T b) { return a + b; }\nint main() {\n    cout << add(3, 4);\n}", "options": ["34", "7", "Ошибка компиляции", "0"], "correctIndex": 1, "answer": "Правильный ответ: <b>7</b>. Компилятор выводит T как int. Функция возвращает сумму 3 + 4 = 7."},
{"topic": "ИИ · Шаблоны", "title": "Какой тип T будет выведен в вызове f(2.5), если объявлено template<class T> void f(T x)?", "code": "", "options": ["int", "double", "char", "Нельзя вывести"], "correctIndex": 1, "answer": "Правильный ответ: <b>double</b>. Литерал 2.5 имеет тип double, поэтому T выводится как double."},
{"topic": "ИИ · Указатели и наследование", "title": "Какое присваивание допустимо при public-наследовании B от A?", "code": "class A {};\nclass B : public A {};\nB b;", "options": ["A* p = &b;", "B* p = new A;", "A obj = b; — всегда ошибка", "B& r = *static_cast<B*>(new A);"], "correctIndex": 0, "answer": "Правильный ответ: <b>A* p = &b;</b>. Указатель на базовый класс может указывать на объект производного класса (upcasting). Обратное преобразование автоматически не выполняется."},
{"topic": "ИИ · Копирование объектов", "title": "Что обычно делает конструктор копирования?", "code": "class A {\n    int x;\npublic:\n    A(const A& other) : x(other.x) {}\n};", "options": ["Создаёт объект на основе другого объекта того же класса", "Удаляет исходный объект", "Вызывает operator=", "Преобразует объект в указатель"], "correctIndex": 0, "answer": "Правильный ответ: <b>Создаёт объект на основе другого объекта того же класса</b>. Конструктор копирования создаёт новый объект, копируя состояние существующего объекта того же класса."},
{"topic": "ИИ · Перегрузка операторов", "title": "Какой оператор вызывается в выражении a + b, если для класса X перегружен operator+ как метод?", "code": "", "options": ["a.operator+(b)", "b.operator+(a)", "operator<<(a,b)", "a.operator=(b)"], "correctIndex": 0, "answer": "Правильный ответ: <b>a.operator+(b)</b>. Для перегруженного бинарного оператора-метода выражение a + b эквивалентно a.operator+(b)."},
{"topic": "ИИ · Полиморфизм", "title": "Какое условие необходимо для динамического полиморфизма через базовый указатель?", "code": "", "options": ["Метод должен быть static", "Метод должен быть virtual и переопределён в производном классе", "Класс должен быть friend", "Все поля должны быть public"], "correctIndex": 1, "answer": "Правильный ответ: <b>Метод должен быть virtual и переопределён в производном классе</b>. Динамический выбор реализации через базовый указатель обеспечивается виртуальными функциями."},
{"topic": "ИИ · Статические члены", "title": "Сколько копий обычного static-поля существует у нетемплейтного класса?", "code": "", "options": ["По одной на каждый объект", "Одна общая на класс", "Две", "Зависит от числа методов"], "correctIndex": 1, "answer": "Правильный ответ: <b>Одна общая на класс</b>. У обычного класса статический член один на весь класс, а не отдельный для каждого объекта."},
{
  "topic": "ИИ · Конструкторы · Уровень 1",
  "title": "Что выведет Ticket(8), если второй аргумент конструктора пропущен?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Ticket {\n    const int base;\n    int extra;\npublic:\n    Ticket(int b, int e = 3) : base(b), extra(e) {}\n    int price() const { return base + extra; }\n};\n\nint main() {\n    Ticket t(8);\n    cout << t.price();\n}",
  "options": [
    "8",
    "11",
    "3",
    "Ошибка компиляции"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>11<\/b>. base получает 8 через список инициализации, extra — 3 из аргумента по умолчанию. price возвращает 8 + 3."
},
{
  "topic": "ИИ · Наследование · Уровень 1",
  "title": "Как обратиться к полю A::x из объекта B с закрытым наследованием?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\npublic:\n    int x;\n    A() : x(7) {}\n};\n\nclass B : private A {\npublic:\n    int get() const { return x; }\n};\n\nint main() {\n    B b;\n    // Какая из строк выведет 7?\n}",
  "options": [
    "cout << b.x;",
    "cout << b.A::x;",
    "cout << b.get();",
    "cout << A::x;"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>cout &lt;&lt; b.get();<\/b>. Закрытое наследование оставляет x доступным методам B. Внешний код может прочитать значение через открытый get."
},
{
  "topic": "ИИ · Статические поля · Уровень 1",
  "title": "Что увидит первый объект, если второй изменил общее поле total?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Box {\n    int id;\n    static int total;\npublic:\n    Box(int n) : id(n) {}\n    void add(int v) { total += v; }\n    void print() const { cout << id << \":\" << total << \" \"; }\n};\n\nint Box::total = 1;\n\nint main() {\n    Box a(2), b(9);\n    b.add(5);\n    a.print();\n    b.print();\n}",
  "options": [
    "2:1 9:6",
    "6:2 6:9",
    "2:5 9:5",
    "2:6 9:6"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>2:6 9:6<\/b>. У a и b свои id, а Box::total у них общий. После вызова b.add(5) этот счётчик равен 6."
},
{
  "topic": "ИИ · Наследование полей · Уровень 1",
  "title": "Какие значения вернут B::get() и A::get() для одного объекта B?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\n    int x;\npublic:\n    A(int v) : x(v) {}\n    int get() const { return x; }\n};\n\nclass B : public A {\n    int x;\npublic:\n    B(int n) : A(n), x(n + 5) {}\n    int get() const { return x; }\n};\n\nint main() {\n    B b(4);\n    cout << b.get() << \" \" << b.A::get();\n}",
  "options": [
    "9 4",
    "4 9",
    "9 9",
    "4 4"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>9 4<\/b>. B::get читает B::x, а квалифицированный вызов b.A::get() читает отдельное поле A::x."
},
{
  "topic": "ИИ · Виртуальные функции · Уровень 1",
  "title": "Что напечатает p->read() до и после переназначения указателя на объект B?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\npublic:\n    virtual int read() const { return 5; }\n};\n\nclass B : public A {\npublic:\n    int read() const { return A::read() + 4; }\n};\n\nint main() {\n    A a;\n    B b;\n    A* p = &a;\n    cout << p->read() << \" \";\n    p = &b;\n    cout << p->read();\n}",
  "options": [
    "9 9",
    "5 5",
    "5 9",
    "9 5"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>5 9<\/b>. Сначала фактический тип объекта — A. После переназначения p указывает на B, где read возвращает 5 + 4."
},
{
  "topic": "ИИ · Виртуальные функции · Уровень 1",
  "title": "Совпадут ли результаты вызова show() через A* и напрямую у B?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\npublic:\n    virtual void show() const { cout << \"A\"; }\n};\nclass B : public A {\npublic:\n    void show() { cout << \"B\"; }\n};\n\nint main() {\n    B b;\n    A* p = &b;\n    p->show();\n    b.show();\n}",
  "options": [
    "BB",
    "AB",
    "AA",
    "Ошибка компиляции"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>AB<\/b>. У A::show есть const, у B::show его нет. По A* выбирается A::show, напрямую через b вызывается B::show."
},
{
  "topic": "ИИ · Ссылки и копирование · Уровень 1",
  "title": "Что выведут вызовы по значению и по ссылке для одной фигуры?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Figure {\npublic:\n    virtual char mark() const { return 'F'; }\n};\nclass Circle : public Figure {\npublic:\n    char mark() const { return 'C'; }\n};\nchar byValue(Figure f) { return f.mark(); }\nchar byRef(const Figure& f) { return f.mark(); }\n\nint main() {\n    Circle c;\n    cout << byValue(c) << byRef(c);\n}",
  "options": [
    "CC",
    "FF",
    "CF",
    "FC"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>FC<\/b>. При передаче по значению параметр становится отдельным Figure. Ссылка сохраняет фактический тип Circle."
},
{
  "topic": "ИИ · Конструкторы · Уровень 1",
  "title": "Как закончить определение конструктора Token, чтобы поле const int получило n?",
  "code": "class Token {\n    const int value;\npublic:\n    Token(int n) ___\n};",
  "options": [
    ": value(n) {}",
    "{ value = n; }",
    ": value() { value = n; }",
    "{}"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>: value(n) {}<\/b>. Константное поле получает значение в списке инициализации до входа в тело конструктора."
},
{
  "topic": "ИИ · Копирование · Уровень 1",
  "title": "Что выведет исходный объект после изменения его глубокой копии?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Cell {\n    int* p;\npublic:\n    Cell(int n) : p(new int(n)) {}\n    Cell(const Cell& c) : p(new int(*c.p)) {}\n    ~Cell() { delete p; }\n    void set(int n) { *p = n; }\n    int get() const { return *p; }\n};\n\nint main() {\n    Cell a(4);\n    Cell b = a;\n    b.set(9);\n    cout << a.get() << \" \" << b.get();\n}",
  "options": [
    "9 9",
    "4 4",
    "4 9",
    "9 4"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>4 9<\/b>. Конструктор копирования выделяет отдельную ячейку и копирует значение. b.set меняет только ячейку b."
},
{
  "topic": "ИИ · Копирование · Уровень 1",
  "title": "Что выведет самоприсваивание через ссылку на тот же объект?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Cell {\n    int* p;\npublic:\n    Cell(int n) : p(new int(n)) {}\n    ~Cell() { delete p; }\n    Cell& operator=(const Cell& other) {\n        if (this == &other) return *this;\n        delete p;\n        p = new int(*other.p);\n        return *this;\n    }\n    int get() const { return *p; }\n};\n\nint main() {\n    Cell a(6);\n    Cell& alias = a;\n    a = alias;\n    cout << a.get();\n}",
  "options": [
    "Использование освобождённой памяти",
    "6",
    "0",
    "Ошибка компиляции"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>6<\/b>. a и alias обозначают один объект. Проверка this == &amp;other сразу возвращает ссылку на a, память не освобождается."
},
{
  "topic": "ИИ · Копирование · Уровень 1",
  "title": "Какие два символа покажут создание b из a и затем присваивание уже созданному b?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Entry {\npublic:\n    Entry() {}\n    Entry(const Entry&) { cout << \"C\"; }\n    Entry& operator=(const Entry&) {\n        cout << \"A\";\n        return *this;\n    }\n};\n\nint main() {\n    Entry a;\n    Entry b = a;\n    b = a;\n}",
  "options": [
    "AA",
    "AC",
    "CC",
    "CA"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>CA<\/b>. В объявлении b создаётся через конструктор копирования. Следующая строка изменяет уже существующий объект через operator=."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 1",
  "title": "На какой объект ссылается ref после префиксного ++?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Number {\n    int v;\npublic:\n    Number(int n) : v(n) {}\n    Number& operator++() { ++v; return *this; }\n    int get() const { return v; }\n};\n\nint main() {\n    Number a(4);\n    Number& ref = ++a;\n    ++ref;\n    cout << a.get() << \" \" << ref.get();\n}",
  "options": [
    "5 6",
    "6 6",
    "4 6",
    "5 5"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>6 6<\/b>. Префикс сначала меняет a с 4 на 5 и возвращает ссылку на него. ++ref снова меняет a, теперь до 6."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 1",
  "title": "Какие значения получат prev и a после a++?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Counter {\n    int v;\npublic:\n    Counter(int n) : v(n) {}\n    Counter operator++(int) {\n        Counter old = *this;\n        ++v;\n        return old;\n    }\n    int get() const { return v; }\n};\n\nint main() {\n    Counter a(8);\n    Counter prev = a++;\n    cout << prev.get() << \" \" << a.get();\n}",
  "options": [
    "9 8",
    "9 9",
    "8 8",
    "8 9"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>8 9<\/b>. Постфикс сохраняет копию с 8, увеличивает текущий объект до 9 и возвращает старую копию."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 1",
  "title": "Сработает ли выражение 4 + p, если operator+ объявлен другом Points?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Points {\n    int v;\npublic:\n    Points(int n) : v(n) {}\n    int get() const { return v; }\n    friend Points operator+(const Points& a, const Points& b) {\n        return Points(a.v + b.v);\n    }\n};\n\nint main() {\n    Points p(6);\n    Points total = 4 + p;\n    cout << total.get();\n}",
  "options": [
    "10",
    "Ошибка компиляции",
    "6",
    "4"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>10<\/b>. Дружественный оператор — свободная функция. Его первый аргумент 4 неявно преобразуется в Points(4), а p уже имеет нужный тип."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 1",
  "title": "Что произойдёт с первым элементом, если менять его через ссылку из operator[]?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Numbers {\n    int data[2];\npublic:\n    Numbers() { data[0] = 3; data[1] = 7; }\n    int& operator[](int i) { return data[i]; }\n};\n\nint main() {\n    Numbers a;\n    int& x = a[0];\n    x += 2;\n    cout << a[0] << \" \" << a[1];\n}",
  "options": [
    "3 9",
    "3 7",
    "5 7",
    "7 5"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>5 7<\/b>. operator[] возвращает ссылку на data[0]. Поэтому изменение x увеличивает реальный элемент с 3 до 5."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 1",
  "title": "Как дружественный operator<< выведет 5/2 с fixed и точностью 2?",
  "code": "#include <iostream>\n#include <iomanip>\nusing namespace std;\n\nclass Fraction {\n    int n, d;\npublic:\n    Fraction(int a, int b) : n(a), d(b) {}\n    friend ostream& operator<<(ostream& out, const Fraction& f) {\n        out << fixed << setprecision(2) << (double)f.n / f.d;\n        return out;\n    }\n};\n\nint main() {\n    cout << Fraction(5, 2);\n}",
  "options": [
    "2.5",
    "2.50",
    "2.00",
    "2"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>2.50<\/b>. Приведение числителя к double даёт 2.5, а fixed с точностью 2 выводит две цифры после точки."
},
{
  "topic": "ИИ · Дружественные классы · Уровень 1",
  "title": "Какой метод имеет право читать закрытое поле a.code?",
  "code": "class Inspector;\nclass Cabinet {\n    int code;\n    friend class Inspector;\npublic:\n    Cabinet(int n) : code(n) {}\n};\n\n// В каждом варианте проверяется тело метода\n// int read(const Cabinet& a) const { return a.code; }",
  "options": [
    "Метод потомка Inspector",
    "Метод любого класса того же файла",
    "Обычная внешняя функция read",
    "Метод Inspector"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>Метод Inspector<\/b>. Cabinet объявляет другом именно Inspector. Доступ получают методы этого класса. Сама дружба не передаётся потомкам."
},
{
  "topic": "ИИ · Полиморфизм · Уровень 1",
  "title": "Что вернёт проверка Cat*, если указатель Animal* получен из Dog?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Animal {\npublic:\n    virtual ~Animal() {}\n    virtual int id() const { return 1; }\n};\nclass Cat : public Animal {\npublic:\n    int id() const { return 2; }\n};\nclass Dog : public Animal {\npublic:\n    int id() const { return 3; }\n};\n\nint main() {\n    Dog dog;\n    Animal* a = &dog;\n    Cat* c = dynamic_cast<Cat*>(a);\n    if (c) cout << c->id();\n    else cout << a->id();\n}",
  "options": [
    "3",
    "2",
    "1",
    "Вылетит исключение"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>3<\/b>. Неудачный dynamic_cast указателя даёт nullptr. В ветке else виртуальный вызов a-&gt;id() выбирает Dog::id."
},
{
  "topic": "ИИ · Полиморфизм · Уровень 1",
  "title": "Какие числа будут напечатаны вокруг неудачного dynamic_cast ссылки?",
  "code": "#include <iostream>\n#include <typeinfo>\nusing namespace std;\n\nclass Shape { public: virtual ~Shape() {} };\nclass Circle : public Shape {};\nclass Square : public Shape {};\n\nint main() {\n    Square s;\n    Shape& a = s;\n    try {\n        cout << 1;\n        Circle& c = dynamic_cast<Circle&>(a);\n        cout << 2;\n    } catch (const bad_cast&) {\n        cout << 3;\n    }\n}",
  "options": [
    "12",
    "13",
    "123",
    "1"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>13<\/b>. Сначала выводится 1. Приведение к ссылке Circle&amp; бросает std::bad_cast, поэтому строка с 2 пропускается, а обработчик выводит 3."
},
{
  "topic": "ИИ · Шаблоны · Уровень 1",
  "title": "Что вернёт minOf<double>(4, 3.5), если аргумент шаблона задан явно?",
  "code": "#include <iostream>\nusing namespace std;\n\ntemplate <class T>\nT minOf(T a, T b) {\n    return a < b ? a : b;\n}\n\nint main() {\n    cout << minOf<double>(4, 3.5);\n}",
  "options": [
    "4",
    "Ошибка вывода типа",
    "3.5",
    "3"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>3.5<\/b>. Тип T уже задан как double. Первый аргумент преобразуется в 4.0, а меньшим из 4.0 и 3.5 оказывается 3.5."
},
{
  "topic": "ИИ · Шаблоны · Уровень 1",
  "title": "Какие значения прочитаются из счётчиков Meter<int> и Meter<double>?",
  "code": "#include <iostream>\nusing namespace std;\n\ntemplate <class T>\nclass Meter {\npublic:\n    static int n;\n    Meter(T) { ++n; }\n};\ntemplate <class T>\nint Meter<T>::n = 0;\n\nint main() {\n    Meter<double> a(1.0), b(2.0);\n    Meter<int> c(3);\n    cout << Meter<int>::n << \" \" << Meter<double>::n;\n}",
  "options": [
    "1 1",
    "3 3",
    "2 1",
    "1 2"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>1 2<\/b>. У специализаций разные статические поля. Создан один Meter&lt;int&gt; и два Meter&lt;double&gt;."
},
{
  "topic": "ИИ · Шаблоны · Уровень 1",
  "title": "Где хранится размер в классе Buffer<T, n> и какие числа вернёт size()?",
  "code": "#include <iostream>\nusing namespace std;\n\ntemplate <class T, int n>\nclass Buffer {\n    T data[n];\npublic:\n    int size() const { return n; }\n};\n\nint main() {\n    Buffer<int, 2> a;\n    Buffer<int, 5> b;\n    cout << a.size() << \" \" << b.size();\n}",
  "options": [
    "2 5",
    "5 5",
    "5 2",
    "Ошибка компиляции"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>2 5<\/b>. n — параметр шаблона. У Buffer&lt;int, 2&gt; и Buffer&lt;int, 5&gt; разные типы и разные значения n."
},
{
  "topic": "ИИ · Наследование · Уровень 1",
  "title": "Что вернёт B::price(), если он явно вызывает одноимённый метод A?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\npublic:\n    int price() const { return 7; }\n};\nclass B : public A {\npublic:\n    int price() const { return A::price() - 2; }\n};\n\nint main() {\n    B b;\n    cout << b.price();\n}",
  "options": [
    "7",
    "5",
    "2",
    "Бесконечная рекурсия"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>5<\/b>. Квалификация A::price выбирает реализацию базового класса. B::price вычитает 2 из полученных 7."
},
{
  "topic": "ИИ · Указатели на функции · Уровень 1",
  "title": "Что станет с массивом, если Apply вызовет addTwo для каждого элемента?",
  "code": "#include <iostream>\nusing namespace std;\n\nint addTwo(int x) { return x + 2; }\n\nvoid Apply(int* a, int n, int (*f)(int)) {\n    for (int i = 0; i < n; ++i) a[i] = f(a[i]);\n}\n\nint main() {\n    int values[2] = {1, 4};\n    Apply(values, 2, addTwo);\n    cout << values[0] << \" \" << values[1];\n}",
  "options": [
    "1 4",
    "3 4",
    "3 6",
    "2 8"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>3 6<\/b>. Apply записывает результат вызова addTwo обратно в каждый элемент. Оба значения увеличиваются на 2."
},
{
  "topic": "ИИ · Абстрактные классы · Уровень 1",
  "title": "Какую строку можно вставить в main, чтобы создать объект и вывести 6?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Shape {\npublic:\n    virtual int area() const = 0;\n    virtual ~Shape() {}\n};\nclass Rect : public Shape {\npublic:\n    int area() const { return 6; }\n};\n\nint main() {\n    // Вставьте одну строку.\n}",
  "options": [
    "Shape s; cout << s.area();",
    "Shape s = Rect(); cout << s.area();",
    "Shape* s = new Shape; cout << s->area();",
    "Rect r; cout << r.area();"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>Rect r; cout &lt;&lt; r.area();<\/b>. Shape нельзя создать как самостоятельный объект из-за чисто виртуального area. Rect реализует area и возвращает 6."
},
{
  "topic": "ИИ · Виртуальные функции · Уровень 3",
  "title": "Проследите C::f, B::print и два явных вызова методов A. Что выведет программа?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\nprotected:\n    int x;\npublic:\n    A(int n) : x(n) {}\n    virtual int f() const { return x + 1; }\n    virtual void print() const { cout << f(); }\n};\n\nclass B : public A {\npublic:\n    B(int n) : A(n) {}\n    int f() const { return x * 2; }\n    void print() const {\n        A::print();\n        cout << \"/\" << A::f();\n    }\n};\n\nclass C : public B {\npublic:\n    C(int n) : B(n) {}\n    int f() const { return x + 7; }\n};\n\nint main() {\n    C c(5);\n    A* p = &c;\n    p->print();\n    cout << \" | \";\n    p->A::print();\n}",
  "options": [
    "12/6 | 12",
    "6/6 | 6",
    "10/6 | 6",
    "12/12 | 6"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>12/6 | 12<\/b>. Первый вызов выбирает B::print. Внутри A::print неквалифицированный f остаётся виртуальным и даёт C::f = 12. Прямой A::f даёт 6. Последний A::print снова вызывает C::f."
},
{
  "topic": "ИИ · Виртуальные функции · Уровень 3",
  "title": "Сравните три вызова step: через A*, через B* и с явным B::. Что останется в объекте C?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\nprotected:\n    int x;\npublic:\n    A() : x(2) {}\n    void step() { x += 2; }\n    void show() const { cout << x; }\n};\nclass B : public A {\npublic:\n    virtual void step() { x *= 3; }\n    void show() const { cout << x + 1; }\n};\nclass C : public B {\npublic:\n    void step() { x += 7; }\n};\n\nint main() {\n    C c;\n    A* a = &c;\n    B* b = &c;\n    a->step();\n    b->step();\n    c.B::step();\n    a->show();\n    cout << \" \";\n    b->show();\n}",
  "options": [
    "48 49",
    "11 12",
    "33 34",
    "33 33"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>33 34<\/b>. Через A* невиртуальный A::step даёт 4. Через B* виртуальный C::step даёт 11. Явный B::step умножает 11 на 3. show невиртуален, поэтому A и B выводят 33 и 34."
},
{
  "topic": "ИИ · Наследование полей · Уровень 3",
  "title": "Проследите отдельные поля x в A, B и C, а затем срезку объекта. Что будет выведено?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\n    int x;\npublic:\n    A() : x(2) {}\n    virtual int value() const { return x; }\n};\nclass B : public A {\n    int x;\npublic:\n    B() : x(5) {}\n    int value() const { return A::value() * 10 + x; }\n};\nclass C : public B {\n    int x;\npublic:\n    C() : x(9) {}\n    int value() const { return B::value() + x * 100; }\n};\n\nint main() {\n    C c;\n    A* p = &c;\n    A copy = c;\n    cout << p->value() << \" \" << c.B::value() << \" \" << copy.value();\n}",
  "options": [
    "9 5 2",
    "925 25 2",
    "925 925 2",
    "25 25 925"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>925 25 2<\/b>. A::value читает 2, B::value вычисляет 2 × 10 + 5 = 25. Через p выбирается C::value, поэтому прибавляется 900. Квалифицированный вызов B возвращает 25, а копия A содержит только x = 2."
},
{
  "topic": "ИИ · Ссылки и копирование · Уровень 3",
  "title": "Что выведут вызовы touch по значению и по ссылке, и какой x останется в B?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\nprotected:\n    int x;\npublic:\n    A(int n) : x(n) {}\n    virtual void step() { x += 4; }\n    virtual int get() const { return x; }\n};\nclass B : public A {\npublic:\n    B(int n) : A(n) {}\n    void step() { x *= 3; }\n    int get() const { return x + 1; }\n};\n\nint touchCopy(A a) { a.step(); return a.get(); }\nint touchRef(A& a) { a.step(); return a.get(); }\n\nint main() {\n    B b(3);\n    int left = touchCopy(b);\n    int right = touchRef(b);\n    cout << left << \" \" << right << \" \" << b.A::get();\n}",
  "options": [
    "10 10 9",
    "7 22 21",
    "7 9 9",
    "7 10 9"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>7 10 9<\/b>. touchCopy работает с отдельным A: 3 + 4 = 7. touchRef получает исходный B: step меняет его x на 9, виртуальный get возвращает 10. Явный A::get читает 9."
},
{
  "topic": "ИИ · Конструкторы и деструкторы · Уровень 3",
  "title": "Проследите создание и разрушение поля базы и двух полей производного объекта.",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Part {\n    char id;\npublic:\n    Part(char c) : id(c) { cout << \"P\" << id << \" \"; }\n    ~Part() { cout << \"p\" << id << \" \"; }\n};\nclass Base {\n    Part base;\npublic:\n    Base() : base('b') { cout << \"B \"; }\n    ~Base() { cout << \"b \"; }\n};\nclass Derived : public Base {\n    Part first, second;\npublic:\n    Derived() : second('y'), first('x') { cout << \"D \"; }\n    ~Derived() { cout << \"d \"; }\n};\n\nint main() {\n    Derived d;\n    cout << \"| \";\n}",
  "options": [
    "Pb B Py Px D | d px py b pb",
    "Pb B Px Py D | d py px b pb",
    "B Pb D Px Py | px py d pb b",
    "Pb B Px Py D | b pb d py px"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>Pb B Px Py D | d py px b pb<\/b>. Сначала создаются base и Base. Поля Derived идут по порядку объявления, то есть first, second, затем тело Derived. При разрушении сначала работает ~Derived, далее second, first, ~Base и поле base."
},
{
  "topic": "ИИ · Конструкторы и деструкторы · Уровень 3",
  "title": "Как меняется виртуальный вызов say при удалении C через A*?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\npublic:\n    virtual void say() const { cout << \"A\"; }\n    virtual ~A() { say(); }\n};\nclass B : public A {\npublic:\n    void say() const { cout << \"B\"; }\n    ~B() { say(); }\n};\nclass C : public B {\npublic:\n    void say() const { cout << \"C\"; }\n    ~C() { say(); }\n};\n\nint main() {\n    A* p = new C;\n    p->say();\n    cout << \"|\";\n    delete p;\n}",
  "options": [
    "C|CCC",
    "A|CBA",
    "C|A",
    "C|CBA"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>C|CBA<\/b>. До delete объект полностью является C. Виртуальный деструктор запускает цепочку C, B, A. В каждом деструкторе say выбирается для того класса, чей деструктор выполняется."
},
{
  "topic": "ИИ · Шаблоны и копирование · Уровень 3",
  "title": "Как меняются счётчики Item<int> и Item<double> при копировании и выходе из блока?",
  "code": "#include <iostream>\nusing namespace std;\n\ntemplate <class T>\nclass Item {\n    T value;\npublic:\n    static int live;\n    Item(T v) : value(v) { ++live; }\n    Item(const Item& other) : value(other.value) { ++live; }\n    ~Item() { --live; }\n};\ntemplate <class T>\nint Item<T>::live = 0;\n\nint main() {\n    Item<int> a(4);\n    {\n        Item<int> b = a;\n        Item<double> c(2.5);\n        a = b;\n        cout << Item<int>::live << \":\" << Item<double>::live << \" \";\n    }\n    cout << Item<int>::live << \":\" << Item<double>::live;\n}",
  "options": [
    "3:1 2:0",
    "2:1 1:0",
    "2:2 0:0",
    "1:1 1:1"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>2:1 1:0<\/b>. Копирование создаёт второй Item&lt;int&gt;. Присваивание a = b не создаёт объект и не меняет счётчик. Выход из блока уничтожает b и c, после чего остаётся только a."
},
{
  "topic": "ИИ · Копирование · Уровень 3",
  "title": "Различите цепочку присваивания, конструктор копирования и передачу по значению.",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Track {\n    int v;\npublic:\n    static int copies, assigns;\n    Track(int n) : v(n) {}\n    Track(const Track& other) : v(other.v + 10) { ++copies; }\n    Track& operator=(const Track& other) {\n        v = other.v;\n        ++assigns;\n        return *this;\n    }\n    int get() const { return v; }\n};\nint Track::copies = 0;\nint Track::assigns = 0;\n\nint readCopy(Track t) { return t.get(); }\n\nint main() {\n    Track a(2), b(5), e(0);\n    e = (b = a);\n    Track c(b);\n    int n = readCopy(c);\n    cout << e.get() << \" \" << c.get() << \" \" << n << \" \"\n         << Track::copies << \" \" << Track::assigns;\n}",
  "options": [
    "2 12 22 2 2",
    "2 2 2 0 2",
    "12 12 22 3 1",
    "2 12 12 1 2"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>2 12 22 2 2<\/b>. b = a и e = b — два присваивания, поэтому e = 2. C создаётся копированием b и получает 12. readCopy копирует c ещё раз, поэтому получает 22. Всего два копирования и два присваивания."
},
{
  "topic": "ИИ · Копирование · Уровень 3",
  "title": "Проследите глубокое присваивание, самоприсваивание b и изменение отдельной копии c.",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Cell {\n    int* p;\npublic:\n    Cell(int n) : p(new int(n)) {}\n    Cell(const Cell& other) : p(new int(*other.p)) {}\n    ~Cell() { delete p; }\n    Cell& operator=(const Cell& other) {\n        if (this == &other) return *this;\n        int* fresh = new int(*other.p);\n        delete p;\n        p = fresh;\n        return *this;\n    }\n    void set(int n) { *p = n; }\n    int get() const { return *p; }\n};\n\nint main() {\n    Cell a(2), b(5);\n    (b = a).set(7);\n    Cell& alias = b;\n    b = alias;\n    a = b;\n    Cell c(b);\n    c.set(9);\n    cout << a.get() << \" \" << b.get() << \" \" << c.get();\n}",
  "options": [
    "2 7 9",
    "9 9 9",
    "7 7 9",
    "7 9 9"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>7 7 9<\/b>. Присваивание возвращает ссылку на b, поэтому set(7) меняет b. Самоприсваивание ничего не меняет. Затем a получает копию 7, а c независимо копирует 7 и меняет только свою ячейку на 9."
},
{
  "topic": "ИИ · Указатели и копирование · Уровень 3",
  "title": "У каких View после копирования и присваивания оказался общий адрес? Что выведет программа?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass View {\n    int* p;\npublic:\n    View(int& v) : p(&v) {}\n    void set(int n) { *p = n; }\n    int get() const { return *p; }\n};\n\nint main() {\n    int x = 2, y = 4;\n    View a(x), b(y);\n    b = a;\n    View c = b;\n    b.set(9);\n    c.set(8);\n    cout << a.get() << \" \" << b.get() << \" \" << c.get() << \" \" << y;\n}",
  "options": [
    "2 9 8 4",
    "8 8 8 4",
    "8 8 8 9",
    "9 9 8 4"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>8 8 8 4<\/b>. И присваивание, и копирование копируют адрес p. Все три View теперь указывают на x. Последний set устанавливает x = 8, а y остаётся равным 4."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 3",
  "title": "Проследите a++, ++b, сложение и присваивание через ссылку. Какие три числа получатся?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Number {\n    int v;\npublic:\n    Number(int n) : v(n) {}\n    Number& operator++() { ++v; return *this; }\n    Number operator++(int) {\n        Number old = *this;\n        ++v;\n        return old;\n    }\n    Number operator+(const Number& other) const { return Number(v + other.v); }\n    int get() const { return v; }\n};\n\nint main() {\n    Number a(4), b(9);\n    Number sum = (a++) + (++b);\n    Number& alias = ++a;\n    alias = b++;\n    cout << sum.get() << \" \" << a.get() << \" \" << b.get();\n}",
  "options": [
    "15 10 11",
    "14 11 11",
    "14 6 11",
    "14 10 11"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>14 10 11<\/b>. a++ отдаёт старое 4, ++b отдаёт новое 10, поэтому sum = 14. alias ссылается на a. Из b++ в alias копируется старое 10, а b увеличивается до 11."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 3",
  "title": "Какие перегрузки * вызываются слева и справа от Dollars, и что получат a и b?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Dollars {\n    int amount;\npublic:\n    Dollars(int n) : amount(n) {}\n    int get() const { return amount; }\n    friend Dollars operator*(const Dollars& d, int k) {\n        return Dollars(d.amount * k);\n    }\n    friend Dollars operator*(int k, const Dollars& d) {\n        return d * k;\n    }\n    Dollars operator+(const Dollars& rhs) const {\n        return Dollars(amount + rhs.amount);\n    }\n};\n\nint main() {\n    Dollars a(3);\n    Dollars b = 2 * a + a * 4;\n    a = b + a;\n    cout << a.get() << \" \" << b.get();\n}",
  "options": [
    "21 18",
    "18 18",
    "18 21",
    "Ошибка компиляции"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>21 18<\/b>. 2 * a вызывает перегрузку с int слева, которая перенаправляет вызов и даёт 6. a * 4 даёт 12. b получает 18, затем только a меняется на 18 + 3 = 21."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 3",
  "title": "Какие цепочки обойдёт operator<< до и после изменения ссылок между узлами?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Node {\n    int value;\n    Node* next;\npublic:\n    Node(int n) : value(n), next(0) {}\n    void link(Node* node) { next = node; }\n    friend ostream& operator<<(ostream& out, const Node& n) {\n        const Node* p = &n;\n        while (p) {\n            out << p->value;\n            p = p->next;\n        }\n        return out;\n    }\n};\n\nint main() {\n    Node a(2), b(3), c(4), d(5);\n    a.link(&b);\n    b.link(&c);\n    cout << a << \"|\";\n    a.link(&c);\n    c.link(&d);\n    cout << a;\n}",
  "options": [
    "234|2345",
    "234|245",
    "23|245",
    "245|234"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>234|245<\/b>. Вначале переходы идут от a к b, затем к c. После переназначения a.next указывает сразу на c, а c.next ведёт к d. Повторный обход даёт 245."
},
{
  "topic": "ИИ · Ссылки и перегрузка · Уровень 3",
  "title": "Проследите operator[] в копии массива и затем его вызовы по ссылке. Что напечатается?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Values {\n    int data[3];\npublic:\n    Values() { data[0] = 2; data[1] = 4; data[2] = 6; }\n    int& operator[](int i) { return data[i]; }\n};\n\nvoid bump(Values v) { v[0] += 10; }\nvoid change(Values& v) { v[1] = v[0] + v[2]; }\n\nint main() {\n    Values a;\n    int& held = a[0];\n    bump(a);\n    held = 7;\n    change(a);\n    int copy = a[1];\n    a[2] = copy + 1;\n    cout << a[0] << \" \" << a[1] << \" \" << a[2];\n}",
  "options": [
    "12 18 19",
    "7 4 5",
    "7 13 14",
    "7 13 13"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>7 13 14<\/b>. bump меняет только скопированный массив. held меняет реальный первый элемент на 7. change работает со ссылкой, поэтому второй элемент становится 7 + 6 = 13, а третий затем получает 14."
},
{
  "topic": "ИИ · Указатели на функции · Уровень 3",
  "title": "Проследите изменение массива через Apply и два обхода reduce с разными операциями.",
  "code": "#include <iostream>\nusing namespace std;\n\nint transform(int x) { return 2 * x - 1; }\nint subtract(int a, int b) { return a - b; }\nint maxValue(int a, int b) { return a > b ? a : b; }\n\nvoid Apply(int* a, int n, int (*f)(int)) {\n    for (int i = 0; i < n; ++i) a[i] = f(a[i]);\n}\nint reduce(int* a, int n, int start, int (*f)(int, int)) {\n    for (int i = 0; i < n; ++i) start = f(start, a[i]);\n    return start;\n}\n\nint main() {\n    int a[3] = {2, 3, 5};\n    Apply(a, 3, transform);\n    cout << reduce(a, 3, 20, subtract) << \" \"\n         << reduce(a, 3, 0, maxValue) << \" \" << a[1];\n}",
  "options": [
    "10 5 3",
    "3 5 9",
    "17 9 5",
    "3 9 5"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>3 9 5<\/b>. Apply записывает 3, 5 и 9. Первый reduce последовательно вычитает их из 20 и даёт 3. Второй выбирает максимум 9. Средний элемент равен 5."
},
{
  "topic": "ИИ · Шаблоны и наследование · Уровень 3",
  "title": "Проследите, где вызывается Pair<T>::best(), а где — Triple<T>::best().",
  "code": "#include <iostream>\nusing namespace std;\n\ntemplate <class T>\nclass Pair {\n    T a, b;\npublic:\n    Pair(T x, T y) : a(x), b(y) {}\n    T best() const;\n    T sum() const { return a + b; }\n};\n\ntemplate <class T>\nT Pair<T>::best() const { return a > b ? a : b; }\n\ntemplate <class T>\nclass Triple : public Pair<T> {\n    T third;\npublic:\n    Triple(T a, T b, T c) : Pair<T>(a, b), third(c) {}\n    T best() const {\n        T m = Pair<T>::best();\n        return m > third ? m : third;\n    }\n};\n\nint main() {\n    Triple<int> t(2, 7, 9);\n    Triple<double> d(2.5, 1.5, 3.5);\n    const Pair<int>& p = t;\n    cout << p.best() << \" \" << t.best() << \" \" << d.best() << \" \" << d.sum();\n}",
  "options": [
    "9 9 3.5 4",
    "7 7 2.5 7.5",
    "7 9 3.5 4",
    "7 9 3.5 7.5"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>7 9 3.5 4<\/b>. best невиртуален. Через p выбирается базовый максимум 7. У t выбирается 9 с учётом третьего поля, у d — 3.5. Унаследованный sum складывает только два поля Pair: 2.5 + 1.5 = 4."
},
{
  "topic": "ИИ · Конструкторы и наследование · Уровень 3",
  "title": "Как порядок инициализации полей и вызов виртуального value определяют оба результата?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Entry {\n    const int first;\n    const int second;\npublic:\n    Entry(int n) : second(first + 1), first(n) {}\n    int pack() const { return first * 10 + second; }\n};\nclass Base {\n    Entry slot;\npublic:\n    Base(int n) : slot(n) {}\n    virtual int value() const { return slot.pack(); }\n};\nclass Derived : public Base {\n    Entry slot;\npublic:\n    Derived(int n) : slot(n), Base(n + 1) {}\n    int value() const { return Base::value() + slot.pack(); }\n};\n\nint main() {\n    Derived d(7);\n    const Base& b = d;\n    cout << b.value() << \" \" << b.Base::value();\n}",
  "options": [
    "Без определённого результата",
    "167 89",
    "78 89",
    "156 78"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>167 89<\/b>. В каждом Entry first объявлен раньше second и поэтому инициализируется первым. У Base получается 89, у Derived — 78. Виртуальный вызов складывает оба значения, явный Base::value возвращает 89."
},
{
  "topic": "ИИ · Полиморфизм · Уровень 3",
  "title": "Для каких элементов сработает указательное приведение, а для каких — обработчик ссылочного?",
  "code": "#include <iostream>\n#include <typeinfo>\nusing namespace std;\n\nclass Animal {\npublic:\n    virtual ~Animal() {}\n    virtual int id() const { return 1; }\n};\nclass Cat : public Animal {\npublic:\n    int id() const { return 7; }\n};\nclass Dog : public Animal {\npublic:\n    int id() const { return 4; }\n};\n\nvoid show(Animal& a) {\n    Cat* p = dynamic_cast<Cat*>(&a);\n    if (p) {\n        cout << \"C\" << p->id() << \" \";\n    } else {\n        try {\n            Cat& c = dynamic_cast<Cat&>(a);\n            cout << \"R\" << c.id() << \" \";\n        } catch (const bad_cast&) {\n            cout << \"D\" << a.id() << \" \";\n        }\n    }\n}\n\nint main() {\n    Dog dog;\n    Cat cat;\n    Animal* team[2] = {&dog, &cat};\n    for (int i = 0; i < 2; ++i) show(*team[i]);\n}",
  "options": [
    "R4 C7",
    "C4 C7",
    "D1 C7",
    "D4 C7"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>D4 C7<\/b>. Для Dog указательное приведение возвращает nullptr, ссылочное бросает bad_cast, а a.id виртуально даёт 4. Для Cat указательное приведение проходит и выводится C7."
},
{
  "topic": "ИИ · Абстрактные классы · Уровень 3",
  "title": "Почему Square нельзя создать, и что выведется после исправления его метода area()?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Shape {\npublic:\n    virtual int area() const = 0;\n    virtual ~Shape() {}\n};\nclass Rect : public Shape {\n    int w, h;\npublic:\n    Rect(int a, int b) : w(a), h(b) {}\n    int area() const { return w * h; }\n};\nclass Square : public Shape {\n    int side;\npublic:\n    Square(int n) : side(n) {}\n    int area() { return side * side; }\n};\nint total(Shape** a, int n) {\n    int sum = 0;\n    for (int i = 0; i < n; ++i) sum += a[i]->area();\n    return sum;\n}\n\nint main() {\n    Rect r(2, 2);\n    Square s(3);\n    Shape* a[2] = {&r, &s};\n    cout << total(a, 2);\n}",
  "options": [
    "Нужен const в Square::area(), затем вывод 13",
    "Достаточно добавить virtual к Square::area(), затем вывод 13",
    "Нужен const в Square::area(), затем вывод 10",
    "Исправления не нужны, вывод 13"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>Нужен const в Square::area(), затем вывод 13<\/b>. Без const метод Square::area не переопределяет чисто виртуальный Shape::area() const. После добавления const вызываются Rect::area и Square::area, их сумма 4 + 9 = 13."
},
{
  "topic": "ИИ · Дружественные классы · Уровень 3",
  "title": "Какие части объекта читает Audit и куда попадает виртуальный вызов из Audit::score?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Base {\n    int secret;\n    friend class Audit;\npublic:\n    Base(int n) : secret(n) {}\n    virtual int read() const { return secret; }\n};\nclass Derived : public Base {\n    int extra;\npublic:\n    Derived(int n, int e) : Base(n), extra(e) {}\n    int read() const { return Base::read() + extra; }\n};\nclass Audit {\npublic:\n    static int score(const Base& b) {\n        return b.secret * 10 + b.read();\n    }\n};\n\nint main() {\n    Derived d(3, 5);\n    cout << Audit::score(d) << \" \" << d.Base::read();\n}",
  "options": [
    "33 3",
    "38 8",
    "38 3",
    "Ошибка доступа к Base::secret"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>38 3<\/b>. Audit может читать закрытое поле Base: оно равно 3. b.read() виртуально вызывает Derived::read и даёт 8. Сумма 30 + 8 = 38. Явный d.Base::read() возвращает 3."
},
{
  "topic": "ИИ · Полиморфизм и static · Уровень 3",
  "title": "Какие вызовы увеличат общий счётчик calls при вычислении площадей?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Shape {\n    static int calls;\npublic:\n    virtual int area() const = 0;\n    virtual ~Shape() {}\n    int measure() const {\n        ++calls;\n        return area();\n    }\n    static int measured() { return calls; }\n};\nint Shape::calls = 0;\nclass Rect : public Shape {\n    int w, h;\npublic:\n    Rect(int a, int b) : w(a), h(b) {}\n    int area() const { return w * h; }\n};\nclass Square : public Shape {\n    int side;\npublic:\n    Square(int n) : side(n) {}\n    int area() const { return side * side; }\n};\nint sum(Shape** shapes, int n) {\n    int total = 0;\n    for (int i = 0; i < n; ++i) total += shapes[i]->measure();\n    return total;\n}\n\nint main() {\n    Rect a(2, 4), c(1, 7);\n    Square b(3);\n    Shape* shapes[3] = {&a, &b, &c};\n    int total = sum(shapes, 3);\n    int second = shapes[1]->area();\n    cout << total << \" \" << second << \" \" << Shape::measured();\n}",
  "options": [
    "24 9 4",
    "24 9 3",
    "16 9 3",
    "24 8 3"
  ],
  "correctIndex": 1,
  "answer": "Правильный ответ: <b>24 9 3<\/b>. Каждый вызов measure увеличивает общий счётчик и затем вызывает подходящий area. Сумма 8 + 9 + 7 = 24. Прямой вызов area для квадрата даёт 9 без увеличения calls."
},
{
  "topic": "ИИ · Копирование и деструкторы · Уровень 3",
  "title": "Проследите, где создаются копии в relay и inspect и когда они уничтожаются.",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Token {\n    int id;\npublic:\n    Token(int n) : id(n) { cout << \"N\" << id << \" \"; }\n    Token(const Token& other) : id(other.id + 1) { cout << \"C\" << id << \" \"; }\n    ~Token() { cout << \"D\" << id << \" \"; }\n    int get() const { return id; }\n};\n\nvoid inspect(const Token& t) { cout << \"[\" << t.get() << \"] \"; }\nvoid relay(Token t) {\n    inspect(t);\n    Token local(t);\n    inspect(local);\n}\n\nint main() {\n    Token t(2);\n    relay(t);\n    inspect(t);\n    cout << \"| \";\n}",
  "options": [
    "N2 C2 [2] C2 [2] D2 D2 [2] | D2",
    "N2 [2] C3 [3] D3 [2] | D2",
    "N2 C3 [3] C4 [4] D3 D4 [2] | D2",
    "N2 C3 [3] C4 [4] D4 D3 [2] | D2"
  ],
  "correctIndex": 3,
  "answer": "Правильный ответ: <b>N2 C3 [3] C4 [4] D4 D3 [2] | D2<\/b>. В параметр relay создаётся копия с id = 3. local копируется из параметра и получает 4. Ссылочные вызовы inspect копий не создают. Сначала уничтожается local, затем параметр, в конце main — исходный t."
},
{
  "topic": "ИИ · Вложенные классы · Уровень 3",
  "title": "В каком порядке меняется голова списка при push, pop и повторной вставке снятого узла?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Stack {\npublic:\n    class Node {\n        int value;\n        Node* next;\n    public:\n        Node(int v) : value(v), next(0) {}\n        int get() const { return value; }\n        void link(Node* p) { next = p; }\n        Node* after() const { return next; }\n    };\nprivate:\n    Node* head;\npublic:\n    Stack() : head(0) {}\n    void push(Node& n) {\n        n.link(head);\n        head = &n;\n    }\n    int pop() {\n        int v = head->get();\n        head = head->after();\n        return v;\n    }\n    int first() const { return head->get(); }\n    int second() const { return head->after()->get(); }\n};\n\nint main() {\n    Stack::Node a(4), b(6), c(8);\n    Stack s;\n    s.push(a);\n    s.push(b);\n    s.push(c);\n    int x = s.pop();\n    int y = s.pop();\n    s.push(c);\n    cout << x << \" \" << y << \" \" << s.first() << \" \" << s.second();\n}",
  "options": [
    "8 6 8 4",
    "4 6 8 4",
    "8 6 8 6",
    "8 6 4 8"
  ],
  "correctIndex": 0,
  "answer": "Правильный ответ: <b>8 6 8 4<\/b>. После трёх вставок цепочка 8 → 6 → 4. Удаления снимают 8 и 6. Повторный push(c) перенаправляет next узла 8 на текущую голову 4, поэтому остаётся 8 → 4."
},
{
  "topic": "ИИ · Уровни доступа · Уровень 3",
  "title": "Какую строку можно вставить, чтобы обратиться к объекту C с закрытой базой A и вывести 64?",
  "code": "#include <iostream>\nusing namespace std;\n\nclass A {\nprotected:\n    int shared;\npublic:\n    int open;\n    A() : shared(3), open(2) {}\n};\nclass B : private A {\npublic:\n    B() { open += 4; }\n    int get() const { return open * 10 + shared; }\n};\nclass C : public B {\npublic:\n    int value() const { return get() + 1; }\n};\n\nint main() {\n    C c;\n    // Вставьте одну строку.\n}",
  "options": [
    "cout << c.open;",
    "A& a = c; cout << a.open;",
    "cout << c.value();",
    "cout << c.A::open;"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>cout &lt;&lt; c.value();<\/b>. A недоступен снаружи через закрытое наследование B. Открытый метод B::get может читать члены своей базовой части и возвращает 6 × 10 + 3 = 63. Открытый C::value добавляет 1."
},
{
  "topic": "ИИ · Перегрузка операторов · Уровень 3",
  "title": "Проследите operator+, унарный минус, присваивание и вывод через ссылку ref.",
  "code": "#include <iostream>\nusing namespace std;\n\nclass Num {\n    int v;\npublic:\n    Num(int n) : v(n) {}\n    Num operator+(const Num& b) const { return Num(v + b.v); }\n    friend Num operator-(const Num& a) { return Num(-a.v); }\n    friend ostream& operator<<(ostream& out, const Num& a) {\n        return out << \"[\" << a.v << \"]\";\n    }\n};\n\nint main() {\n    Num a(3), b(7);\n    const Num& ref = b;\n    Num c = -(a + ref);\n    b = -c + a;\n    cout << ref << \" \" << c << \" \" << -(b + a);\n}",
  "options": [
    "[7] [-10] [-16]",
    "[13] [10] [-16]",
    "[13] [-10] [-16]",
    "[13] [-10] [-10]"
  ],
  "correctIndex": 2,
  "answer": "Правильный ответ: <b>[13] [-10] [-16]<\/b>. Сначала c получает −(3 + 7) = −10. Затем b получает 10 + 3 = 13, и ref читает изменённый b. Последнее выражение создаёт результат −(13 + 3) = −16."
}
],
};

initialize();
