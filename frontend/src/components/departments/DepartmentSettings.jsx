import { useState, useRef } from "react";

import {
    activateDepartment,
    deactivateDepartment,
    updateDepartmentTaskAcceptance,
} from "../../api/departments";

import "../../styles/DepartmentSettings.css";

function DepartmentSettings({
    department,
    canManageStaff,
    canChangeDepartmentStatus,
    onSuccess,
    onBusyChange,
}) {
    const [isActive, setIsActive] = useState(
        department.is_active
    );

    const [acceptsNewTasks, setAcceptsNewTasks] = useState(
        department.accepts_new_tasks
    );

    const [saving, setSaving] = useState(false);

    const [error, setError] = useState(null);

    const savingRef = useRef(false);

    const statusChanged =
        isActive !== department.is_active;

    const taskAcceptanceChanged =
        acceptsNewTasks !== department.accepts_new_tasks;

    const canChangeStatus =
        canChangeDepartmentStatus &&
        !taskAcceptanceChanged &&
        !saving;

    const canChangeTaskAcceptance =
        canManageStaff &&
        department.is_active &&
        isActive &&
        !statusChanged &&
        !saving;

    const hasChanges =
        statusChanged || taskAcceptanceChanged;

    function handleCancel() {
        if (savingRef.current) {
            return;
        }
    
        setIsActive(department.is_active);
        setAcceptsNewTasks(department.accepts_new_tasks);
        setError(null);
    }
    
    async function handleSave() {
        if (savingRef.current || !hasChanges) {
            return;
        }
    
        if (statusChanged && taskAcceptanceChanged) {
            return;
        }
    
        if (statusChanged && !canChangeStatus) {
            return;
        }
    
        if (
            taskAcceptanceChanged &&
            !canChangeTaskAcceptance
        ) {
            return;
        }
    
        savingRef.current = true;
        onBusyChange(true);
    
        setSaving(true);
        setError(null);
    
        let message = "";
    
        try {
            if (statusChanged) {
                if (isActive) {
                    await activateDepartment(department.id);
    
                    message =
                        "Department activated successfully.";
    
                } else {
                    await deactivateDepartment(department.id);
    
                    message =
                        "Department deactivated successfully.";
                }
    
            } else if (taskAcceptanceChanged) {
                await updateDepartmentTaskAcceptance(
                    department.id,
                    acceptsNewTasks
                );
    
                message = acceptsNewTasks
                    ? "New task assignments resumed successfully."
                    : "New task assignments paused successfully.";
            }
    
        } catch (err) {
            setError(
                err.message || "Failed to save department settings."
            );
    
            return;
    
        } finally {
            savingRef.current = false;
            setSaving(false);
            onBusyChange(false);
        }
    
        onSuccess(message);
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
                                disabled={!canChangeStatus}
                                title={
                                    taskAcceptanceChanged
                                        ? "Save or cancel the task acceptance changes first."
                                        : undefined
                                }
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
                                disabled={!canChangeStatus}
                                title={
                                    taskAcceptanceChanged
                                        ? "Save or cancel the task acceptance changes first."
                                        : undefined
                                }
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
                        title={
                            statusChanged
                                ? "Save or cancel the department status changes first."
                                : undefined
                        }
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

            {error && (
                <div
                    className="department-settings-error"
                    role="alert"
                >
                    <span className="material-symbols-outlined">
                        error
                    </span>

                    <span>{error}</span>
                </div>
            )}

            {/* Footer */}

            <div className="department-settings-footer">

                <button
                    type="button"
                    className="department-settings-cancel"
                    onClick={handleCancel}
                    disabled={!hasChanges || saving}
                >
                    Cancel
                </button>

                <button
                    type="button"
                    className="department-settings-save"
                    onClick={handleSave}
                    disabled={!hasChanges || saving}
                >
                    {saving ? "Saving..." : "Save Settings"}
                </button>

            </div>

        </section>
    );
}

export default DepartmentSettings;