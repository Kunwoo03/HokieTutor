import CourseCard from "./CourseCard";

export default function CourseGoalsPage({
  activeTerm,
  courses,
  onToggleCourse,
  onUpdateCourse,
  onDeleteCourse,
  onOpenAddModal,
  onSaveDraft,
  onNext,
}) {
  const activeCourses = courses.filter((c) => c.enabled);
  const totalHours = activeCourses.reduce(
    (sum, c) => sum + (Number(c.weeklyHours) || 0),
    0
  );

  return (
    <main className="page-view active" id="page-1" aria-labelledby="page-1-heading">
      <div className="card sync-status-banner">
        <div className="sync-banner-left">
          <div className="sync-status-icon">🎓</div>
          <div className="sync-status-text">
            <strong className="sync-banner-title">
              VT Canvas Synced (Active Term: Fall 2026)
            </strong>
            <p className="sync-banner-desc" id="sync-banner-details">
              {activeCourses.length} Active Courses detected. Past course (PHYS 2306) automatically filtered out.
            </p>
          </div>
        </div>
        <div className="sync-banner-right">
          <span className="badge badge-term">{activeTerm || "2026 Fall Term"}</span>
        </div>
      </div>

      <section className="goals-summary-bar card">
        <div className="goal-metric">
          <span className="metric-val" id="metric-active-courses">
            {activeCourses.length}
          </span>
          <span className="metric-label">Active Courses</span>
        </div>
        <div className="goal-metric">
          <span className="metric-val text-maroon" id="metric-total-hours">
            {totalHours} hrs
          </span>
          <span className="metric-label">Total Study Time / Wk</span>
        </div>
        <div className="goal-metric">
          <span className="metric-val text-orange" id="metric-avg-goal">
            A / A-
          </span>
          <span className="metric-label">Target Grades</span>
        </div>
        <div className="goal-metric">
          <span className="metric-val" id="metric-upcoming-exams">
            2 Exams
          </span>
          <span className="metric-label">Next 14 Days</span>
        </div>
      </section>

      <section className="form-section">
        <div className="section-header-row">
          <div>
            <h2 className="section-title" id="page-1-heading">
              1. Individual Course Goals &amp; Target Grades
            </h2>
            <p className="section-desc">
              Customize your target final grade, current confidence, and weekly study time commitment for each class independently:
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            id="btn-open-add-course-modal"
            onClick={onOpenAddModal}
          >
            + Add Course
          </button>
        </div>

        <div className="course-cards-deck" id="course-cards-deck">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              onToggle={() => onToggleCourse(course.id)}
              onUpdate={(patch) => onUpdateCourse(course.id, patch)}
              onDelete={() => onDeleteCourse(course.id)}
            />
          ))}
        </div>
      </section>

      <div className="step-actions">
        <button
          type="button"
          className="btn btn-secondary"
          id="btn-save-draft-1"
          onClick={onSaveDraft}
        >
          Save Draft
        </button>
        <button
          type="button"
          className="btn btn-primary"
          id="btn-next-to-2"
          onClick={onNext}
        >
          Proceed to Availability &rarr;
        </button>
      </div>
    </main>
  );
}