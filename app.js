
// ======================================
// SKILLORA - SUPABASE CONFIGURATION
// ======================================

const SUPABASE_URL = "https://nfjuzcocbnwxzbtkwqrp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_vMwxayqO4cNxkZKFnySLig_jQ-20qD0";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

console.log("SKILLORA Supabase connection initialized!");

// ======================================
// QUIZ QUESTIONS
// ======================================

const QUESTION_BANK = {
    "HTML & CSS": [
        { q: "Which HTML element is used for the largest heading by default?", o: ["<h6>", "<heading>", "<h1>", "<head>"], a: 2 },
        { q: "Which CSS property changes the text color?", o: ["font-style", "color", "background", "text-size"], a: 1 },
        { q: "Which layout system is designed for arranging items in one dimension?", o: ["Flexbox", "SQL", "DOM", "HTTP"], a: 0 }
    ],
    "JavaScript": [
        { q: "Which keyword declares a block-scoped variable that can be reassigned?", o: ["const", "let", "static", "define"], a: 1 },
        { q: "What does === compare in JavaScript?", o: ["Only values", "Only types", "Value and type", "Object size"], a: 2 },
        { q: "Which method adds an item to the end of an array?", o: ["push()", "pop()", "shift()", "slice()"], a: 0 }
    ],
    "SQL & Databases": [
        { q: "Which SQL command retrieves data from a table?", o: ["GET", "OPEN", "SELECT", "FETCH TABLE"], a: 2 },
        { q: "What is a primary key used for?", o: ["Styling a table", "Uniquely identifying a row", "Encrypting a database", "Sorting every column"], a: 1 },
        { q: "Which clause filters rows in a SQL query?", o: ["ORDER BY", "GROUP BY", "WHERE", "JOIN"], a: 2 }
    ],
    "Python": [
        { q: "Which symbol starts a comment in Python?", o: ["//", "#", "<!--", "**"], a: 1 },
        { q: "Which data type stores an ordered, changeable collection?", o: ["tuple", "list", "str", "bool"], a: 1 },
        { q: "Which keyword defines a function in Python?", o: ["function", "func", "def", "make"], a: 2 }
    ]
};

// ======================================
// LEARNING RECOMMENDATIONS
// ======================================

const LEARNING = {
    "HTML & CSS": {
        title: "Strengthen your web foundations",
        body: "Review semantic HTML, the CSS box model and responsive layouts. Build a one-page profile site to practise.",
        url: "https://developer.mozilla.org/en-US/docs/Learn"
    },
    "JavaScript": {
        title: "Practise JavaScript fundamentals",
        body: "Focus on variables, arrays, functions and comparisons. Try small exercises before moving to DOM projects.",
        url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"
    },
    "SQL & Databases": {
        title: "Learn to query structured data",
        body: "Practise SELECT, WHERE, JOIN and primary keys using a small sample database.",
        url: "https://sqlbolt.com/"
    },
    "Python": {
        title: "Build confidence with Python basics",
        body: "Practise data types, conditions, loops, lists and functions with short programs.",
        url: "https://docs.python.org/3/tutorial/"
    }
};

// ======================================
// GLOBAL VARIABLES
// ======================================

const $ = id => document.getElementById(id);

let profile = null;
let attempts = [];

let selectedTopic = "HTML & CSS";
let questionIndex = 0;
let selectedAnswer = null;
let answers = [];

// ======================================
// LOCAL STORAGE
// ======================================

function save() {
    localStorage.setItem("skillora_profile", JSON.stringify(profile));
    localStorage.setItem("skillora_attempts", JSON.stringify(attempts));
}

// ======================================
// SCREEN MANAGEMENT
// ======================================

function show(id) {
    ["setupPanel", "dashboard", "quizPanel", "resultPanel"].forEach(x => {
        const element = $(x);
        if (element) element.classList.add("hidden");
    });

    if ($(id)) $(id).classList.remove("hidden");
}

// ======================================
// HTML SECURITY HELPER
// ======================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

// ======================================
// STUDENT AUTHENTICATION
// ======================================

const signupForm = $("signup-form");
const loginForm = $("login-form");
const logoutButton = $("logout-button");
const authMessage = $("auth-message");
const authSection = $("auth-section");

function updateAuthScreen(isLoggedIn) {
    if (!authSection) return;

    if (signupForm) signupForm.hidden = isLoggedIn;
    if (loginForm) loginForm.hidden = isLoggedIn;
    if (logoutButton) logoutButton.hidden = !isLoggedIn;

    authSection.classList.toggle("logged-in", isLoggedIn);
}

