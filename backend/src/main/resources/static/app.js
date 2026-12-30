/**
 * ============================================================================
 * HOKIETUTOR - VT CANVAS AI STUDY SCHEDULER (WEB APPLICATION)
 * Hackathon Project for VT Hacks
 * ============================================================================
 * This standalone web application receives scraped data from the HokieTutor
 * Chrome extension, asks for individual course academic goals and weekly
 * availability (24-hour / minute-accurate busy blocks), and generates a
 * personalized multi-course study schedule.
 * ============================================================================
 */

'use strict';

// ============================================================================
// 0. BACKEND CONNECTION
// ============================================================================

const API_BASE_URL = "http://localhost:8080";

// ============================================================================
// 1. DATA STRUCTURES & DEFAULT STATE (FALL 2026)
// ============================================================================

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday"
];

const BUSY_DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const SHORT_TO_LONG_DAY = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday"
};

const LONG_TO_SHORT_DAY = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun"
};

const TIME_SLOTS = [
  { hour: 8, label: "8:00 AM" },
  { hour: 9, label: "9:00 AM" },
  { hour: 10, label: "10:00 AM" },
  { hour: 11, label: "11:00 AM" },
  { hour: 12, label: "12:00 PM" },
  { hour: 13, label: "1:00 PM" },
  { hour: 14, label: "2:00 PM" },
  { hour: 15, label: "3:00 PM" },
  { hour: 16, label: "4:00 PM" },
  { hour: 17, label: "5:00 PM" },
  { hour: 18, label: "6:00 PM" },
  { hour: 19, label: "7:00 PM" },
  { hour: 20, label: "8:00 PM" },
  { hour: 21, label: "9:00 PM" }
];

const DEFAULT_COURSES = [
  {
    id: "course_1226",
    code: "MATH 1226 (Juste CRN 87487)",
    name: "Calculus of a Single Variable II",
    term: "2026 Fall",
    currentGrade: 84.5,
    letterGrade: "B",
    goalGrade: "A",
    confidence: "low",
    weeklyHours: 4,
    enabled: true,
    color: "#861F41",
    focusTopics: "Integration by Parts, Power Series & Taylor Polynomials, Parametric Equations",
    nextExam: { name: "Midterm 1: Integration & Series", daysAway: 4, date: "2026-09-23" }
  },
  {
    id: "course_psyc",
    code: "PSYC 1004",
    name: "Introductory Psychology",
    term: "2026 Fall",
    currentGrade: 91.5,
    letterGrade: "A-",
    goalGrade: "A",
    confidence: "high",
    weeklyHours: 2,
    enabled: true,
    color: "#7c3aed",
    focusTopics: "Cognitive Development, Memory Consolidation, Behavioral Conditioning",
    nextExam: { name: "Unit 2 Exam: Brain & Cognition", daysAway: 12, date: "2026-10-01" }
  },
  {
    id: "course_enge",
    code: "ENGE 1215",
    name: "Foundations of Green Engineering",
    term: "2026 Fall",
    currentGrade: 87.0,
    letterGrade: "B+",
    goalGrade: "A-",
    confidence: "medium",
    weeklyHours: 3,
    enabled: true,
    color: "#059669",
    focusTopics: "Life Cycle Assessment (LCA), Carbon Metrics, Sustainable Materials",
    nextExam: { name: "Design Milestone 1", daysAway: 8, date: "2026-09-27" }
  },
  {
    id: "course_2114",
    code: "CS 2114",
    name: "Software Design & Data Structures",
    term: "2026 Fall",
    currentGrade: 83.2,
    letterGrade: "B",
    goalGrade: "A-",
    confidence: "medium",
    weeklyHours: 4,
    enabled: true,
    color: "#E87722",
    focusTopics: "Binary Search Trees, Recursion, Memory Allocation",
    nextExam: { name: "Project 2: Linked Deque", daysAway: 6, date: "2026-09-25" }
  }
];

let appState = {
  currentStep: 1,
  activeTerm: "2026 Fall",
  vtEmail: "",
  courses: JSON.parse(JSON.stringify(DEFAULT_COURSES)),
  studyHabits: {
    studySpeed: "balanced",
    sessionLength: 45,
    tutoringStyle: "practice"
  },
  busySlots: {},
  busyBlocks: [],
  studySessions: []
};

// ============================================================================
// 2. LOCAL STORAGE PERSISTENCE HELPER
// ============================================================================

function saveStateToStorage() {
  try {
    localStorage.setItem("hokieTutorAppState", JSON.stringify(appState));
  } catch (err) {
    console.warn("Could not save to localStorage:", err);
  }
}

function loadStateFromStorage() {
  try {
    const raw = localStorage.getItem("hokieTutorAppState");
    if (raw) {
      const parsed = JSON.parse(raw);
      appState = Object.assign(appState, parsed);
    }
  } catch (err) {
    console.warn("Could not load from localStorage:", err);
  }

  if (!appState.busySlots || typeof appState.busySlots !== "object") {
    appState.busySlots = {};
  }
  if (!Array.isArray(appState.busyBlocks)) {
    appState.busyBlocks = [];
  }
  if (!Array.isArray(appState.studySessions)) {
    appState.studySessions = [];
  }
  if (!Array.isArray(appState.courses)) {
    appState.courses = JSON.parse(JSON.stringify(DEFAULT_COURSES));
  }
}

