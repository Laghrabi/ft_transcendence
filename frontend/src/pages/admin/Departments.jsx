import { useState, useRef, useEffect } from "react";
import { getDepartments } from "../../api/auth";

import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";

import "../../styles/Common.css";
import "../../styles/Dashboard.css";
import "../../styles/Departments.css";

function getInitials(name) {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join("");
}

function Departments() {
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showNotifications, setShowNotifications] = useState(false);

    const [notificationStatus, setNotificationStatus] =
        useState("loading");

    const [notificationRetry, setNotificationRetry] = useState(0);

    const [readStatus, setReadStatus] = useState({});

    const notificationButton = useRef(null);
    
    useEffect(() => {
        let ignore = false;

        async function loadDepartments() {
            try {
                const data = await getDepartments();

                if (!Array.isArray(data)) {
                    throw new Error("Invalid departments response.");
                }

                if (!ignore) {
                    setDepartments(data);
                }
            } catch (err) {
                if (!ignore) {
                    setError(err.message);
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        loadDepartments();

        return () => {
            ignore = true;
        };
    }, [refreshVersion]);

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filteredDepartments = departments.filter((department) => {
        const matchesSearch =
            department.name.toLowerCase().includes(normalizedQuery) ||
            (department.administrator?.name ?? "")
                .toLowerCase()
                .includes(normalizedQuery);

        const matchesStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && department.is_active) ||
            (statusFilter === "inactive" && !department.is_active);

        return matchesSearch && matchesStatus;
    });

    function refreshDepartments() {
        setLoading(true);
        setError(null);
        setRefreshVersion((previous) => previous + 1);
    }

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
                                    value={searchQuery}
                                    onChange={(event) => setSearchQuery(event.target.value)}
                                />

                            </div>

                            <select
                                className="departments-status-filter"
                                aria-label="Filter departments by status"
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value)}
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

                                    {loading && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="departments-table-message"
                                            >
                                                Loading departments...
                                            </td>
                                        </tr>
                                    )}

                                    {!loading && error && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="departments-table-message departments-error"
                                            >
                                                {error}

                                                <button
                                                    type="button"
                                                    onClick={refreshDepartments}
                                                >
                                                    Retry
                                                </button>
                                            </td>
                                        </tr>
                                    )}

                                    {!loading && !error && filteredDepartments.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="departments-table-message"
                                            >
                                                {departments.length === 0
                                                    ? "No departments found."
                                                    : "No matching departments."}
                                            </td>
                                        </tr>
                                    )}

                                    {!loading && !error && filteredDepartments.map((department) => (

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

                        {!loading && !error && (
                            <div className="departments-directory-footer">
                                Showing {filteredDepartments.length} of{" "}
                                {departments.length} departments
                            </div>
                        )}

                    </section>

                </main>

            </div>

        </div>
    );
}

export default Departments;