// ======================================
// LOAD QUIZ HISTORY FROM SUPABASE
// ======================================

async function loadStudentAttempts(userId) {
    const { data, error } = await supabaseClient
        .from("quiz_attempts")
        .select("topic, score, total_questions, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Could not load quiz history:", error.message);
        attempts = [];
        return;
    }

    attempts = (data || []).map(item => ({
        topic: item.topic,
        score: item.score,
        total: item.total_questions,
        date: item.created_at
    }));

    console.log("Student quiz history loaded from Supabase!");
}

// ======================================
// SAVE AND LOAD STUDENT PROFILE
// ======================================

async function saveStudentProfile(user) {
    if (!user) return;

    // Get profile details from account metadata first.
    let name = user.user_metadata?.display_name;
    let goal = user.user_metadata?.learning_goal;

    // If metadata is missing, try retrieving the saved profile.
    if (!name || !goal) {
        const { data, error } = await supabaseClient
            .from("profiles")
            .select("display_name, learning_goal")
            .eq("id", user.id)
            .maybeSingle();

        if (!error && data) {
            name = name || data.display_name;
            goal = goal || data.learning_goal;
        }
    }

    name = name || user.email?.split("@")[0] || "Student";
    goal = goal || "Improve my digital skills";

    const { error } = await supabaseClient
        .from("profiles")
        .upsert({
            id: user.id,
            display_name: name,
            learning_goal: goal
        });

    if (error) {
        console.error("Profile saving error:", error.message);
        if (authMessage) {
            authMessage.textContent = "Your account is logged in, but your profile could not be saved: " + error.message;
        }
        return;
    }

    profile = { name, goal };

    localStorage.setItem("skillora_profile", JSON.stringify(profile));

    // Show logged-in screen immediately after profile is ready.
    updateAuthScreen(true);

    await loadStudentAttempts(user.id);

    if (authMessage) {
        authMessage.textContent = "Welcome, " + name + "! Your profile and quiz history are loaded.";
    }

    renderDashboard();
}

// ======================================
// STUDENT REGISTRATION
// ======================================

if (signupForm) {
    signupForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const name = $("signup-name").value.trim();
        const goal = $("signup-goal").value.trim();
        const email = $("signup-email").value.trim();
        const password = $("signup-password").value;

        if (authMessage) authMessage.textContent = "Creating your account...";

        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    display_name: name,
                    learning_goal: goal
                },
                emailRedirectTo: window.location.origin + window.location.pathname
            }
        });

        if (error) {
            authMessage.textContent = error.message;
            return;
        }

        signupForm.reset();

        if (data.session) {
            await saveStudentProfile(data.user);
        } else {
            authMessage.textContent =
                "Account created! Check your email, confirm your account, and then log in.";
        }
    });
}

// ======================================
// STUDENT LOGIN
// ======================================

if (loginForm) {
    loginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const email = $("login-email").value.trim();
        const password = $("login-password").value;

        authMessage.textContent = "Logging in...";

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            authMessage.textContent = error.message;
            return;
        }

        loginForm.reset();
        await saveStudentProfile(data.user);
    });
}

// ======================================
// STUDENT LOGOUT
// ======================================

if (logoutButton) {
    logoutButton.addEventListener("click", async function() {
        authMessage.textContent = "Logging out...";

        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            authMessage.textContent = error.message;
            return;
        }

        profile = null;
        attempts = [];

        localStorage.removeItem("skillora_profile");
        localStorage.removeItem("skillora_attempts");

        updateAuthScreen(false);

        authMessage.textContent = "You have logged out successfully.";

        show("setupPanel");
    });
}

// ======================================
// RESTORE EXISTING LOGIN SESSION
// ======================================

async function checkExistingSession() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error("Session check failed:", error.message);
        updateAuthScreen(false);
        return false;
    }

    if (data.session?.user) {
        await saveStudentProfile(data.session.user);
        return Boolean(profile);
    }

    updateAuthScreen(false);
    profile = null;
    attempts = [];

    return false;
}

// ======================================
// RENDER TOPICS
// ======================================

function renderTopics() {
    $("topicList").innerHTML = Object.keys(QUESTION_BANK).map((topic, index) => `
        <label class="topic-option ${topic === selectedTopic ? "selected" : ""}">
            <span class="topic-icon">${["H", "JS", "DB", "Py"][index]}</span>
            <span>
                <strong>${escapeHTML(topic)}</strong>
                <small>3 sample questions</small>
            </span>
            <input type="radio" name="topic" value="${escapeHTML(topic)}"
                ${topic === selectedTopic ? "checked" : ""}>
        </label>
    `).join("");

    document.querySelectorAll('input[name="topic"]').forEach(element => {
        element.addEventListener("change", event => {
            selectedTopic = event.target.value;
            renderTopics();
        });
    });
}

