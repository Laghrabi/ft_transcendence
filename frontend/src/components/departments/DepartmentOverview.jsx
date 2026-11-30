function formatDate(value) {
    if (!value) {
        return date.toLocaleString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function DepartmentOverview({
    department,
    statistics,
    showStatistics,
}) {
    return (
        <div className="department-overview">

            <section className="department-overview-section">

                <div className="department-overview-grid">

                    {/* Left column */}
                    <div className="department-overview-column">

                        <div className="department-overview-field">
                            <span className="department-overview-label">
                                Department Name
                            </span>

                            <span className="department-overview-value">
                                {department.name}
                            </span>
                        </div>

                        <div className="department-overview-field">
                            <span className="department-overview-label">
                                Department Leader
                            </span>

                            <div className="department-overview-lead">

                                <div className="department-overview-avatar">
                                    {department.administrator?.avatar ? (
                                        <img
                                            src={department.administrator.avatar}
                                            alt=""
                                        />
                                    ) : (
                                        <span className="material-symbols-outlined">
                                            person
                                        </span>
                                    )}
                                </div>

                                <span className="department-overview-value">
                                    {department.administrator?.name ||
                                        "Not assigned"}
                                </span>

                            </div>
                        </div>

                        <div className="department-overview-field">
                            <span className="department-overview-label">
                                Department ID
                            </span>

                            <span className="department-overview-value">
                                {`DEP-${String(department.id).padStart(3, "0")}`}
                            </span>
                        </div>

                    </div>

                    {/* Right column */}
                    <div className="department-overview-column">

                        <div className="department-overview-field">
                            <span className="department-overview-label">
                                Status
                            </span>

                            <span
                                className={
                                    department.is_active
                                        ? "department-overview-status active"
                                        : "department-overview-status inactive"
                                }
                            >
                                <span className="department-overview-status-dot" />

                                {department.is_active ? "Active" : "Inactive"}
                            </span>
                        </div>

                        <div className="department-overview-field">
                            <span className="department-overview-label">
                                Created At
                            </span>

                            <span className="department-overview-value">
                                {formatDate(department.created_at)}
                            </span>
                        </div>

                        <div className="department-overview-field">
                            <span className="department-overview-label">
                                Last Updated At
                            </span>

                            <span className="department-overview-value">
                                {formatDate(department.updated_at)}
                            </span>
                        </div>

                    </div>

                </div>

                {/* Description box */}
                <div className="department-overview-description">

                    <h3>Description</h3>

                    <p>
                        {department.description ||
                            "No description provided."}
                    </p>

                </div>

            </section>

            {showStatistics && (
                <section className="department-overview-section">

                    <h3>Department Statistics</h3>

                    <div className="department-overview-statistics">

                        <div className="department-overview-stat">

                            <span className="material-symbols-outlined">
                                groups
                            </span>

                            <strong>
                                {statistics?.assigned_staff ?? "—"}
                            </strong>

                            <span className="department-overview-label">
                                Staff Members
                            </span>

                        </div>

                        <div className="department-overview-stat">

                            <span className="material-symbols-outlined">
                                assignment
                            </span>

                            <strong>
                                {statistics?.active_tasks ?? "—"}
                            </strong>

                            <span className="department-overview-label">
                                Active Tasks
                            </span>

                        </div>

                        <div className="department-overview-stat">

                            <span className="material-symbols-outlined">
                                folder_open
                            </span>

                            <strong>
                                {statistics?.open_cases ?? "—"}
                            </strong>

                            <span className="department-overview-label">
                                Open Cases
                            </span>

                        </div>

                    </div>

                    {!statistics && (
                        <p className="department-overview-statistics-note">
                            Statistics are currently unavailable.
                        </p>
                    )}

                </section>
            )}

        </div>
    );
}

export default DepartmentOverview;