import { useState } from "react";

import "../../styles/DepartmentSettings.css";

function DepartmentSettings({
    department,
    canManageStaff,
    canChangeDepartmentStatus,
}) {
    const [isActive, setIsActive] = useState(
        department.is_active
    );

    const [acceptsNewTasks, setAcceptsNewTasks] = useState(
        department.accepts_new_tasks
    );

    const canChangeTaskAcceptance =
        canManageStaff &&
        department.is_active &&
        isActive;

    const hasChanges =
        isActive !== department.is_active ||
        acceptsNewTasks !== department.accepts_new_tasks;

    function handleCancel() {
        setIsActive(department.is_active);
        setAcceptsNewTasks(department.accepts_new_tasks);
    }

    return (
        <section className="department-settings">

            <div className="department-settings-container">

                {/* Department Status */}

                <div className="department-settings-status">

                    <h3>Department Status</h3>

                    <p className="department-settings-description">
                        Control whether this department is active
                        and available for new assignments.
                    </p>

                    <div className="department-settings-status-options">

                        {/* Active option */}

                        <label
                            className={
                                `department-settings-status-option
                                ${isActive ? "selected" : ""}`
                            }
                        >
                            <input
                                type="radio"
                                name="department-status"
                                checked={isActive}
                                onChange={() => setIsActive(true)}
                                disabled={!canChangeDepartmentStatus}
                            />

                            <div className="department-settings-option-content">

                                <strong>Active</strong>

                                <p>
                                    Department is active and can
                                    receive new staff and task
                                    assignments, subject to
                                    task acceptance settings.
                                </p>

                            </div>

                        </label>

                        {/* Inactive option */}

                        <label
                            className={
                                `department-settings-status-option
                                ${!isActive ? "selected" : ""}`
                            }
                        >
                            <input
                                type="radio"
                                name="department-status"
                                checked={!isActive}
                                onChange={() => setIsActive(false)}
                                disabled={!canChangeDepartmentStatus}
                            />

                            <div className="department-settings-option-content">

                                <strong>Inactive</strong>

                                <p>
                                    Department is deactivated and
                                    will not receive new assignments.
                                </p>

                            </div>

                        </label>

                    </div>

                </div>

                <div className="department-settings-divider" />

                {/* Accept New Task Assignments */}

                <div className="department-settings-task-acceptance">

                    <div>

                        <h3>Accept New Task Assignments</h3>

                        <p className="department-settings-description">
                            Allow this department to receive new
                            task assignments from the system.
                        </p>

                    </div>

                    <button
                        type="button"
                        role="switch"
                        aria-checked={isActive && acceptsNewTasks}
                        aria-label="Accept new task assignments"
                        className={
                            `department-settings-toggle
                            ${
                                isActive && acceptsNewTasks
                                    ? "enabled"
                                    : ""
                            }`
                        }
                        onClick={() =>
                            setAcceptsNewTasks(
                                (previous) => !previous
                            )
                        }
                        disabled={!canChangeTaskAcceptance}
                    >
                        <span className="department-settings-toggle-thumb" />
                    </button>

                </div>

                {/* Information box */}

                <div className="department-settings-information">

                    <span className="department-settings-information-icon">
                        i
                    </span>

                    <div>

                        <h4>
                            What happens when a department
                            is deactivated?
                        </h4>

                        <p>
                            Deactivating a department stops new
                            staff and task assignments, but all
                            existing records, cases, staff members,
                            and historical data are preserved and
                            remain accessible in the system.
                        </p>

                    </div>

                </div>

            </div>

            {/* Footer */}

            <div className="department-settings-footer">

                <button
                    type="button"
                    className="department-settings-cancel"
                    onClick={handleCancel}
                    disabled={!hasChanges}
                >
                    Cancel
                </button>

                <button
                    type="button"
                    className="department-settings-save"
                    disabled
                >
                    Save Settings
                </button>

            </div>

        </section>
    );
}

export default DepartmentSettings;