// ============================================================================
// 3. INITIALIZATION
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  loadStateFromStorage();
  renderCourseCardsDeck();
  updateGoalsSummaryMetrics();
  renderBusyBlocksList();
  hydrateStudyHabits();

  setupNavigationEvents();
  setupPage1Events();
  setupPage2Events();
  setupPage3Events();
  setupModalEvents();

  goToStep(appState.currentStep || 1);
});

// ============================================================================
// 4. WIZARD STEP NAVIGATION
// ============================================================================

function goToStep(stepNumber) {
  if (stepNumber < 1 || stepNumber > 3) return;

  appState.currentStep = stepNumber;
  saveStateToStorage();

  for (let i = 1; i <= 3; i++) {
    const stepBtn = document.getElementById(`step-nav-${i}`);
    const pageView = document.getElementById(`page-${i}`);

    if (stepBtn) {
      stepBtn.classList.toggle("active", i === stepNumber);
    }
    if (pageView) {
      pageView.classList.toggle("active", i === stepNumber);
    }
  }

  window.scrollTo({ top: 0, behavior: "smooth" });

  if (stepNumber === 3) {
    if (!appState.studySessions || appState.studySessions.length === 0) {
      generateMultiCourseSchedule();
    }
    renderStudySessions();
  }
}

function setupNavigationEvents() {
  document.getElementById("step-nav-1")?.addEventListener("click", () => goToStep(1));
  document.getElementById("step-nav-2")?.addEventListener("click", () => goToStep(2));
  document.getElementById("step-nav-3")?.addEventListener("click", () => goToStep(3));

  document.getElementById("btn-next-to-2")?.addEventListener("click", () => {
    saveHabitsFromForm();
    goToStep(2);
  });

  document.getElementById("btn-back-to-1")?.addEventListener("click", () => goToStep(1));

  document.getElementById("btn-next-to-3")?.addEventListener("click", () => {
    generateMultiCourseSchedule();
    goToStep(3);
  });

  document.getElementById("btn-back-to-2")?.addEventListener("click", () => goToStep(2));

  document.getElementById("btn-finish-done")?.addEventListener("click", () => {
    saveStateToStorage();
    showToast("HokieTutor schedule saved successfully!");
  });
}

// ============================================================================
// 5. PAGE 1: MULTI-COURSE GOALS DECK LOGIC
// ============================================================================

