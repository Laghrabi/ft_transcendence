import { useState, useEffect, useRef } from "react";

import "../../styles/DepartmentDetailsModal.css";

function DepartmentDetailsModal({
    department,
    initialTab = "overview",
    onClose,
}) {
    const [activeTab, setActiveTab] = useState(initialTab);

    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;

        dialog.showModal();

        return () => {
            dialog.close();
        };
    }, []);

    function closeModal() {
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

    return (
        <dialog
            ref={dialogRef}
            className="department-details-modal"
            aria-labelledby="department-details-title"
            onCancel={handleCancel}
            onClick={handleOverlayClick}
        >
            <header className="department-details-header">

                <div className="department-details-icon">
                    <span className="material-symbols-outlined">
                        domain
                    </span>
                </div>

                <div className="department-details-heading">

                    <h2 id="department-details-title">
                        Department Details
                    </h2>

                    <p>{department.name}</p>

                </div>

                <button
                    type="button"
                    className="department-details-close"
                    aria-label="Close department details"
                    onClick={closeModal}
                >
                    <span className="material-symbols-outlined">
                        close
                    </span>
                </button>

            </header>

            <nav
                className="department-details-tabs"
                aria-label="Department details sections"
            >

                <button
                    type="button"
                    className={
                        activeTab === "overview"
                            ? "department-details-tab selected"
                            : "department-details-tab"
                    }
                    aria-pressed={activeTab === "overview"}
                    onClick={() => setActiveTab("overview")}
                >
                    <span className="material-symbols-outlined">
                        info
                    </span>

                    Overview
                </button>

                <button
                    type="button"
                    className={
                        activeTab === "staff"
                            ? "department-details-tab selected"
                            : "department-details-tab"
                    }
                    aria-pressed={activeTab === "staff"}
                    onClick={() => setActiveTab("staff")}
                >
                    <span className="material-symbols-outlined">
                        groups
                    </span>

                    Staff Members
                </button>

                <button
                    type="button"
                    className={
                        activeTab === "settings"
                            ? "department-details-tab selected"
                            : "department-details-tab"
                    }
                    aria-pressed={activeTab === "settings"}
                    onClick={() => setActiveTab("settings")}
                >
                    <span className="material-symbols-outlined">
                        settings
                    </span>

                    Settings
                </button>

            </nav>

            <div className="department-details-body">

                {activeTab === "overview" && (
                    <section className="department-details-placeholder">
                        <h3>Department Overview</h3>

                        <p>{department.name}</p>

                        <p>
                            {department.description ||
                                "No description provided."}
                        </p>
                    </section>
                )}

                {activeTab === "staff" && (
                    <section className="department-details-placeholder">
                        <h3>Staff Members</h3>

                        <p>Staff management will be available soon.</p>
                    </section>
                )}

                {activeTab === "settings" && (
                    <section className="department-details-placeholder">
                        <h3>Department Settings</h3>

                        <p>Department settings will be available soon.</p>
                    </section>
                )}

            </div>

        </dialog>
    );
}

export default DepartmentDetailsModal;
