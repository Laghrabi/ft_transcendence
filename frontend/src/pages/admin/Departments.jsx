import { useState, useRef } from "react";

import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";

import "../../styles/Common.css";
import "../../styles/Dashboard.css";
import "../../styles/Departments.css";

const temporaryDepartments = [
    {
        id: 1,
        name: "Emergency & Critical Care",
        administrator: {
            id: 1,
            name: "Marcus Vance",
            avatar: null,
        },
        is_active: true,
    },
    {
        id: 2,
        name: "General Surgery",
        administrator: {
            id: 2,
            name: "Sarah Chen",
            avatar: null,
        },
        is_active: true,
    },
    {
        id: 3,
        name: "Radiology",
        administrator: {
            id: 3,
            name: "Ahmed Rami",
            avatar: null,
        },
        is_active: false,
    },
];

function getInitials(name) {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join("");
}

function Departments() {
    const [showNotifications, setShowNotifications] = useState(false);

    const [notificationStatus, setNotificationStatus] =
        useState("loading");

    const [notificationRetry, setNotificationRetry] = useState(0);

    const [readStatus, setReadStatus] = useState({});

    const notificationButton = useRef(null);

    function retryNotifications() {
        setNotificationStatus("loading");
        setNotificationRetry((attempt) => attempt + 1);
    }

    return (
        <div className="cf-dashboard">

            <Sidebar />

            <div className="cf-page">

                <Topbar>
                    <Notifications
                        showNotifications={showNotifications}
                        setShowNotifications={setShowNotifications}
                        notificationButton={notificationButton}
                        notificationStatus={notificationStatus}
                        setNotificationStatus={setNotificationStatus}
                        notificationRetry={notificationRetry}
                        retryNotifications={retryNotifications}
                        readStatus={readStatus}
                        setReadStatus={setReadStatus}
                    />
                </Topbar>

                <main className="cf-main departments-page">

                    <section className="cf-hero departments-hero">

                        <div className="cf-hero-copy">
                            <h1>Departments Management</h1>

                            <p>
                                Manage hospital departments, department leads,
                                staff assignments, and organizational information.
                            </p>
                        </div>

                    </section>

                    <section className="departments-directory">

                        <div className="departments-directory-header">

                            <div className="departments-search">

                                <span className="material-symbols-outlined">
                                    search
                                </span>

                                <input
                                    type="search"
                                    placeholder="Search departments or leads..."
                                    aria-label="Search departments or department leads"
                                    disabled
                                />

                            </div>

                            <select
                                className="departments-status-filter"
                                aria-label="Filter departments by status"
                                disabled
                            >
                                <option value="all">All Departments</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>

                        </div>

                        <div className="departments-table-wrapper">

                            <table className="departments-table">

                                <thead>
                                    <tr>
                                        <th>Department</th>
                                        <th>Department Lead</th>
                                        <th>Staff Members</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {temporaryDepartments.map((department) => (

                                        <tr key={department.id}>

                                            <td>
                                                <div className="department-identity">

                                                    <div className="department-icon">
                                                        <span className="material-symbols-outlined">
                                                            domain
                                                        </span>
                                                    </div>

                                                    <span className="department-name">
                                                        {department.name}
                                                    </span>

                                                </div>
                                            </td>

                                            <td>
                                                <div className="department-lead">

                                                    <div className="department-lead-avatar">

                                                        {department.administrator?.avatar ? (
                                                            <img
                                                                src={department.administrator.avatar}
                                                                alt=""
                                                            />
                                                        ) : department.administrator?.name ? (
                                                            getInitials(
                                                                department.administrator.name
                                                            )
                                                        ) : (
                                                            <span className="material-symbols-outlined">
                                                                person
                                                            </span>
                                                        )}

                                                    </div>

                                                    <span>
                                                        {department.administrator?.name
                                                            ?? "Not assigned"}
                                                    </span>

                                                </div>
                                            </td>

                                            <td>
                                                <span className="department-staff-count">
                                                    —
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={
                                                        department.is_active
                                                            ? "department-status department-active"
                                                            : "department-status department-inactive"
                                                    }
                                                >
                                                    <span className="department-status-dot" />

                                                    {department.is_active
                                                        ? "Active"
                                                        : "Inactive"}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="department-actions">

                                                    <button
                                                        type="button"
                                                        className="department-action-trigger"
                                                        aria-label={`Actions for ${department.name}`}
                                                        disabled
                                                    >
                                                        <span className="material-symbols-outlined">
                                                            more_vert
                                                        </span>
                                                    </button>

                                                </div>
                                            </td>

                                        </tr>

                                    ))}

                                </tbody>

                            </table>

                        </div>

                        <div className="departments-directory-footer">
                            Showing {temporaryDepartments.length} departments
                        </div>

                    </section>

                </main>

            </div>

        </div>
    );
}

export default Departments;