function renderCourseCardsDeck() {
  const container = document.getElementById("course-cards-deck");
  if (!container) return;

  container.innerHTML = "";

  if (appState.courses.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No active courses found. Click "+ Add Course" to add a class.</p>
      </div>
    `;
    return;
  }

  appState.courses.forEach(course => {
    const card = document.createElement("div");
    card.className = `course-card ${course.enabled ? "" : "disabled"}`;
    card.dataset.courseId = course.id;

    const topicsArr = course.focusTopics
      ? course.focusTopics.split(",").map(t => t.trim()).filter(Boolean)
      : [];
    const topicsPillsHtml = topicsArr
      .map(t => `<span class="topic-pill">${escapeHtml(t)}</span>`)
      .join("");

    const titleSuffix = course.name
      ? ` — ${escapeHtml(course.name)} (${escapeHtml(course.term || "Fall 2026")})`
      : ` (${escapeHtml(course.term || "Fall 2026")})`;

    const assignmentCount = course.assignments ? course.assignments.length : 0;
    let gradeBadgeHtml;
    if (course.currentGrade !== null && course.currentGrade !== undefined) {
      gradeBadgeHtml = `<span class="badge-current-grade">Current: ${course.currentGrade}% (${course.letterGrade || "B"})</span>`;
    } else if (assignmentCount > 0) {
      gradeBadgeHtml = `<span class="badge-current-grade">${assignmentCount} assignment${assignmentCount === 1 ? "" : "s"} synced</span>`;
    } else {
      gradeBadgeHtml = `<span class="badge-current-grade">No grade data yet</span>`;
    }

    card.innerHTML = `
      <div class="course-card-top">
        <div class="course-card-title-group">
          <input type="checkbox" class="course-enable-checkbox" title="Include in study schedule" ${course.enabled ? "checked" : ""} />
          <div>
            <span class="course-code-badge">${escapeHtml(course.code)}</span>
            <span class="course-title-text">${titleSuffix}</span>
          </div>
        </div>

        <div class="course-card-top-right">
          ${gradeBadgeHtml}
          <button type="button" class="btn-icon-subtle btn-delete-course" title="Remove course from active term">🗑️</button>
        </div>
      </div>

      <div class="course-settings-grid">
        <div class="form-group">
          <label class="form-label">Target Grade:</label>
          <select class="form-control form-control-sm select-goal-grade">
            <option value="A" ${course.goalGrade === "A" ? "selected" : ""}>A (93 - 100%)</option>
            <option value="A-" ${course.goalGrade === "A-" ? "selected" : ""}>A- (90 - 92%)</option>
            <option value="B+" ${course.goalGrade === "B+" ? "selected" : ""}>B+ (87 - 89%)</option>
            <option value="B" ${course.goalGrade === "B" ? "selected" : ""}>B (83 - 86%)</option>
            <option value="Pass" ${course.goalGrade === "Pass" ? "selected" : ""}>Pass Only</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Subject Confidence:</label>
          <select class="form-control form-control-sm select-confidence">
            <option value="low" ${course.confidence === "low" ? "selected" : ""}>Low (Needs tutoring)</option>
            <option value="medium" ${course.confidence === "medium" ? "selected" : ""}>Medium (Needs practice)</option>
            <option value="high" ${course.confidence === "high" ? "selected" : ""}>High (Exam refinement)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Weekly Hours Target:</label>
          <input type="number" class="form-control form-control-sm input-weekly-hours" min="1" max="15" value="${course.weeklyHours || 3}" />
        </div>

        <div class="form-group">
          <label class="form-label">Focus Topics:</label>
          <div class="topic-pills-container">
            ${topicsPillsHtml || '<span class="text-muted">General Review</span>'}
          </div>
        </div>
      </div>
    `;

    card.querySelector(".course-enable-checkbox")?.addEventListener("change", (e) => {
      course.enabled = e.target.checked;
      card.classList.toggle("disabled", !course.enabled);
      updateGoalsSummaryMetrics();
      saveStateToStorage();
    });

    card.querySelector(".select-goal-grade")?.addEventListener("change", (e) => {
      course.goalGrade = e.target.value;
      saveStateToStorage();
    });

    card.querySelector(".select-confidence")?.addEventListener("change", (e) => {
      course.confidence = e.target.value;
      saveStateToStorage();
    });

    card.querySelector(".input-weekly-hours")?.addEventListener("change", (e) => {
      course.weeklyHours = Math.max(1, parseInt(e.target.value, 10) || 1);
      updateGoalsSummaryMetrics();
      saveStateToStorage();
    });

    card.querySelector(".btn-delete-course")?.addEventListener("click", () => {
      deleteCourse(course.id);
    });

    container.appendChild(card);
  });
}

function updateGoalsSummaryMetrics() {
  const activeCourses = appState.courses.filter(c => c.enabled);
  const totalHours = activeCourses.reduce((sum, c) => sum + (c.weeklyHours || 0), 0);

  const countEl = document.getElementById("metric-active-courses");
  const hoursEl = document.getElementById("metric-total-hours");
  if (countEl) countEl.textContent = activeCourses.length;
  if (hoursEl) hoursEl.textContent = `${totalHours} hrs`;

  const syncBannerDetails = document.getElementById("sync-banner-details");
  if (syncBannerDetails) {
    syncBannerDetails.textContent = `${activeCourses.length} Active Courses included in study plan for ${appState.activeTerm}.`;
  }
}

function deleteCourse(courseId) {
  appState.courses = appState.courses.filter(c => c.id !== courseId);
  renderCourseCardsDeck();
  updateGoalsSummaryMetrics();
  saveStateToStorage();
  showToast("Course removed from active term.");
}

function hydrateStudyHabits() {
  const habits = appState.studyHabits;
  const speedRadio = document.querySelector(`input[name="study_speed"][value="${habits.studySpeed}"]`);
  if (speedRadio) speedRadio.checked = true;

  const sessionLenEl = document.getElementById("global-session-length");
  if (sessionLenEl) sessionLenEl.value = habits.sessionLength || 45;

  const tutoringStyleEl = document.getElementById("global-tutoring-style");
  if (tutoringStyleEl) tutoringStyleEl.value = habits.tutoringStyle || "practice";
}

function saveHabitsFromForm() {
  const selectedSpeed = document.querySelector('input[name="study_speed"]:checked');
  if (selectedSpeed) {
    appState.studyHabits.studySpeed = selectedSpeed.value;
  }

  const sessionLenEl = document.getElementById("global-session-length");
  const tutoringStyleEl = document.getElementById("global-tutoring-style");
  if (sessionLenEl) {
    appState.studyHabits.sessionLength = parseInt(sessionLenEl.value, 10) || 45;
  }
  if (tutoringStyleEl) {
    appState.studyHabits.tutoringStyle = tutoringStyleEl.value;
  }

  saveStateToStorage();
}

function setupPage1Events() {
  document.getElementById("btn-save-draft-1")?.addEventListener("click", () => {
    saveHabitsFromForm();
    showToast("Course goals saved!");
  });

  document.getElementById("btn-open-add-course-modal")?.addEventListener("click", () => {
    document.getElementById("course-modal")?.classList.remove("hidden");
  });

  document.getElementById("btn-sync-extension")?.addEventListener("click", () => {
    simulateLiveSyncFromExtension();
  });

  document.getElementById("btn-import-canvas-json")?.addEventListener("click", () => {
    const emailInput = document.getElementById("json-vt-email");
    if (emailInput) emailInput.value = appState.vtEmail || "";
    document.getElementById("import-json-modal")?.classList.remove("hidden");
  });
}

// ============================================================================
// 6. PAGE 2: 24-HOUR DIRECT BUSY BLOCKS (NO UPLOAD / NO DRAG GRID)
// ============================================================================

function parseTimeToMinutes(hhmm) {
  if (!hhmm) return null;
  const trimmed = hhmm.trim();
  if (trimmed === "24:00") return 1440;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatMinutesTo24h(mins) {
  if (mins === 1440) return "24:00";
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${h}:${mm}`;
}

function normalizeDayToShort(day) {
  if (SHORT_TO_LONG_DAY[day]) return day;
  if (LONG_TO_SHORT_DAY[day]) return LONG_TO_SHORT_DAY[day];
  return null;
}

function mergeIntervals(intervals) {
  const sorted = intervals
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s)
    .sort((a, b) => a[0] - b[0]);

  const merged = [];
  for (const [s, e] of sorted) {
    if (!merged.length || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    }
  }
  return merged;
}

