import { useState, useEffect, useRef } from "react";
import Header from "./components/Header";
import CourseGoalsPage from "./components/CourseGoalsPage";
import {
  DEFAULT_COURSES,
  DAYS_OF_WEEK,
  BUSY_DAYS_SHORT,
} from "./data/defaultCourses";
import {
  API_BASE_URL,
  COURSE_COLOR_PALETTE,
  CALENDAR_HOUR_PX,
  parseTimeToMinutes,
  formatMinutesTo24h,
  formatTimeAmPm,
  normalizeDayToShort,
  calculateFreeHours,
  calculateEndTime,
  generateStudySessions,
  extractCourseLabelFromDescription,
  exportScheduleToIcs,
} from "./utils/scheduleUtils";
import "./styles.css";

const INITIAL_HABITS = {
  studySpeed: "balanced",
  sessionLength: 45,
  tutoringStyle: "practice",
};

function loadInitialState() {
  try {
    const raw = localStorage.getItem("hokieTutorAppState");
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        currentStep: parsed.currentStep || 1,
        activeTerm: parsed.activeTerm || "2026 Fall",
        vtEmail: parsed.vtEmail || "",
        courses: Array.isArray(parsed.courses)
          ? parsed.courses
          : DEFAULT_COURSES,
        studyHabits: parsed.studyHabits || INITIAL_HABITS,
        busySlots:
          parsed.busySlots && typeof parsed.busySlots === "object"
            ? parsed.busySlots
            : {},
        busyBlocks: Array.isArray(parsed.busyBlocks) ? parsed.busyBlocks : [],
        studySessions: Array.isArray(parsed.studySessions)
          ? parsed.studySessions
          : [],
      };
    }
  } catch (err) {
    console.warn("Could not load from localStorage:", err);
  }
  return {
    currentStep: 1,
    activeTerm: "2026 Fall",
    vtEmail: "",
    courses: DEFAULT_COURSES,
    studyHabits: INITIAL_HABITS,
    busySlots: {},
    busyBlocks: [],
    studySessions: [],
  };
}