// ======================================
// SAVE LOCAL DEMO PROFILE
// ======================================

function saveProfile() {
    const name = $("studentName").value.trim();

    if (!name) {
        alert("Please enter your name first.");
        $("studentName").focus();
        return;
    }

    profile = {
        name,
        goal: $("careerGoal").value
    };

    save();
    renderDashboard();
}

// ======================================
// FIND LATEST RESULT PER TOPIC
// ======================================

function latestByTopic() {
    const map = {};

    attempts.forEach(attempt => {
        if (!map[attempt.topic] ||
            new Date(attempt.date) > new Date(map[attempt.topic].date)) {
            map[attempt.topic] = attempt;
        }
    });

    return map;
}

// ======================================
// STUDENT DASHBOARD
// ======================================

function renderDashboard() {
    if (!profile) {
        show("setupPanel");
        return;
    }

    show("dashboard");

    $("welcomeName").textContent = profile.name;
    $("goalText").textContent = `Learning goal: ${profile.goal}`;
    $("attemptCount").textContent = attempts.length;

    const latest = attempts[attempts.length - 1];
    $("latestScore").textContent = latest ? `${latest.score}%` : "—";

    const entries = Object.entries(latestByTopic());
    const weakest = entries.slice().sort((a, b) => a[1].score - b[1].score)[0];

    $("weakTopic").textContent = weakest ? weakest[0] : "—";

    $("progressEmpty").classList.toggle("hidden", entries.length > 0);

    $("progressList").innerHTML = entries.map(([topic, attempt]) => `
        <div>
            <div class="progress-row-head">
                <strong>${escapeHTML(topic)}</strong>
                <span>${attempt.score}%</span>
            </div>
            <div class="bar">
                <span style="width:${Math.max(0, Math.min(100, attempt.score))}%"></span>
            </div>
        </div>
    `).join("");

    $("historyList").innerHTML = attempts.length
        ? attempts.slice().reverse().slice(0, 6).map(attempt => `
            <div class="history-item">
                <div>
                    <strong>${escapeHTML(attempt.topic)}</strong>
                    <small>${new Date(attempt.date).toLocaleString()}</small>
                </div>
                <span class="history-score">${attempt.score}%</span>
            </div>
        `).join("")
        : '<p class="muted">No attempts yet.</p>';

    renderRecommendations();
}

// ======================================
// RECOMMENDATION HTML
// ======================================

function recommendationHTML(topic) {
    const recommendation = LEARNING[topic];

    return `
        <article class="recommendation-card">
            <strong>${escapeHTML(recommendation.title)}</strong>
            <p>${escapeHTML(recommendation.body)}</p>
            <a href="${recommendation.url}" target="_blank" rel="noopener">
                Open learning resource ↗
            </a>
        </article>
    `;
}

// ======================================
// RENDER RECOMMENDATIONS
// ======================================

function renderRecommendations() {
    const entries = Object.entries(latestByTopic())
        .sort((a, b) => a[1].score - b[1].score);

    const topics = entries
        .filter(item => item[1].score < 80)
        .slice(0, 2)
        .map(item => item[0]);

    $("recommendationList").innerHTML = topics.length
        ? topics.map(recommendationHTML).join("")
        : '<p class="muted">Complete an assessment to receive topic-based recommendations.</p>';
}

// ======================================
// START QUIZ
// ======================================

function startQuiz() {
    questionIndex = 0;
    answers = [];
    selectedAnswer = null;

    show("quizPanel");
    renderQuestion();
}

// ======================================
// DISPLAY QUESTION
// ======================================

function renderQuestion() {
    const questions = QUESTION_BANK[selectedTopic];
    const question = questions[questionIndex];

    $("quizTopicLabel").textContent = selectedTopic.toUpperCase();
    $("questionText").textContent = question.q;

    $("questionCounter").textContent =
        `QUESTION ${questionIndex + 1} / ${questions.length}`;

    $("quizProgressBar").style.width =
        `${(questionIndex / questions.length) * 100}%`;

    $("answerOptions").innerHTML = question.o.map((option, index) => `
        <button type="button" class="answer-option" data-index="${index}">
            <span class="letter">${String.fromCharCode(65 + index)}</span>
            <span>${escapeHTML(option)}</span>
        </button>
    `).join("");

    document.querySelectorAll(".answer-option").forEach(element => {
        element.addEventListener("click", () => {
            selectedAnswer = Number(element.dataset.index);

            document.querySelectorAll(".answer-option").forEach(option => {
                option.classList.toggle("selected", option === element);
            });

            $("nextQuestion").disabled = false;
        });
    });

    selectedAnswer = null;
    $("nextQuestion").disabled = true;

    $("nextQuestion").textContent =
        questionIndex === questions.length - 1
            ? "Finish assessment →"
            : "Next question →";
}