function getMergedBusyIntervalsByDay() {
  const result = {};

  DAYS_OF_WEEK.forEach(longDay => {
    const shortDay = LONG_TO_SHORT_DAY[longDay];
    const intervals = [];

    (appState.busyBlocks || []).forEach(block => {
      const bShort = normalizeDayToShort(block.day);
      if (bShort !== shortDay) return;

      const s = parseTimeToMinutes(block.start);
      const eBase = parseTimeToMinutes(block.end);
      if (s === null || eBase === null || eBase <= s) return;

      const buffer = Math.max(0, Math.min(60, Number(block.bufferMin) || 0));
      const e = Math.min(1440, eBase + buffer);
      intervals.push([s, e]);
    });

    // Backward compatibility with legacy busySlots ("Monday-9": true)
    TIME_SLOTS.forEach(slot => {
      if (appState.busySlots && appState.busySlots[`${longDay}-${slot.hour}`]) {
        intervals.push([slot.hour * 60, (slot.hour + 1) * 60]);
      }
    });

    result[longDay] = mergeIntervals(intervals);
  });

  return result;
}

function updateAvailableHoursCount() {
  const mergedByDay = getMergedBusyIntervalsByDay();
  let totalBusyMinutes = 0;

  DAYS_OF_WEEK.forEach(day => {
    const intervals = mergedByDay[day] || [];
    totalBusyMinutes += intervals.reduce((sum, [s, e]) => sum + (e - s), 0);
  });

  const totalWeekMinutes = DAYS_OF_WEEK.length * 1440;
  const freeHours = Math.max(0, (totalWeekMinutes - totalBusyMinutes) / 60);

  const label = document.getElementById("total-free-hours-label");
  if (label) {
    label.textContent = `${freeHours.toFixed(1)} hrs/week`;
  }
}