export default function App() {
  const [state, setState] = useState(loadInitialState);
  const [filterCourse, setFilterCourse] = useState("ALL");
  const [busyFilterDay, setBusyFilterDay] = useState("ALL");

  // Busy block form state
  const [selectedDays, setSelectedDays] = useState(["Mon", "Wed", "Fri"]);
  const [busyStart, setBusyStart] = useState("09:05");
  const [busyEnd, setBusyEnd] = useState("10:20");
  const [busyCategory, setBusyCategory] = useState("Class");
  const [busyBuffer, setBusyBuffer] = useState(10);
  const [busyReason, setBusyReason] = useState("");
  const [busyError, setBusyError] = useState("");

  // Modals
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const [newCourse, setNewCourse] = useState({
    code: "",
    term: "2026 Fall",
    name: "",
    currentGrade: 85.0,
    goalGrade: "A-",
    confidence: "medium",
    weeklyHours: 3,
    focusTopics: "",
  });

  const [editingSession, setEditingSession] = useState(null);
  const [sessionForm, setSessionForm] = useState({
    course: "",
    topic: "",
    day: "Monday",
    startTime: "16:00",
    durationMinutes: 60,
    studyFormat: "Practice Problems",
  });

  const [jsonText, setJsonText] = useState("");
  const [toast, setToast] = useState("");
  const scrollerRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem("hokieTutorAppState", JSON.stringify(state));
    } catch (err) {
      console.warn("Could not save to localStorage:", err);
    }
  }, [state]);

  useEffect(() => {
    if (state.currentStep === 2 && scrollerRef.current) {
      if (scrollerRef.current.scrollTop === 0) {
        scrollerRef.current.scrollTop = 7 * CALENDAR_HOUR_PX;
      }
    }
  }, [state.currentStep]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  const goToStep = (stepNumber) => {
    if (stepNumber < 1 || stepNumber > 3) return;
    setState((prev) => {
      let nextSessions = prev.studySessions;
      if (stepNumber === 3 && (!nextSessions || nextSessions.length === 0)) {
        nextSessions = generateStudySessions(
          prev.courses,
          prev.busyBlocks,
          prev.busySlots,
          prev.studyHabits
        );
      }
      return { ...prev, currentStep: stepNumber, studySessions: nextSessions };
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleCourse = (courseId) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === courseId ? { ...c, enabled: !c.enabled } : c
      ),
    }));
  };

  const handleDeleteCourse = (courseId) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== courseId),
    }));
    showToast("Course removed from active term.");
  };

  const handleAddCourseSubmit = (e) => {
    e.preventDefault();
    const added = {
      id: `course_${Date.now()}`,
      code: newCourse.code,
      term: newCourse.term,
      name: newCourse.name,
      currentGrade: Number(newCourse.currentGrade),
      letterGrade: "B",
      goalGrade: newCourse.goalGrade,
      confidence: newCourse.confidence,
      weeklyHours: Number(newCourse.weeklyHours),
      focusTopics: newCourse.focusTopics,
      enabled: true,
      color: "#861F41",
    };
    setState((prev) => ({ ...prev, courses: [...prev.courses, added] }));
    setShowCourseModal(false);
    setNewCourse({
      code: "",
      term: "2026 Fall",
      name: "",
      currentGrade: 85.0,
      goalGrade: "A-",
      confidence: "medium",
      weeklyHours: 3,
      focusTopics: "",
    });
    showToast(`Added ${added.code} to Fall 2026!`);
  };

  const pushAssignmentsToBackend = async (vtEmail, assignments) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/assignments/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vtEmail, assignments }),
      });
      const body = await res.json();
      if (!res.ok) {
        showToast(
          `Saved locally, but backend rejected the sync: ${body.message || res.status}`
        );
        return;
      }
      showToast(
        `Backend saved ${body.importedCount} assignment(s) for ${vtEmail}.`
      );
    } catch {
      showToast(`Saved locally, but couldn't reach ${API_BASE_URL}.`);
    }
  };

  const handleConfirmImportJson = () => {
    const email = (state.vtEmail || "").trim();
    if (!email) {
      alert("Enter your VT email so the backend knows whose assignments these are.");
      return;
    }

    try {
      const data = JSON.parse(jsonText);
      const assignments = Array.isArray(data)
        ? data
        : Array.isArray(data.assignments)
          ? data.assignments
          : null;

      if (!assignments) {
        alert("Couldn't find an assignment list in that JSON.");
        return;
      }

      setState((prev) => {
        const updatedCourses = prev.courses.map((c) => ({
          ...c,
          assignments: c.assignments ? [...c.assignments] : [],
        }));

        assignments.forEach((assignment) => {
          const courseId = assignment.course_id;
          let course = updatedCourses.find((c) => c.canvasCourseId === courseId);
          if (!course) {
            const guess = extractCourseLabelFromDescription(
              assignment.description_raw
            );
            course = {
              id: `course_canvas_${courseId}`,
              canvasCourseId: courseId,
              code: guess ? guess.code : `Course ${courseId}`,
              name: guess ? guess.name : "",
              term: guess ? guess.term : prev.activeTerm,
              currentGrade: null,
              letterGrade: "",
              goalGrade: "A-",
              confidence: "medium",
              weeklyHours: 3,
              enabled: true,
              color:
                COURSE_COLOR_PALETTE[
                  updatedCourses.length % COURSE_COLOR_PALETTE.length
                ],
              focusTopics: "",
              assignments: [],
            };
            updatedCourses.push(course);
          }

          const idx = course.assignments.findIndex((a) => a.id === assignment.id);
          if (idx === -1) course.assignments.push(assignment);
          else course.assignments[idx] = assignment;
        });

        return { ...prev, vtEmail: email, courses: updatedCourses };
      });

      setShowImportModal(false);
      showToast(`Loaded ${assignments.length} assignment(s). Saving to backend...`);
      pushAssignmentsToBackend(email, assignments);
    } catch (err) {
      alert("Error parsing JSON: " + err.message);
    }
  };

  const handleToggleDayChip = (day) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAddBusyBlock = (e) => {
    e.preventDefault();
    setBusyError("");
    const startMin = parseTimeToMinutes(busyStart);
    const endMin = parseTimeToMinutes(busyEnd);

    if (selectedDays.length === 0) {
      setBusyError("Select at least one day.");
      return;
    }
    if (startMin === null || endMin === null || endMin <= startMin) {
      setBusyError("End time must be after start time (00:00-24:00).");
      return;
    }
    if (!busyReason.trim()) {
      setBusyError("Enter a reason for this block.");
      return;
    }

    const startStr = formatMinutesTo24h(startMin);
    const endStr = formatMinutesTo24h(endMin);
    const bufferMin = Math.max(0, Math.min(60, parseInt(busyBuffer, 10) || 0));

    const created = selectedDays.map((day) => ({
      id: `blk_${day}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      day,
      start: startStr,
      end: endStr,
      category: busyCategory,
      bufferMin,
      reason: busyReason.trim(),
    }));

    setState((prev) => ({
      ...prev,
      busyBlocks: [...prev.busyBlocks, ...created],
    }));
    setBusyReason("");
    showToast("Busy block added to calendar.");
  };

  const handleRemoveBusyBlock = (id) => {
    setState((prev) => ({
      ...prev,
      busyBlocks: prev.busyBlocks.filter((b) => b.id !== id),
    }));
    showToast("Removed block from calendar.");
  };

  const handlePresetWeekdayBusy = () => {
    const presets = ["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => ({
      id: `preset_95_${day}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      day,
      start: "09:00",
      end: "17:00",
      category: "Work",
      bufferMin: 0,
      reason: "Weekdays 9-5",
    }));
    setState((prev) => ({ ...prev, busyBlocks: [...prev.busyBlocks, ...presets] }));
    showToast("Marked Weekdays 9-5 as Busy!");
  };

  const handlePresetEveningsFree = () => {
    setState((prev) => ({
      ...prev,
      busyBlocks: prev.busyBlocks.filter((b) => {
        const s = parseTimeToMinutes(b.start);
        return s === null || s < 1020;
      }),
    }));
    showToast("Evenings cleared for studying!");
  };

  const handlePresetClear = () => {
    setState((prev) => ({ ...prev, busyBlocks: [], busySlots: {} }));
    showToast("Cleared all busy blocks!");
  };

  const handleGenerateSchedule = () => {
    const nextSessions = generateStudySessions(
      state.courses,
      state.busyBlocks,
      state.busySlots,
      state.studyHabits
    );
    setState((prev) => ({ ...prev, studySessions: nextSessions, currentStep: 3 }));
    showToast("Schedule generated!");
  };

  const openAddSessionModal = () => {
    setEditingSession(null);
    setSessionForm({
      course: state.courses[0]?.code || "",
      topic: "",
      day: "Monday",
      startTime: "16:00",
      durationMinutes: 60,
      studyFormat: "Practice Problems",
    });
    setShowSessionModal(true);
  };

  const openEditSessionModal = (session) => {
    setEditingSession(session);
    setSessionForm({
      course: session.course,
      topic: session.topic,
      day: session.day,
      startTime: session.startTime,
      durationMinutes: session.durationMinutes,
      studyFormat: session.studyFormat,
    });
    setShowSessionModal(true);
  };

  const handleSaveSession = (e) => {
    e.preventDefault();
    const duration = Number(sessionForm.durationMinutes);
    const endObj = calculateEndTime(sessionForm.startTime, duration);
    const displayTime = `${formatTimeAmPm(sessionForm.startTime)} - ${endObj.displayString}`;

    if (editingSession) {
      setState((prev) => ({
        ...prev,
        studySessions: prev.studySessions.map((s) =>
          s.id === editingSession.id
            ? {
                ...s,
                ...sessionForm,
                durationMinutes: duration,
                endTime: endObj.timeString,
                displayTime,
              }
            : s
        ),
      }));
      showToast("Session updated!");
    } else {
      const created = {
        id: `session_${Date.now()}`,
        ...sessionForm,
        durationMinutes: duration,
        endTime: endObj.timeString,
        displayTime,
        completed: false,
      };
      setState((prev) => ({
        ...prev,
        studySessions: [...prev.studySessions, created],
      }));
      showToast("New study session added!");
    }
    setShowSessionModal(false);
  };

  const handleToggleSessionComplete = (id) => {
    setState((prev) => ({
      ...prev,
      studySessions: prev.studySessions.map((s) =>
        s.id === id ? { ...s, completed: !s.completed } : s
      ),
    }));
  };

  const handleDeleteSession = (id) => {
    setState((prev) => ({
      ...prev,
      studySessions: prev.studySessions.filter((s) => s.id !== id),
    }));
    showToast("Session deleted.");
  };

  const freeHours = calculateFreeHours(state.busyBlocks, state.busySlots);
  const filteredBlocks = state.busyBlocks
    .filter((b) => {
      const shortDay = normalizeDayToShort(b.day);
      return busyFilterDay === "ALL" || shortDay === busyFilterDay;
    })
    .sort((a, b) => {
      const da = BUSY_DAYS_SHORT.indexOf(normalizeDayToShort(a.day));
      const db = BUSY_DAYS_SHORT.indexOf(normalizeDayToShort(b.day));
      return da - db || String(a.start).localeCompare(String(b.start));
    });

  const filteredSessions = state.studySessions.filter(
    (s) => filterCourse === "ALL" || s.course === filterCourse
  );
  const totalSessionMinutes = filteredSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const distinctCourses = new Set(state.studySessions.map((s) => s.course));
  const totalHeight = CALENDAR_HOUR_PX * 24;
  const pxPerMin = CALENDAR_HOUR_PX / 60;

  return (
    <div className="app-container">
      <Header
        currentStep={state.currentStep}
        onGoToStep={goToStep}
        onSync={() => {
          setState((prev) => ({ ...prev, courses: DEFAULT_COURSES }));
          showToast("Synced with VT Canvas! Loaded 4 Fall 2026 courses.");
        }}
        onOpenImport={() => setShowImportModal(true)}
      />

      {/* PAGE 1 */}
      {state.currentStep === 1 && (
        <CourseGoalsPage
          activeTerm={state.activeTerm}
          courses={state.courses}
          onToggleCourse={handleToggleCourse}
          onDeleteCourse={handleDeleteCourse}
          onOpenAddModal={() => setShowCourseModal(true)}
          onSaveDraft={() => showToast("Course goals saved!")}
          onNext={() => goToStep(2)}
        />
      )}

      {/* PAGE 2 */}
      {state.currentStep === 2 && (
        <main className="page-view active" id="page-2" aria-labelledby="page-2-heading">
          <div className="section-header-box">
            <h2 className="section-title" id="page-2-heading">
              Weekly Schedule &amp; Free Study Time
            </h2>
            <p className="section-desc">
              Add busy blocks with exact 24-hour times (00:00-24:00). The weekly calendar updates live with your blocks and buffers.
            </p>
          </div>

          <section className="card p2-toolbar">
            <div className="p2-toolbar-left">
              <div className="calendar-legend">
                <span className="legend-item"><span className="legend-box busy" /> Busy</span>
                <span className="legend-item"><span className="legend-box buffer" /> Buffer</span>
                <span className="legend-item"><span className="legend-box free" /> Free</span>
              </div>
              <span className="p2-free-pill">
                Free: <strong id="total-free-hours-label" className="text-maroon">{freeHours.toFixed(1)} hrs/wk</strong>
              </span>
            </div>

            <div className="preset-buttons">
              <button type="button" className="btn btn-xs btn-outline" onClick={handlePresetWeekdayBusy}>Weekdays 9-5</button>
              <button type="button" className="btn btn-xs btn-outline" onClick={handlePresetEveningsFree}>Evenings Free</button>
              <button type="button" className="btn btn-xs btn-secondary" onClick={handlePresetClear}>Clear All</button>
            </div>
          </section>

          <div className="p2-layout">
            <section className="card p2-calendar-card">
              <div className="gcal-wrapper" id="gcal-scroll-container" ref={scrollerRef}>
                <div className="gcal-header">
                  <div className="gcal-tz-cell">24H</div>
                  {BUSY_DAYS_SHORT.map((day) => (
                    <div key={day} className="gcal-day-head" data-day={day}>
                      {day.toUpperCase()}
                    </div>
                  ))}
                </div>
                <div className="gcal-body" id="gcal-body">
                  <div className="gcal-time-axis" id="gcal-time-axis" style={{ height: `${totalHeight}px` }}>
                    {Array.from({ length: 25 }, (_, h) => (
                      <div
                        key={h}
                        className={`gcal-time-label ${h === 0 ? "is-first" : ""} ${h === 24 ? "is-last" : ""}`}
                        style={{ top: `${h * CALENDAR_HOUR_PX}px` }}
                      >
                        {`${String(h).padStart(2, "0")}:00`}
                      </div>
                    ))}
                  </div>
                  <div className="gcal-columns" id="gcal-columns">
                    {BUSY_DAYS_SHORT.map((day) => (
                      <div key={day} className="gcal-day-col" data-day={day} style={{ height: `${totalHeight}px` }}>
                        {Array.from({ length: 25 }, (_, h) => (
                          <div key={h} className="gcal-hour-line" style={{ top: `${h * CALENDAR_HOUR_PX}px` }} />
                        ))}
                        {state.busyBlocks
                          .filter((b) => normalizeDayToShort(b.day) === day)
                          .map((block) => {
                            const s = parseTimeToMinutes(block.start);
                            const e = parseTimeToMinutes(block.end);
                            if (s === null || e === null || e <= s) return null;
                            const topPx = s * pxPerMin;
                            const heightPx = Math.max(16, (e - s) * pxPerMin);
                            const bufMin = Math.max(0, Math.min(60, Number(block.bufferMin) || 0));
                            const bufEnd = Math.min(1440, e + bufMin);

                            return (
                              <div key={block.id}>
                                <div
                                  className={`gcal-event cat-${String(block.category || "class").toLowerCase()}`}
                                  style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                                  title={`${block.reason} (${block.start} - ${block.end}) - Click to delete`}
                                  onClick={() => handleRemoveBusyBlock(block.id)}
                                >
                                  <span className="gcal-event-title">{block.reason || block.category}</span>
                                  {heightPx >= 28 && (
                                    <span className="gcal-event-time">{block.start} - {block.end}</span>
                                  )}
                                </div>
                                {bufMin > 0 && e < 1440 && (
                                  <div
                                    className="gcal-buffer"
                                    style={{
                                      top: `${e * pxPerMin}px`,
                                      height: `${Math.max(4, (bufEnd - e) * pxPerMin)}px`,
                                    }}
                                    title={`Buffer: +${bufMin} min`}
                                  />
                                )}
                              </div>
                            );
                          })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <small className="text-muted p2-cal-hint">Click any block on the calendar to remove it.</small>
            </section>

            <aside className="p2-sidebar">
              <section className="card p2-form-card">
                <h3 className="p2-side-title">Add Busy Block</h3>
                <form className="busy-block-form" onSubmit={handleAddBusyBlock}>
                  <div className="form-group">
                    <label className="form-label">Days</label>
                    <div className="day-chip-row" id="busy-days-group">
                      {BUSY_DAYS_SHORT.map((day) => (
                        <label key={day} className="day-chip">
                          <input
                            type="checkbox"
                            value={day}
                            checked={selectedDays.includes(day)}
                            onChange={() => handleToggleDayChip(day)}
                          />
                          <span>{day[0]}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="grid-2-col-tight">
                    <div className="form-group">
                      <label htmlFor="busy-start-time" className="form-label">Start (HH:MM)</label>
                      <input type="text" id="busy-start-time" className="form-control form-control-sm" value={busyStart} onChange={(e) => setBusyStart(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label htmlFor="busy-end-time" className="form-label">End (24:00 max)</label>
                      <input type="text" id="busy-end-time" className="form-control form-control-sm" value={busyEnd} onChange={(e) => setBusyEnd(e.target.value)} required />
                    </div>
                  </div>
                  <div className="grid-2-col-tight">
                    <div className="form-group">
                      <label htmlFor="busy-category" className="form-label">Category</label>
                      <select id="busy-category" className="form-control form-control-sm" value={busyCategory} onChange={(e) => setBusyCategory(e.target.value)}>
                        <option value="Class">Class</option>
                        <option value="Lab">Lab</option>
                        <option value="Work">Work</option>
                        <option value="Gym">Gym</option>
                        <option value="Commute">Commute</option>
                        <option value="Personal">Personal</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="busy-buffer-min" className="form-label">Buffer (min)</label>
                      <input type="number" id="busy-buffer-min" className="form-control form-control-sm" min="0" max="60" step="5" value={busyBuffer} onChange={(e) => setBusyBuffer(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="busy-reason" className="form-label">Reason / Title</label>
                    <input type="text" id="busy-reason" className="form-control form-control-sm" placeholder="e.g. CS 2114 Lecture" value={busyReason} onChange={(e) => setBusyReason(e.target.value)} required />
                  </div>
                  <div className="form-actions-stack">
                    <button type="submit" className="btn btn-primary btn-sm" style={{ width: "100%" }}>+ Add to Calendar</button>
                    {busyError && <span className="btn-text-danger" role="alert">{busyError}</span>}
                  </div>
                </form>
              </section>

              <section className="card p2-list-card">
                <div className="p2-list-head">
                  <h3 className="p2-side-title">Saved Blocks</h3>
                  <select className="form-control form-control-sm" value={busyFilterDay} onChange={(e) => setBusyFilterDay(e.target.value)}>
                    <option value="ALL">All</option>
                    {BUSY_DAYS_SHORT.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="busy-blocks-list">
                  {filteredBlocks.length === 0 ? (
                    <p className="text-muted" style={{ fontSize: "12px" }}>
                      No blocks yet. Add a busy time above to see it on the calendar.
                    </p>
                  ) : (
                    filteredBlocks.map((b) => (
                      <div key={b.id} className="busy-block-item">
                        <div>
                          <strong>{normalizeDayToShort(b.day) || b.day}</strong> {b.start} - {b.end}
                          {b.bufferMin ? ` +${b.bufferMin}m` : ""}{" "}
                          <span className="badge-current-grade">{b.category || "Busy"}</span>
                          <div className="session-meta-note">{b.reason}</div>
                        </div>
                        <button type="button" className="btn-icon-subtle" title="Delete" onClick={() => handleRemoveBusyBlock(b.id)}>✕</button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </aside>
          </div>

          <div className="step-actions">
            <button type="button" className="btn btn-secondary" onClick={() => goToStep(1)}>&larr; Back to Goals</button>
            <button type="button" className="btn btn-primary" onClick={handleGenerateSchedule}>Generate Multi-Course Schedule &rarr;</button>
          </div>
        </main>
      )}

      {/* PAGE 3 */}
      {state.currentStep === 3 && (
        <main className="page-view active" id="page-3" aria-labelledby="page-3-heading">
          <section className="schedule-summary-bar card">
            <div className="stat-cell">
              <span className="stat-number">{filteredSessions.length}</span>
              <span className="stat-label">Scheduled Sessions</span>
            </div>
            <div className="stat-cell">
              <span className="stat-number text-maroon">{(totalSessionMinutes / 60).toFixed(1)} hrs</span>
              <span className="stat-label">Total Study Time</span>
            </div>
            <div className="stat-cell">
              <span className="stat-number text-orange">{distinctCourses.size} Classes</span>
              <span className="stat-label">Covered This Week</span>
            </div>
            <div className="stat-cell">
              <span className="stat-number">4 Days</span>
              <span className="stat-label">MATH 1226 Midterm</span>
            </div>
          </section>

          <section className="schedule-controls">
            <div className="filter-controls">
              <select className="form-control form-control-sm" value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)}>
                <option value="ALL">Show All Courses</option>
                {Array.from(distinctCourses).map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </div>
            <div className="action-btn-group">
              <button type="button" className="btn btn-outline btn-sm" onClick={openAddSessionModal}>+ Add Session</button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const ok = exportScheduleToIcs(state.studySessions);
                  if (ok) showToast("Exported HokieTutor_Fall2026_Schedule.ics!");
                  else showToast("No study sessions to export!");
                }}
              >
                📥 Export iCal (.ics)
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>🖨️ Print</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleGenerateSchedule}>⚡ Regenerate</button>
            </div>
          </section>

          <section className="sessions-container" aria-live="polite">
            {filteredSessions.length === 0 ? (
              <div className="empty-state">
                <p>No study sessions found for the current filter.</p>
                <button type="button" className="btn btn-outline btn-sm" onClick={openAddSessionModal}>+ Add First Session</button>
              </div>
            ) : (
              DAYS_OF_WEEK.map((day) => {
                const daySessions = filteredSessions.filter((s) => s.day === day);
                if (daySessions.length === 0) return null;
                return (
                  <div key={day} className="day-group">
                    <h3 className="day-heading">
                      {day} <span className="day-pill-count">{daySessions.length} sessions</span>
                    </h3>
                    {daySessions.map((session) => (
                      <div key={session.id} className={`session-card ${session.completed ? "completed" : ""}`}>
                        <input
                          type="checkbox"
                          className="session-checkbox"
                          title="Mark as completed"
                          checked={Boolean(session.completed)}
                          onChange={() => handleToggleSessionComplete(session.id)}
                        />
                        <div className="session-time-col">
                          <span className="session-time-str">{session.displayTime || session.startTime}</span>
                          <span className="session-duration">{session.durationMinutes} min block</span>
                        </div>
                        <div className="session-details">
                          <span className="session-course-tag">{session.course}</span>
                          <div className="session-topic-title">{session.topic}</div>
                          <div className="session-meta-note">Method: {session.studyFormat}</div>
                        </div>
                        <div className="session-actions">
                          <button type="button" className="btn-icon-subtle" title="Move / Reschedule Session" onClick={() => openEditSessionModal(session)}>🕒</button>
                          <button type="button" className="btn-icon-subtle" title="Delete Session" onClick={() => handleDeleteSession(session.id)}>🗑️</button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })
            )}
          </section>

          <div className="step-actions">
            <button type="button" className="btn btn-secondary" onClick={() => goToStep(2)}>&larr; Back to Availability</button>
            <button type="button" className="btn btn-primary" onClick={() => showToast("HokieTutor schedule saved successfully!")}>Save Schedule</button>
          </div>
        </main>
      )}

      {/* MODAL 1: ADD COURSE */}
      {showCourseModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">Add Course</h3>
              <button type="button" className="btn-close" onClick={() => setShowCourseModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleAddCourseSubmit}>
              <div className="grid-2-col">
                <div className="form-group">
                  <label className="form-label">Course Code / CRN:</label>
                  <input type="text" className="form-control" placeholder="e.g. PSYC 1004 or 1226 (CRN 87487)" required value={newCourse.code} onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Term:</label>
                  <input type="text" className="form-control" required value={newCourse.term} onChange={(e) => setNewCourse({ ...newCourse, term: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Course Title:</label>
                <input type="text" className="form-control" placeholder="e.g. Introductory Psychology" required value={newCourse.name} onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })} />
              </div>
              <div className="grid-3-col">
                <div className="form-group">
                  <label className="form-label">Current Grade (%):</label>
                  <input type="number" className="form-control" min="0" max="100" step="0.1" required value={newCourse.currentGrade} onChange={(e) => setNewCourse({ ...newCourse, currentGrade: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Goal Grade:</label>
                  <select className="form-control" value={newCourse.goalGrade} onChange={(e) => setNewCourse({ ...newCourse, goalGrade: e.target.value })}>
                    <option value="A">A (93-100%)</option>
                    <option value="A-">A- (90-92%)</option>
                    <option value="B+">B+ (87-89%)</option>
                    <option value="B">B (83-86%)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Confidence:</label>
                  <select className="form-control" value={newCourse.confidence} onChange={(e) => setNewCourse({ ...newCourse, confidence: e.target.value })}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Weekly Study Hours Target:</label>
                <input type="number" className="form-control" min="1" max="15" required value={newCourse.weeklyHours} onChange={(e) => setNewCourse({ ...newCourse, weeklyHours: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Key Topics / Focus Modules (comma separated):</label>
                <input type="text" className="form-control" placeholder="e.g. Memory retention, Cognitive development" value={newCourse.focusTopics} onChange={(e) => setNewCourse({ ...newCourse, focusTopics: e.target.value })} />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCourseModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add Course</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT SESSION */}
      {showSessionModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">{editingSession ? "Edit Study Session" : "Add Study Session"}</h3>
              <button type="button" className="btn-close" onClick={() => setShowSessionModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSaveSession}>
              <div className="form-group">
                <label className="form-label">Course:</label>
                <select className="form-control" value={sessionForm.course} onChange={(e) => setSessionForm({ ...sessionForm, course: e.target.value })} required>
                  {state.courses.map((c) => (
                    <option key={c.id} value={c.code}>{c.code}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Topic / Focus Assignment:</label>
                <input type="text" className="form-control" required value={sessionForm.topic} onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })} />
              </div>
              <div className="grid-2-col">
                <div className="form-group">
                  <label className="form-label">Day of Week:</label>
                  <select className="form-control" value={sessionForm.day} onChange={(e) => setSessionForm({ ...sessionForm, day: e.target.value })}>
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Start Time:</label>
                  <input type="time" className="form-control" value={sessionForm.startTime} onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })} required />
                </div>
              </div>
              <div className="grid-2-col">
                <div className="form-group">
                  <label className="form-label">Duration:</label>
                  <select className="form-control" value={sessionForm.durationMinutes} onChange={(e) => setSessionForm({ ...sessionForm, durationMinutes: Number(e.target.value) })}>
                    <option value={30}>30 Minutes</option>
                    <option value={45}>45 Minutes</option>
                    <option value={60}>60 Minutes</option>
                    <option value={90}>90 Minutes</option>
                    <option value={120}>2 Hours</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Study Method:</label>
                  <select className="form-control" value={sessionForm.studyFormat} onChange={(e) => setSessionForm({ ...sessionForm, studyFormat: e.target.value })}>
                    <option value="Practice Problems">Practice Problems</option>
                    <option value="Syllabus Review">Syllabus Review</option>
                    <option value="Mock Exam">Mock Exam</option>
                    <option value="Flashcards">Flashcards</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowSessionModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Session</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: IMPORT JSON */}
      {showImportModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">Import Data from Chrome Extension</h3>
              <button type="button" className="btn-close" onClick={() => setShowImportModal(false)}>&times;</button>
            </div>
            <p className="section-desc">
              Paste the assignment list copied from the HokieTutor Chrome extension. Courses are created automatically from whatever <code>course_id</code>s show up, and the assignments are saved to your HokieTutor account on the backend.
            </p>
            <div className="form-group">
              <label className="form-label">VT Email:</label>
              <input type="email" className="form-control" placeholder="hokie@vt.edu" value={state.vtEmail} onChange={(e) => setState((prev) => ({ ...prev, vtEmail: e.target.value }))} />
            </div>
            <div className="form-group">
              <textarea
                className="form-control"
                rows="8"
                placeholder='[{"id": 123, "title": "...", "course_id": 234299, "due_at": "2026-09-21T18:30:00Z", "points_possible": 100, "html_url": "...", "description_raw": "..."}]'
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowImportModal(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={handleConfirmImportJson}>Import &amp; Sync</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div id="toast" className="toast" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}