// ======================================
// NEXT QUESTION
// ======================================

function nextQuestion() {
    if (selectedAnswer === null) return;

    answers.push(selectedAnswer);
    questionIndex++;

    if (questionIndex < QUESTION_BANK[selectedTopic].length) {
        renderQuestion();
    } else {
        finishQuiz();
    }
}

// ======================================
// FINISH QUIZ AND SAVE RESULT
// ======================================

async function finishQuiz() {
    const questions = QUESTION_BANK[selectedTopic];

    const correct = answers.reduce(
        (total, answer, index) =>
            total + (answer === questions[index].a ? 1 : 0),
        0
    );

    const score = Math.round((correct / questions.length) * 100);

    const attempt = {
        topic: selectedTopic,
        score,
        correct,
        total: questions.length,
        date: new Date().toISOString()
    };

    attempts.push(attempt);
    save();

    show("resultPanel");

    $("resultScore").textContent = `${score}%`;

    $("scoreCircle").style.setProperty("--score", `${score * 3.6}deg`);

    $("resultMessage").textContent =
        score >= 80
            ? "Strong result! Keep practising to maintain this skill."
            : score >= 50
                ? "Good start. Focus on the concepts you missed and try again."
                : "This topic needs more practice. Use the learning resource below, then retake the assessment.";

    $("resultBreakdown").innerHTML = `
        <div class="breakdown-row">
            <span>Topic</span>
            <strong>${escapeHTML(selectedTopic)}</strong>
        </div>
        <div class="breakdown-row">
            <span>Correct answers</span>
            <strong>${correct} of ${questions.length}</strong>
        </div>
        <div class="breakdown-row">
            <span>Assessment score</span>
            <strong>${score}%</strong>
        </div>
    `;

    $("resultRecommendations").innerHTML = recommendationHTML(selectedTopic);

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        $("resultMessage").textContent +=
            " Database saving requires an active student login.";
        return;
    }

    const { error } = await supabaseClient
        .from("quiz_attempts")
        .insert({
            user_id: user.id,
            topic: selectedTopic,
            score,
            total_questions: questions.length
        });

    if (error) {
        console.error("Quiz result saving failed:", error.message);

        $("resultMessage").textContent +=
            " Your result is saved locally, but database saving failed.";
    } else {
        console.log("Quiz result successfully saved in Supabase!");

        $("resultMessage").textContent +=
            " Your assessment result has also been saved to your database!";
    }
}

// ======================================
// BUTTON EVENT LISTENERS
// ======================================

$("saveProfile").addEventListener("click", saveProfile);

$("editProfile").addEventListener("click", () => {
    show("setupPanel");
});

$("startQuiz").addEventListener("click", startQuiz);

$("nextQuestion").addEventListener("click", nextQuestion);

$("cancelQuiz").addEventListener("click", renderDashboard);

$("backToDashboard").addEventListener("click", renderDashboard);

$("resetData").addEventListener("click", () => {
    if (confirm("Delete this browser's demo profile and quiz history?")) {
        localStorage.removeItem("skillora_profile");
        localStorage.removeItem("skillora_attempts");

        profile = null;
        attempts = [];

        $("studentName").value = "";
        show("setupPanel");
    }
});

// ======================================
// FLUID CURSOR EFFECT
// ======================================

function initCursorEffect() {
    if (
        window.matchMedia("(pointer: coarse)").matches ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;

    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    document.body.appendChild(glow);

    let x = -100;
    let y = -100;

    document.addEventListener("pointermove", event => {
        x = event.clientX;
        y = event.clientY;

        glow.style.transform =
            `translate3d(${x - 100}px, ${y - 100}px, 0)`;
        glow.classList.add("cursor-visible");
    });

    document.addEventListener("pointerleave", () => {
        glow.classList.remove("cursor-visible");
    });
}

// ======================================
// INITIALIZE SKILLORA
// ======================================

async function init() {
    renderTopics();

    updateAuthScreen(false);

    await checkExistingSession();

    if (profile) {
        $("studentName").value = profile.name;
        $("careerGoal").value = profile.goal;
        renderDashboard();
    } else {
        show("setupPanel");
    }

    initCursorEffect();
}

init();