function renderBusyBlocksList() {
  const container = document.getElementById("busy-blocks-list");
  if (!container) return;

  const filterDay = document.getElementById("busy-filter-day")?.value || "ALL";
  const blocks = (appState.busyBlocks || [])
    .filter(b => {
      const shortDay = normalizeDayToShort(b.day);
      return filterDay === "ALL" || shortDay === filterDay;
    })
    .sort((a, b) => {
      const da = BUSY_DAYS_SHORT.indexOf(normalizeDayToShort(a.day));
      const db = BUSY_DAYS_SHORT.indexOf(normalizeDayToShort(b.day));
      return da - db || String(a.start).localeCompare(String(b.start));
    });

  if (blocks.length === 0) {
    container.innerHTML = `<p class="text-muted">No busy blocks added yet. All 24h slots are free.</p>`;
    updateAvailableHoursCount();
    return;
  }

  container.innerHTML = blocks
    .map(b => {
      const shortDay = normalizeDayToShort(b.day) || b.day;
      const buf = b.bufferMin ? ` (+${Number(b.bufferMin)}m buffer)` : "";
      return `
        <div class="busy-block-item" data-id="${escapeHtml(b.id)}">
          <div>
            <strong>${escapeHtml(shortDay)}</strong> ${escapeHtml(b.start)}–${escapeHtml(b.end)}${escapeHtml(buf)}
            <span class="badge-current-grade">${escapeHtml(b.category || "Busy")}</span>
            <div class="session-meta-note">${escapeHtml(b.reason || "")}</div>
          </div>
          <button type="button" class="btn btn-xs btn-secondary" data-remove-block-id="${escapeHtml(b.id)}">Delete</button>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll("[data-remove-block-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-remove-block-id");
      appState.busyBlocks = (appState.busyBlocks || []).filter(b => b.id !== id);
      saveStateToStorage();
      renderBusyBlocksList();
    });
  });

  updateAvailableHoursCount();
}

function setupPage2Events() {
  const form = document.getElementById("busy-block-form");
  const errEl = document.getElementById("busy-form-error");

  form?.addEventListener("submit", e => {
    e.preventDefault();
    if (errEl) errEl.textContent = "";

    const days = Array.from(
      document.querySelectorAll("#busy-days-group input:checked")
    )
      .map(el => normalizeDayToShort(el.value))
      .filter(Boolean);

    const startRaw = document.getElementById("busy-start-time")?.value;
    const endRaw = document.getElementById("busy-end-time")?.value;
    const category = document.getElementById("busy-category")?.value || "Class";
    const bufferMin = Math.max(
      0,
      Math.min(60, parseInt(document.getElementById("busy-buffer-min")?.value, 10) || 0)
    );
    const reason = (document.getElementById("busy-reason")?.value || "").trim();

    const startMin = parseTimeToMinutes(startRaw);
    const endMin = parseTimeToMinutes(endRaw);

    if (days.length === 0) {
      if (errEl) errEl.textContent = "Select at least one day.";
      return;
    }
    if (startMin === null || endMin === null || endMin <= startMin) {
      if (errEl) errEl.textContent = "End time must be later than start time (00:00–24:00).";
      return;
    }
    if (!reason) {
      if (errEl) errEl.textContent = "Enter a reason for this block.";
      return;
    }

    const startStr = formatMinutesTo24h(startMin);
    const endStr = formatMinutesTo24h(endMin);

    days.forEach(day => {
      appState.busyBlocks.push({
        id: `blk_${day}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        day,
        start: startStr,
        end: endStr,
        category,
        bufferMin,
        reason
      });
    });

    saveStateToStorage();
    renderBusyBlocksList();

    const reasonInput = document.getElementById("busy-reason");
    if (reasonInput) reasonInput.value = "";
    showToast("Busy block added.");
  });

  document.getElementById("busy-filter-day")?.addEventListener("change", renderBusyBlocksList);

  document.getElementById("btn-preset-weekday-busy")?.addEventListener("click", () => {
    ["Mon", "Tue", "Wed", "Thu", "Fri"].forEach(day => {
      appState.busyBlocks.push({
        id: `preset_95_${day}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        day,
        start: "09:00",
        end: "17:00",
        category: "Work",
        bufferMin: 0,
        reason: "Preset: Weekdays 9-5 Busy"
      });
    });
    saveStateToStorage();
    renderBusyBlocksList();
    showToast("Marked Weekdays 9-5 as Busy!");
  });

  document.getElementById("btn-preset-evenings-free")?.addEventListener("click", () => {
    appState.busyBlocks = (appState.busyBlocks || []).filter(b => {
      const s = parseTimeToMinutes(b.start);
      return s === null || s < 1020; // Keep blocks starting before 17:00
    });
    saveStateToStorage();
    renderBusyBlocksList();
    showToast("Marked Evenings as Free for studying!");
  });

  document.getElementById("btn-preset-clear")?.addEventListener("click", () => {
    appState.busyBlocks = [];
    appState.busySlots = {};
    saveStateToStorage();
    renderBusyBlocksList();
    showToast("Cleared all busy blocks!");
  });
}

// ============================================================================
// 7. PAGE 3: MULTI-COURSE STUDY SCHEDULE GENERATOR & CRUD
// ============================================================================

function buildFreeMinutesSlots(sessionDuration) {
  const mergedByDay = getMergedBusyIntervalsByDay();
  const slots = [];

  const searchStartMin = 8 * 60;  // 08:00
  const searchEndMin = 23 * 60;   // 23:00

  DAYS_OF_WEEK.forEach(day => {
    const busy = mergedByDay[day] || [];
    let cursor = searchStartMin;

    for (const [bStart, bEnd] of busy) {
      const windowEnd = Math.min(bStart, searchEndMin);
      while (cursor + sessionDuration <= windowEnd) {
        slots.push({ day, startMin: cursor });
        cursor += sessionDuration;
      }
      cursor = Math.max(cursor, bEnd);
    }

    while (cursor + sessionDuration <= searchEndMin) {
      slots.push({ day, startMin: cursor });
      cursor += sessionDuration;
    }
  });

  return slots;
}

function generateMultiCourseSchedule() {
  const activeCourses = appState.courses.filter(c => c.enabled);
  if (activeCourses.length === 0) {
    appState.studySessions = [];
    saveStateToStorage();
    return;
  }

  const sessionDuration = appState.studyHabits.sessionLength || 45;
  const sessions = [];

  let freeSlots = buildFreeMinutesSlots(sessionDuration);

  if (freeSlots.length === 0) {
    DAYS_OF_WEEK.forEach(day => {
      [17 * 60, 18 * 60, 19 * 60].forEach(startMin => {
        freeSlots.push({ day, startMin });
      });
    });
  }

  const courseDemands = [];
  activeCourses.forEach(course => {
    const weeklyMinutes = (course.weeklyHours || 3) * 60;
    const sessionCount = Math.max(1, Math.round(weeklyMinutes / sessionDuration));

    const topicsArr = course.focusTopics
      ? course.focusTopics.split(",").map(t => t.trim()).filter(Boolean)
      : ["Core Concept Review", "Practice Problem Set"];

    for (let i = 0; i < sessionCount; i++) {
      courseDemands.push({
        courseCode: course.code,
        courseName: course.name,
        color: course.color,
        topic: topicsArr[i % topicsArr.length] || "Exam Review",
        confidence: course.confidence,
        duration: sessionDuration
      });
    }
  });

  courseDemands.sort(() => Math.random() - 0.5);

  const totalSlots = freeSlots.length;
  const step = Math.max(1, Math.floor(totalSlots / courseDemands.length));

  courseDemands.forEach((demand, index) => {
    const slotIndex = (index * step) % totalSlots;
    const slot = freeSlots[slotIndex];

    const startTime = formatMinutesTo24h(slot.startMin);
    const endTimeObj = calculateEndTime(startTime, demand.duration);

    sessions.push({
      id: `session_${Date.now()}_${index}`,
      course: demand.courseCode,
      topic: demand.topic,
      day: slot.day,
      startTime,
      endTime: endTimeObj.timeString,
      displayTime: `${formatTimeAmPm(startTime)} - ${endTimeObj.displayString}`,
      durationMinutes: demand.duration,
      studyFormat: appState.studyHabits.tutoringStyle === "practice" ? "Practice Problems" : "Syllabus Review",
      completed: false
    });
  });

  appState.studySessions = sessions;
  saveStateToStorage();
}

function calculateEndTime(startTime, durationMinutes) {
  const parts = String(startTime).split(":");
  const hours = parseInt(parts[0], 10) || 0;
  const mins = parseInt(parts[1], 10) || 0;

  const totalMins = hours * 60 + mins + durationMinutes;
  const endHour = Math.floor(totalMins / 60) % 24;
  const endMinute = totalMins % 60;

  const timeString = `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`;

  const period = endHour >= 12 ? "PM" : "AM";
  const displayHour = endHour % 12 === 0 ? 12 : endHour % 12;
  const displayString = `${displayHour}:${String(endMinute).padStart(2, "0")} ${period}`;

  return { timeString, displayString };
}

function renderStudySessions() {
  const container = document.getElementById("sessions-container");
  const filterSelect = document.getElementById("filter-course-select");
  if (!container || !filterSelect) return;

  updateCourseFilterDropdown();
  const selectedFilter = filterSelect.value;

  container.innerHTML = "";

  const filtered = appState.studySessions.filter(s => {
    return selectedFilter === "ALL" || s.course === selectedFilter;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No study sessions found for the current filter.</p>
        <button type="button" class="btn btn-outline btn-sm" id="btn-add-first-session">+ Add First Session</button>
      </div>
    `;
    document.getElementById("btn-add-first-session")?.addEventListener("click", openAddSessionModal);
    updatePage3Stats(0, 0);
    return;
  }

  const groupedByDay = {};
  DAYS_OF_WEEK.forEach(d => { groupedByDay[d] = []; });
  filtered.forEach(s => {
    if (!groupedByDay[s.day]) groupedByDay[s.day] = [];
    groupedByDay[s.day].push(s);
  });

  let totalMinutes = 0;

  DAYS_OF_WEEK.forEach(day => {
    const daySessions = groupedByDay[day];
    if (daySessions.length === 0) return;

    const dayGroup = document.createElement("div");
    dayGroup.className = "day-group";

    const dayHeader = document.createElement("h3");
    dayHeader.className = "day-heading";
    dayHeader.innerHTML = `${day} <span class="day-pill-count">${daySessions.length} sessions</span>`;
    dayGroup.appendChild(dayHeader);

    daySessions.forEach(session => {
      totalMinutes += session.durationMinutes;

      const card = document.createElement("div");
      card.className = `session-card ${session.completed ? "completed" : ""}`;
      card.dataset.id = session.id;
      card.dataset.course = session.course;

      card.innerHTML = `
        <input type="checkbox" class="session-checkbox" title="Mark as completed" ${session.completed ? "checked" : ""} />

        <div class="session-time-col">
          <span class="session-time-str">${escapeHtml(session.displayTime || session.startTime)}</span>
          <span class="session-duration">${session.durationMinutes} min block</span>
        </div>

        <div class="session-details">
          <span class="session-course-tag">${escapeHtml(session.course)}</span>
          <div class="session-topic-title">${escapeHtml(session.topic)}</div>
          <div class="session-meta-note">Method: ${escapeHtml(session.studyFormat)}</div>
        </div>

        <div class="session-actions">
          <button type="button" class="btn-icon-subtle btn-reschedule" title="Move / Reschedule Session">🕒</button>
          <button type="button" class="btn-icon-subtle btn-delete" title="Delete Session">🗑️</button>
        </div>
      `;

      card.querySelector(".session-checkbox")?.addEventListener("change", e => {
        session.completed = e.target.checked;
        card.classList.toggle("completed", session.completed);
        saveStateToStorage();
      });

      card.querySelector(".btn-reschedule")?.addEventListener("click", () => {
        openEditSessionModal(session);
      });

      card.querySelector(".btn-delete")?.addEventListener("click", () => {
        deleteSession(session.id);
      });

      dayGroup.appendChild(card);
    });

    container.appendChild(dayGroup);
  });

  updatePage3Stats(filtered.length, totalMinutes);
}

function updateCourseFilterDropdown() {
  const select = document.getElementById("filter-course-select");
  if (!select) return;

  const currentVal = select.value;
  const coursesSet = new Set(appState.studySessions.map(s => s.course));
  select.innerHTML = `<option value="ALL">Show All Courses</option>`;

  coursesSet.forEach(courseCode => {
    const opt = document.createElement("option");
    opt.value = courseCode;
    opt.textContent = courseCode;
    if (courseCode === currentVal) opt.selected = true;
    select.appendChild(opt);
  });
}

function updatePage3Stats(count, minutes) {
  const hours = (minutes / 60).toFixed(1);
  const totalSessionsEl = document.getElementById("stat-total-sessions");
  const totalHoursEl = document.getElementById("stat-total-hours");
  const coursesSchedEl = document.getElementById("stat-courses-scheduled");

  if (totalSessionsEl) totalSessionsEl.textContent = count;
  if (totalHoursEl) totalHoursEl.textContent = `${hours} hrs`;

  const distinctCourses = new Set(appState.studySessions.map(s => s.course)).size;
  if (coursesSchedEl) coursesSchedEl.textContent = `${distinctCourses} Classes`;
}

function deleteSession(sessionId) {
  appState.studySessions = appState.studySessions.filter(s => s.id !== sessionId);
  saveStateToStorage();
  renderStudySessions();
  showToast("Session deleted.");
}

function setupPage3Events() {
  document.getElementById("filter-course-select")?.addEventListener("change", () => {
    renderStudySessions();
  });

  document.getElementById("btn-open-add-session-modal")?.addEventListener("click", openAddSessionModal);

  document.getElementById("btn-regenerate-schedule")?.addEventListener("click", () => {
    generateMultiCourseSchedule();
    renderStudySessions();
    showToast("Multi-course schedule regenerated!");
  });

  document.getElementById("btn-export-ics")?.addEventListener("click", exportScheduleToIcs);

  document.getElementById("btn-print-schedule")?.addEventListener("click", () => {
    window.print();
  });
}

// ============================================================================
// 8. MODAL DIALOGS: ADD COURSE & ADD/EDIT SESSION
// ============================================================================

function openAddSessionModal() {
  document.getElementById("modal-session-title").textContent = "Add Study Session";
  document.getElementById("modal-session-id").value = "";
  document.getElementById("modal-session-topic").value = "";
  document.getElementById("modal-session-day").value = "Monday";
  document.getElementById("modal-session-start-time").value = "17:00";
  document.getElementById("modal-session-duration").value = "60";

  const courseSelect = document.getElementById("modal-session-course");
  courseSelect.innerHTML = "";
  appState.courses.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.code;
    opt.textContent = `${c.code} - ${c.name}`;
    courseSelect.appendChild(opt);
  });

  document.getElementById("session-modal")?.classList.remove("hidden");
}

function openEditSessionModal(session) {
  document.getElementById("modal-session-title").textContent = "Move / Edit Study Session";
  document.getElementById("modal-session-id").value = session.id;
  document.getElementById("modal-session-topic").value = session.topic;
  document.getElementById("modal-session-day").value = session.day;
  document.getElementById("modal-session-start-time").value = session.startTime || "17:00";
  document.getElementById("modal-session-duration").value = session.durationMinutes;
  document.getElementById("modal-session-format").value = session.studyFormat || "Practice Problems";

  const courseSelect = document.getElementById("modal-session-course");
  courseSelect.innerHTML = "";
  appState.courses.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.code;
    opt.textContent = `${c.code} - ${c.name}`;
    if (c.code === session.course) opt.selected = true;
    courseSelect.appendChild(opt);
  });

  document.getElementById("session-modal")?.classList.remove("hidden");
}

