import { useState, useEffect, useRef } from "react";
import DepartmentOverview from "./DepartmentOverview";
import DepartmentStaffMembers from "./DepartmentStaffMembers";
import DepartmentSettings from "./DepartmentSettings";

import "../../styles/DepartmentDetailsModal.css";

function DepartmentDetailsModal({
    department,
    statistics,
    showStatistics = false,
    canManageStaff = false,
    canChangeDepartmentStatus = false,
    onSettingsSaved,
    membershipVersion,
    onMembershipChanged,
    initialTab = "overview",
    onClose,
}) {
    const [activeTab, setActiveTab] = useState(initialTab);

    const dialogRef = useRef(null);

    const [busy, setBusy] = useState(false);

    const busyRef = useRef(false);

    function handleBusyChange(value) {
        busyRef.current = value;
        setBusy(value);
    }

    useEffect(() => {
        const dialog = dialogRef.current;

        dialog.showModal();

        return () => {
            dialog.close();
        };
    }, []);

    function closeModal() {
        if (busyRef.current) {
            return;
        }

        dialogRef.current.close();
        onClose();
    }

    function changeTab(tab) {
        if (busyRef.current) {
            return;
        }
    
        setActiveTab(tab);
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
                    disabled={busy}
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
                    onClick={() => changeTab("overview")}
                    disabled={busy}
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
                    onClick={() => changeTab("staff")}
                    disabled={busy}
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
                    onClick={() => changeTab("settings")}
                    disabled={busy}
                >
                    <span className="material-symbols-outlined">
                        settings
                    </span>

                    Settings
                </button>

            </nav>

            <div className="department-details-body">

                {activeTab === "overview" && (
                    <DepartmentOverview
                        department={department}
                        statistics={statistics}
                        showStatistics={showStatistics}
                    />
                )}

                {activeTab === "staff" && (
                    <DepartmentStaffMembers
                        departmentId={department.id}
                        statistics={statistics}
                        showStatistics={showStatistics}
                        canManageStaff={canManageStaff}
                        membershipVersion={membershipVersion}
                        onMembershipChanged={onMembershipChanged}
                        onBusyChange={handleBusyChange}
                    />
                )}

                {activeTab === "settings" && (
                    <DepartmentSettings
                        key={`${department.id}-${department.is_active}-${department.accepts_new_tasks}`}
                        department={department}
                        canManageStaff={canManageStaff}
                        canChangeDepartmentStatus={canChangeDepartmentStatus}
                        onSuccess={onSettingsSaved}
                        onBusyChange={handleBusyChange}
                    />
                )}

            </div>

        </dialog>
    );
}

export default DepartmentDetailsModal;
