export default function CourseCard({ course, onToggle, onDelete }) {
  const topicsArr = course.focusTopics
    ? course.focusTopics
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  const titleSuffix = course.name
    ? ` — ${course.name} (${course.term || "Fall 2026"})`
    : ` (${course.term || "Fall 2026"})`;

  const assignmentCount = course.assignments ? course.assignments.length : 0;

  let gradeLabel = "No grade data yet";
  if (course.currentGrade !== null && course.currentGrade !== undefined) {
    gradeLabel = `Current: ${course.currentGrade}% (${course.letterGrade || "B"})`;
  } else if (assignmentCount > 0) {
    gradeLabel = `${assignmentCount} assignment${assignmentCount === 1 ? "" : "s"} synced`;
  }

  return (
    <div
      className={`course-card ${course.enabled ? "" : "disabled"}`}
      data-course-id={course.id}
    >
      <div className="course-card-top">
        <div className="course-card-title-group">
          <input
            type="checkbox"
            className="course-enable-checkbox"
            title="Include in study schedule"
            checked={Boolean(course.enabled)}
            onChange={onToggle}
          />
          <div>
            <span className="course-code-badge">{course.code}</span>
            <span className="course-title-text">{titleSuffix}</span>
          </div>
        </div>
        <div className="course-card-top-right">
          <span className="badge-current-grade">{gradeLabel}</span>
          <button
            type="button"
            className="btn-icon-subtle btn-delete-course"
            title="Remove course from active term"
            onClick={onDelete}
          >
            🗑️
          </button>
        </div>
      </div>

      <div className="course-settings-grid">
        <div className="form-group">
          <label className="form-label">Focus Topics:</label>
          <div className="topic-pills-container">
            {topicsArr.length > 0 ? (
              topicsArr.map((topic, idx) => (
                <span key={idx} className="topic-pill">
                  {topic}
                </span>
              ))
            ) : (
              <span className="text-muted">General Review</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}