function setupModalEvents() {
  const courseModal = document.getElementById("course-modal");
  const closeCourseModal = () => courseModal?.classList.add("hidden");
  document.getElementById("btn-close-course-modal")?.addEventListener("click", closeCourseModal);
  document.getElementById("btn-cancel-course-modal")?.addEventListener("click", closeCourseModal);

  document.getElementById("form-course-editor")?.addEventListener("submit", e => {
    e.preventDefault();
    const code = document.getElementById("modal-course-code").value.trim();
    const term = document.getElementById("modal-course-term").value.trim();
    const name = document.getElementById("modal-course-name").value.trim();
    const currentGrade = parseFloat(document.getElementById("modal-course-current-grade").value) || 85.0;
    const goalGrade = document.getElementById("modal-course-goal-grade").value;
    const confidence = document.getElementById("modal-course-confidence").value;
    const weeklyHours = parseInt(document.getElementById("modal-course-hours").value, 10) || 3;
    const topics = document.getElementById("modal-course-topics").value.trim();

    const newCourse = {
      id: `course_${Date.now()}`,
      code,
      name,
      term,
      currentGrade,
      letterGrade: currentGrade >= 90 ? "A" : currentGrade >= 80 ? "B" : "C",
      goalGrade,
      confidence,
      weeklyHours,
      enabled: true,
      color: "#2563eb",
      focusTopics: topics || "General Topic Review"
    };

    appState.courses.push(newCourse);
    renderCourseCardsDeck();
    updateGoalsSummaryMetrics();
    saveStateToStorage();
    closeCourseModal();
    showToast(`Added ${code} to Fall 2026!`);
  });

  const sessionModal = document.getElementById("session-modal");
  const closeSessionModal = () => sessionModal?.classList.add("hidden");
  document.getElementById("btn-close-session-modal")?.addEventListener("click", closeSessionModal);
  document.getElementById("btn-cancel-session-modal")?.addEventListener("click", closeSessionModal);

  document.getElementById("form-session-editor")?.addEventListener("submit", e => {
    e.preventDefault();
    const sessionId = document.getElementById("modal-session-id").value;
    const course = document.getElementById("modal-session-course").value;
    const topic = document.getElementById("modal-session-topic").value;
    const day = document.getElementById("modal-session-day").value;
    const startTime = document.getElementById("modal-session-start-time").value;
    const durationMinutes = parseInt(document.getElementById("modal-session-duration").value, 10);
    const studyFormat = document.getElementById("modal-session-format").value;

    const endTimeObj = calculateEndTime(startTime, durationMinutes);

    if (sessionId) {
      const existing = appState.studySessions.find(s => s.id === sessionId);
      if (existing) {
        existing.course = course;
        existing.topic = topic;
        existing.day = day;
        existing.startTime = startTime;
        existing.endTime = endTimeObj.timeString;
        existing.displayTime = `${formatTimeAmPm(startTime)} - ${endTimeObj.displayString}`;
        existing.durationMinutes = durationMinutes;
        existing.studyFormat = studyFormat;
      }
      showToast("Session updated!");
    } else {
      appState.studySessions.push({
        id: `session_${Date.now()}`,
        course,
        topic,
        day,
        startTime,
        endTime: endTimeObj.timeString,
        displayTime: `${formatTimeAmPm(startTime)} - ${endTimeObj.displayString}`,
        durationMinutes,
        studyFormat,
        completed: false
      });
      showToast("New study session added!");
    }

    saveStateToStorage();
    renderStudySessions();
    closeSessionModal();
  });

  const jsonModal = document.getElementById("import-json-modal");
  const closeJsonModal = () => jsonModal?.classList.add("hidden");
  document.getElementById("btn-close-json-modal")?.addEventListener("click", closeJsonModal);
  document.getElementById("btn-cancel-json-modal")?.addEventListener("click", closeJsonModal);

  document.getElementById("btn-confirm-import-json")?.addEventListener("click", () => {
    const vtEmail = document.getElementById("json-vt-email").value.trim();
    const rawJson = document.getElementById("json-paste-area").value;

    if (!vtEmail) {
      alert("Enter your VT email so the backend knows whose assignments these are.");
      return;
    }

    try {
      const data = JSON.parse(rawJson);
      const assignments = Array.isArray(data)
        ? data
        : Array.isArray(data.assignments) ? data.assignments : null;

      if (!assignments) {
        alert("Couldn't find an assignment list in that JSON. Paste the array the extension gives you.");
        return;
      }

      appState.vtEmail = vtEmail;
      importAssignmentsFromExtension(vtEmail, assignments);
      closeJsonModal();
    } catch (err) {
      alert("Error parsing JSON: " + err.message);
    }
  });
}

