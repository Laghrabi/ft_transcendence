import { useState, useEffect, useRef } from "react";

import { updateDepartment } from "../../api/departments";

import "../../styles/DepartmentDetailsModal.css";

function EditDepartmentModal({
    department,
    onClose,
    onSuccess,
}) {
    const [name, setName] = useState(department.name);

    const [description, setDescription] = useState(
        department.description ?? ""
    );

    const [submitting, setSubmitting] = useState(false);

    const [submitError, setSubmitError] = useState(null);

    const dialogRef = useRef(null);
    const submittingRef = useRef(false);

    const hasChanges =
        name.trim() !== department.name ||
        description.trim() !== (department.description ?? "");

    useEffect(() => {
        const dialog = dialogRef.current;

        dialog.showModal();

        return () => {
            dialog.close();
        };
    }, []);

    function closeModal() {
        if (submittingRef.current) {
            return;
        }

        dialogRef.current.close();
        onClose();
    }

    function handleCancel(event) {
        event.preventDefault();
        closeModal();
    }

    function handleOverlayClick(event) {
        if (event.target === event.currentTarget) {
            closeModal();
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (submittingRef.current || !hasChanges) {
            return;
        }

        const trimmedName = name.trim();
        const trimmedDescription = description.trim();

        setSubmitError(null);

        if (!trimmedName) {
            setSubmitError("Department name is required.");
            return;
        }

        if (trimmedName.length > 100) {
            setSubmitError(
                "Department name cannot exceed 100 characters."
            );
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);

        try {
            await updateDepartment(
                department.id,
                trimmedName,
                trimmedDescription
            );

        } catch (err) {
            setSubmitError(
                err.message || "Failed to update department."
            );

            return;

        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }

        dialogRef.current.close();

        onSuccess(
            `Department "${trimmedName}" updated successfully.`
        );
    }

    return (
        <dialog
            ref={dialogRef}
            className="department-details-modal department-edit-modal"
            aria-labelledby="department-edit-title"
            onCancel={handleCancel}
            onClick={handleOverlayClick}
        >

            <header className="department-details-header">

                <div className="department-details-icon">
                    <span className="material-symbols-outlined">
                        edit
                    </span>
                </div>

                <div className="department-details-heading">
                    <h2 id="department-edit-title">
                        Edit Department
                    </h2>

                    <p>Update department information.</p>
                </div>

                <button
                    type="button"
                    className="department-details-close"
                    aria-label="Close edit department"
                    onClick={closeModal}
                    disabled={submitting}
                >
                    <span className="material-symbols-outlined">
                        close
                    </span>
                </button>

            </header>

            <form onSubmit={handleSubmit}>

                <div className="department-edit-body">

                        {submitError && (
                            <div
                                className="department-edit-error"
                                role="alert"
                            >
                                {submitError}
                            </div>
                        )}

                        {/* Department ID */}

                        <div className="department-edit-field">

                            <label htmlFor="edit-department-id">
                                Department ID

                                <span
                                    className="material-symbols-outlined department-edit-info"
                                    title="The department ID cannot be modified."
                                >
                                    info
                                </span>
                            </label>

                            <div className="department-edit-id-row">

                                <input
                                    id="edit-department-id"
                                    type="text"
                                    value={`DEP-${String(department.id).padStart(3, "0")}`}
                                    readOnly
                                />

                                <div className="department-edit-readonly-note">

                                    <span className="material-symbols-outlined">
                                        lock
                                    </span>

                                    <span>
                                        System generated
                                        <br />
                                        (read-only)
                                    </span>

                                </div>

                            </div>

                        </div>

                        {/* Department Name */}

                        <div className="department-edit-field">

                            <label htmlFor="edit-department-name">
                                Department Name
                                <span className="department-edit-required">*</span>
                            </label>

                            <input
                                id="edit-department-name"
                                type="text"
                                value={name}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                maxLength={100}
                                required
                                disabled={submitting}
                            />

                        </div>

                        {/* Description */}

                        <div className="department-edit-field">

                            <label htmlFor="edit-department-description">
                                Description
                            </label>

                            <textarea
                                id="edit-department-description"
                                value={description}
                                onChange={(event) =>
                                    setDescription(event.target.value)
                                }
                                rows={5}
                                disabled={submitting}
                            />

                            <span className="department-edit-character-count">
                                {description.length} characters
                            </span>

                        </div>

                    </div>

                <footer className="department-edit-footer">

                    <button
                        type="button"
                        className="department-edit-cancel"
                        onClick={closeModal}
                        disabled={submitting}
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        className="department-edit-submit"
                        disabled={submitting || !hasChanges}
                    >
                        <span className="material-symbols-outlined">
                            {submitting ? "hourglass_empty" : "save"}
                        </span>

                        {submitting
                            ? "Saving..."
                            : "Save Changes"}
                    </button>

                </footer>

            </form>

        </dialog>
    );
}

export default EditDepartmentModal;