// ============================================================================
// 8b. CANVAS CONNECTION: IMPORT REAL ASSIGNMENTS FROM THE EXTENSION
// ============================================================================

const COURSE_COLOR_PALETTE = [
  "#861F41",
  "#E87722",
  "#059669",
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#b45309"
];

function decodeHtmlEntities(html) {
  const el = document.createElement("textarea");
  el.innerHTML = html;
  return el.value;
}

function extractCourseLabelFromDescription(descriptionHtml) {
  if (!descriptionHtml) return null;

  const match = descriptionHtml.match(
    />\s*([A-Z]{2,5}\s?\d{3,4}[A-Za-z0-9-]*)\s*·\s*([^·<]+?)\s*·\s*([^<]+?)\s*<\/div>/
  );
  if (!match) return null;

  return {
    code: decodeHtmlEntities(match[1]).trim(),
    name: decodeHtmlEntities(match[2]).trim(),
    term: decodeHtmlEntities(match[3]).trim()
  };
}

function importAssignmentsFromExtension(vtEmail, assignments) {
  assignments.forEach(assignment => {
    const courseId = assignment.course_id;
    let course = appState.courses.find(c => c.canvasCourseId === courseId);

    if (!course) {
      const guess = extractCourseLabelFromDescription(assignment.description_raw);
      course = {
        id: `course_canvas_${courseId}`,
        canvasCourseId: courseId,
        code: guess ? guess.code : `Course ${courseId}`,
        name: guess ? guess.name : "",
        term: guess ? guess.term : appState.activeTerm,
        currentGrade: null,
        letterGrade: "",
        goalGrade: "A-",
        confidence: "medium",
        weeklyHours: 3,
        enabled: true,
        color: COURSE_COLOR_PALETTE[appState.courses.length % COURSE_COLOR_PALETTE.length],
        focusTopics: "",
        assignments: []
      };
      appState.courses.push(course);
    }

    if (!course.assignments) {
      course.assignments = [];
    }

    const existingIndex = course.assignments.findIndex(a => a.id === assignment.id);
    if (existingIndex === -1) {
      course.assignments.push(assignment);
    } else {
      course.assignments[existingIndex] = assignment;
    }
  });

  const syncedCourseCount = new Set(assignments.map(a => a.course_id)).size;

  renderCourseCardsDeck();
  updateGoalsSummaryMetrics();
  saveStateToStorage();
  showToast(`Loaded ${assignments.length} assignment(s) across ${syncedCourseCount} course(s). Saving to backend...`);

  pushAssignmentsToBackend(vtEmail, assignments);
}

async function pushAssignmentsToBackend(vtEmail, assignments) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/assignments/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vtEmail, assignments })
    });

    const body = await res.json();

    if (!res.ok) {
      showToast(`Saved locally, but backend rejected the sync: ${body.message || res.status}`);
      return;
    }

    showToast(`Backend saved ${body.importedCount} assignment(s) across ${body.courseCount} course(s) for ${vtEmail}.`);
  } catch (err) {
    showToast(`Saved locally, but couldn't reach the backend at ${API_BASE_URL}. Is it running?`);
  }
}

// ============================================================================
// 9. EXTENSION SYNC SIMULATION & EXPORT
// ============================================================================

function simulateLiveSyncFromExtension() {
  appState.courses = JSON.parse(JSON.stringify(DEFAULT_COURSES));
  renderCourseCardsDeck();
  updateGoalsSummaryMetrics();
  saveStateToStorage();
  showToast("Synced with VT Canvas! Loaded 4 Fall 2026 courses.");
}

function exportScheduleToIcs() {
  if (!appState.studySessions || appState.studySessions.length === 0) {
    showToast("No study sessions to export!");
    return;
  }

  const icsLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HokieTutor Web App//VT Hacks//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH"
  ];

  const now = new Date();
  const dateStamp = `${now.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;

  appState.studySessions.forEach((session, index) => {
    icsLines.push("BEGIN:VEVENT");
    icsLines.push(`UID:hokietutor-${session.id || index}@vt.edu`);
    icsLines.push(`DTSTAMP:${dateStamp}`);
    icsLines.push(`SUMMARY:[HokieTutor] ${session.course} - ${session.topic}`);
    icsLines.push(
      `DESCRIPTION:Study Session\\nCourse: ${session.course}\\nFormat: ${session.studyFormat}\\nDuration: ${session.durationMinutes} mins`
    );
    icsLines.push("STATUS:CONFIRMED");
    icsLines.push("END:VEVENT");
  });

  icsLines.push("END:VCALENDAR");

  const blob = new Blob([icsLines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "HokieTutor_Fall2026_Schedule.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast("Exported HokieTutor_Fall2026_Schedule.ics!");
}

// ============================================================================
// 10. UTILITIES
// ============================================================================

function formatTimeAmPm(time24) {
  if (!time24) return "";
  const parts = String(time24).split(":");
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1] || "00";
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes} ${ampm}`;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  const div = document.createElement("div");
  div.textContent = String(str);
  return div.innerHTML;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.remove("hidden");

  setTimeout(() => {
    toast.classList.add("hidden");
  }, 2800);
}