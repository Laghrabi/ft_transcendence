import { useState, useRef, useEffect } from "react";
import {
    getDepartments,
    getCurrentUser
} from "../../api/auth";
import {
    getDepartmentsAnalytics,
    getDepartmentAnalytics,
} from "../../api/analytics";
import { getStaffMembers } from "../../api/users";
import { getDepartmentDetails } from "../../api/departments";
import StatCard from "../../components/common/StatCard";
import CreateDepartmentModal from
    "../../components/departments/CreateDepartmentModal";
import DepartmentDetailsModal from
    "../../components/departments/DepartmentDetailsModal";
import EditDepartmentModal from
    "../../components/departments/EditDepartmentModal";
import TransferDepartmentAdministratorModal from
    "../../components/departments/TransferDepartmentAdministratorModal";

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

function hasAdministratorAccess(user) {
    return (
        user?.is_active === true &&
        (
            user.is_superuser === true ||
            user.is_department_admin === true
        )
    );
}

function canManageDepartment(user, department) {
    if (!user?.is_active || !department.is_active) {
        return false;
    }

    if (user.is_superuser === true) {
        return true;
    }

    return user.department_memberships?.some(
        (membership) =>
            membership.department_id === department.id &&
            membership.role_name === "Administrator" &&
            membership.department_is_active === true
    ) === true;
}

function canViewDepartmentStats(user, department) {
    if (!user?.is_active) {
        return false;
    }

    if (hasAdministratorAccess(user)) {
        return true;
    }

    return department.is_active === true &&
        user.department_memberships?.some(
            (membership) =>
                membership.department_id === department.id &&
                membership.department_is_active === true &&
                ["Doctor", "Nurse"].includes(membership.role_name)
        ) === true;
}

function canEditDepartment(user, department) {
    return (
        user?.is_active === true &&
        user?.is_superuser === true &&
        department?.is_active === true
    );
}

function Departments() {
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [currentUser, setCurrentUser] = useState(null);
    const [openMenuId, setOpenMenuId] = useState(null);
    const [summary, setSummary] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(true);
    const [summaryError, setSummaryError] = useState(null);
    const [departmentStats, setDepartmentStats] = useState({});

    const [departmentStatsError, setDepartmentStatsError] =
    useState(false);

    const [isCreateModalOpen, setIsCreateModalOpen] =
    useState(false);

    const [eligibleLeads, setEligibleLeads] = useState([]);

    const [createLoading, setCreateLoading] = useState(false);

    const [createError, setCreateError] = useState(null);
    const [successMessage, setSuccessMessage] = useState("");

    const createRequest = useRef(null);

    const [detailsModal, setDetailsModal] = useState(null);

    const [detailsLoadingId, setDetailsLoadingId] = useState(null);

    const [detailsError, setDetailsError] = useState(null);

    const detailsRequest = useRef(null);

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
                const [user, data] = await Promise.all([
                    getCurrentUser(),
                    getDepartments(),
                ]);

                if (!Array.isArray(data)) {
                    throw new Error("Invalid departments response.");
                }

                if (!ignore) {
                    setCurrentUser(user);
                    setDepartments(data);

                    setDetailsModal((previous) => {
                        if (
                            previous === null ||
                            previous.mode !== "view"
                        ) {
                            return previous;
                        }

                        const updatedDepartment = data.find(
                            (department) =>
                                department.id === previous.department.id
                        );

                        if (!updatedDepartment) {
                            return null;
                        }

                        return {
                            ...previous,
                            department: updatedDepartment,
                        };
                    });
                }
            } catch (err) {
                if (!ignore) {
                    setError(
                        err.message || "Failed to retrieve departments."
                    );

                    setSummaryLoading(false);

                    setSummaryError(
                        "Unable to refresh department statistics."
                    );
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

    useEffect(() => {
        if (loading || error ||
            !hasAdministratorAccess(currentUser)
        ) {
            return;
        }

        let ignore = false;

        async function loadSummary() {
            try {
                const data = await getDepartmentsAnalytics();

                if (data === null) {
                    throw new Error(
                        "You do not have permission to view hospital department statistics."
                    );
                }

                if (!ignore) {
                    setSummary(data);
                }
            } catch (err) {
                if (!ignore) {
                    setSummaryError(err.message);
                }
            } finally {
                if (!ignore) {
                    setSummaryLoading(false);
                }
            }
        }

        loadSummary();

        return () => {
            ignore = true;
        };
    }, [currentUser, loading, error]);

    useEffect(() => {
        if (loading || error || !currentUser) {
            return;
        }

        let ignore = false;

        const authorizedDepartments = departments.filter(
            (department) =>
                canViewDepartmentStats(currentUser, department)
        );

        async function loadDepartmentStats(departmentId) {
            try {
                const data = await getDepartmentAnalytics(departmentId);

                if (data === null) {
                    throw new Error(
                        "You do not have permission to view this department's statistics."
                    );
                }

                if (!ignore) {
                    setDepartmentStats((previous) => ({
                        ...previous,
                        [departmentId]: data,
                    }));
                }
            } catch {
                if (!ignore) {
                    setDepartmentStatsError(true);
                }
            }
        }

        let index = 0;

        while (index < authorizedDepartments.length) {
            loadDepartmentStats(
                authorizedDepartments[index].id
            );

            index++;
        }

        return () => {
            ignore = true;
        };
    }, [currentUser, departments, loading, error]);

    useEffect(() => {
        if (openMenuId === null) {
            return;
        }

        function handleOutsideClick(event) {
            if (
                event.target instanceof Element &&
                !event.target.closest(".department-actions")
            ) {
                setOpenMenuId(null);
            }
        }

        function handleEscape(event) {
            if (event.key === "Escape") {
                setOpenMenuId(null);

                document
                    .getElementById(`department-action-${openMenuId}`)
                    ?.focus();
            }
        }

        document.addEventListener("pointerdown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener(
                "pointerdown",
                handleOutsideClick
            );

            document.removeEventListener(
                "keydown",
                handleEscape
            );
        };
    }, [openMenuId]);

    useEffect(() => {
        return () => {
            createRequest.current = null;
            detailsRequest.current = null;
        };
    }, []);

    const isSuperuser =
        currentUser?.is_active === true &&
        currentUser.is_superuser === true;

    const canCreateDepartment =
        hasAdministratorAccess(currentUser);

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

    function toggleMenu(departmentId) {
        setOpenMenuId((previousId) =>
            previousId === departmentId
                ? null
                : departmentId
        );
    }

    async function openCreateModal() {
        if (
            !canCreateDepartment ||
            createRequest.current !== null ||
            detailsRequest.current !== null ||
            detailsModal !== null
        ) {
            return;
        }

        const request = {};
        createRequest.current = request;

        setOpenMenuId(null);
        setCreateLoading(true);
        setCreateError(null);
        setSuccessMessage("");

        try {
            const staffMembers = await getStaffMembers();

            if (!Array.isArray(staffMembers)) {
                throw new Error("Invalid staff members response.");
            }

            const eligibleStaff = staffMembers.filter(
                (staff) =>
                    staff.is_active === true &&
                    staff.can_be_department_admin === true
            );

            if (createRequest.current !== request) {
                return;
            }

            setEligibleLeads(eligibleStaff);
            setIsCreateModalOpen(true);

        } catch (err) {
            if (createRequest.current === request) {
                setCreateError(err.message);
            }
        } finally {
            if (createRequest.current === request) {
                createRequest.current = null;
                setCreateLoading(false);
            }
        }
    }

    function closeCreateModal() {
        setIsCreateModalOpen(false);
        setEligibleLeads([]);

        document
            .getElementById("departments-create-trigger")
            ?.focus();
    }

    function handleCreateSuccess(message) {
        setSuccessMessage(message);
        refreshDepartments();
    }

    async function openDetailsModal(
        departmentId,
        initialTab = "overview",
        mode = "view"
    ) {
        if (
            detailsRequest.current !== null ||
            createRequest.current !== null ||
            isCreateModalOpen ||
            detailsModal !== null
        ) {
            return;
        }

        if (
            mode === "edit" &&
            (
                currentUser?.is_active !== true ||
                currentUser?.is_superuser !== true
            )
        ) {
            return;
        }

        if (
            mode === "transfer" &&
            !hasAdministratorAccess(currentUser)
        ) {
            return;
        }

        const request = { departmentId };

        detailsRequest.current = request;

        setOpenMenuId(null);
        setDetailsLoadingId(departmentId);
        setDetailsError(null);
        setSuccessMessage("");

        try {
            const department = await getDepartmentDetails(
                departmentId
            );

            if (detailsRequest.current !== request) {
                return;
            }

            if (
                mode === "edit" &&
                !canEditDepartment(currentUser, department)
            ) {
                throw new Error(
                    "You cannot edit this department."
                );
            }

            if (
                mode === "transfer" &&
                !canManageDepartment(currentUser, department)
            ) {
                throw new Error(
                    "You cannot transfer administration of this department."
                );
            }

            setDetailsModal({
                department,
                initialTab,
                mode,
            });

        } catch (err) {
            if (detailsRequest.current === request) {
                setDetailsError(
                    err.message ||
                    "Failed to retrieve department details."
                );
            }

        } finally {
            if (detailsRequest.current === request) {
                detailsRequest.current = null;
                setDetailsLoadingId(null);
            }
        }
    }

    function closeDetailsModal() {
        const departmentId = detailsModal?.department.id;

        setDetailsModal(null);

        document
            .getElementById(`department-action-${departmentId}`)
            ?.focus();
    }

    function handleEditSuccess(message) {
        setSuccessMessage(message);
        refreshDepartments();
    }

    function handleMembershipChanged(message) {
        setSuccessMessage(message);

        setLoading(true);
        setError(null);

        setSummary(null);
        setSummaryLoading(true);
        setSummaryError(null);

        setDepartmentStats({});
        setDepartmentStatsError(false);

        setRefreshVersion((previous) => previous + 1);
    }

    function refreshDepartments() {
        setLoading(true);
        setError(null);
        setOpenMenuId(null);
        setCurrentUser(null);

        createRequest.current = null;
        setCreateLoading(false);
        setCreateError(null);
        setIsCreateModalOpen(false);
        setEligibleLeads([]);

        detailsRequest.current = null;
        setDetailsModal(null);
        setDetailsLoadingId(null);
        setDetailsError(null);

        setSummary(null);
        setSummaryLoading(true);
        setSummaryError(null);

        setDepartmentStats({});
        setDepartmentStatsError(false);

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

                        {canCreateDepartment && (
                            <button
                                type="button"
                                id="departments-create-trigger"
                                className="departments-create-button"
                                onClick={openCreateModal}
                                disabled={createLoading || detailsLoadingId !== null}
                            >
                                <span className="material-symbols-outlined">
                                    {createLoading
                                        ? "hourglass_empty"
                                        : "add_circle"}
                                </span>

                                {createLoading
                                    ? "Loading..."
                                    : "Create Department"}
                            </button>
                        )}

                    </section>

                    {canCreateDepartment &&
                        (summaryLoading || summaryError || summary) && (

                        <section className="cf-stats departments-stats">

                            <StatCard
                                label="TOTAL DEPARTMENTS"
                                icon="domain"
                                color="green"
                                value={summary?.total_departments ?? "—"}
                                description={
                                    summaryLoading
                                        ? "Loading statistics..."
                                        : summaryError
                                            ? "Data unavailable"
                                            : "Registered departments"
                                }
                            />

                            <StatCard
                                label="ACTIVE DEPARTMENTS"
                                icon="verified_user"
                                color="green"
                                value={summary?.active_departments ?? "—"}
                                description={
                                    summary
                                        ? `${summary.active_percentage}% of departments active`
                                        : summaryLoading
                                            ? "Loading statistics..."
                                            : "Data unavailable"
                                }
                            />

                            <StatCard
                                label="UNASSIGNED STAFF"
                                icon="groups"
                                color="amber"
                                value={summary?.unassigned_staff ?? "—"}
                                description={
                                    summaryLoading
                                        ? "Loading statistics..."
                                        : summaryError
                                            ? "Data unavailable"
                                            : "Awaiting department assignment"
                                }
                            />

                        </section>
                    )}

                    {canCreateDepartment && summaryError && (
                        <div className="departments-analytics-error" role="alert">

                            {summaryError}

                            <button
                                type="button"
                                onClick={refreshDepartments}
                            >
                                Retry
                            </button>

                        </div>
                    )}

                    {departmentStatsError && (
                        <div className="departments-analytics-error" role="alert">

                            Some department statistics are unavailable.

                            <button
                                type="button"
                                onClick={refreshDepartments}
                            >
                                Retry
                            </button>

                        </div>
                    )}

                    {successMessage && (
                        <div className="departments-success-message" role="status">

                            <span className="material-symbols-outlined">
                                check_circle
                            </span>

                            <span>{successMessage}</span>

                            <button
                                type="button"
                                aria-label="Dismiss success message"
                                onClick={() => setSuccessMessage("")}
                            >
                                <span className="material-symbols-outlined">
                                    close
                                </span>
                            </button>

                        </div>
                    )}

                    {createError && (
                        <div
                            className="departments-analytics-error"
                            role="alert"
                        >
                            {createError}

                            <button
                                type="button"
                                onClick={openCreateModal}
                                disabled={createLoading}
                            >
                                Retry
                            </button>

                            <button
                                type="button"
                                onClick={() => setCreateError(null)}
                            >
                                Dismiss
                            </button>

                        </div>
                    )}

                    {detailsError && (
                        <div className="departments-analytics-error" role="alert">

                            {detailsError}

                            <button
                                type="button"
                                onClick={() => setDetailsError(null)}
                            >
                                Dismiss
                            </button>

                        </div>
                    )}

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
                                    onChange={(event) => {
                                        setSearchQuery(event.target.value);
                                        setOpenMenuId(null);
                                    }}
                                />

                            </div>

                            <select
                                className="departments-status-filter"
                                aria-label="Filter departments by status"
                                value={statusFilter}
                                onChange={(event) => {
                                    setStatusFilter(event.target.value);
                                    setOpenMenuId(null);
                                }}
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
                                                    {departmentStats[department.id]?.assigned_staff ?? "—"}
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
                                                        id={`department-action-${department.id}`}
                                                        className="department-action-trigger"
                                                        aria-label={
                                                            detailsLoadingId === department.id
                                                                ? `Loading details for ${department.name}`
                                                                : `Actions for ${department.name}`
                                                        }
                                                        aria-expanded={openMenuId === department.id}
                                                        disabled={detailsLoadingId !== null || createLoading}
                                                        onClick={() => toggleMenu(department.id)}
                                                    >
                                                        <span className="material-symbols-outlined">
                                                            {detailsLoadingId === department.id
                                                                ? "hourglass_empty"
                                                                : "more_vert"}
                                                        </span>
                                                    </button>

                                                    {openMenuId === department.id && (
                                                        <div className="department-action-menu">

                                                            <button
                                                                type="button"
                                                                className="department-action-option"
                                                                onClick={() => openDetailsModal(department.id)}
                                                            >
                                                                <span className="material-symbols-outlined">
                                                                    visibility
                                                                </span>

                                                                View Details
                                                            </button>

                                                            {canEditDepartment(currentUser, department) && (
                                                                <button
                                                                    type="button"
                                                                    className="department-action-option"
                                                                    onClick={() =>
                                                                        openDetailsModal(
                                                                            department.id,
                                                                            "overview",
                                                                            "edit"
                                                                        )
                                                                    }
                                                                >
                                                                    <span className="material-symbols-outlined">
                                                                        edit
                                                                    </span>

                                                                    Edit Department
                                                                </button>
                                                            )}

                                                            {canManageDepartment(currentUser, department) && (
                                                                <button
                                                                    type="button"
                                                                    className="department-action-option"
                                                                    onClick={() =>
                                                                        openDetailsModal(
                                                                            department.id,
                                                                            "staff",
                                                                            "view"
                                                                        )
                                                                    }
                                                                >
                                                                    <span className="material-symbols-outlined">
                                                                        group
                                                                    </span>

                                                                    Manage Staff
                                                                </button>
                                                            )}

                                                            {canManageDepartment(currentUser, department) && (
                                                                <button
                                                                    type="button"
                                                                    className="department-action-option"
                                                                    onClick={() =>
                                                                        openDetailsModal(
                                                                            department.id,
                                                                            "overview",
                                                                            "transfer"
                                                                        )
                                                                    }
                                                                >
                                                                    <span className="material-symbols-outlined">
                                                                        manage_accounts
                                                                    </span>

                                                                    Transfer Administration
                                                                </button>
                                                            )}

                                                            {isSuperuser && (
                                                                <button
                                                                    type="button"
                                                                    className={
                                                                        department.is_active
                                                                            ? "department-action-option department-action-danger"
                                                                            : "department-action-option department-action-success"
                                                                    }
                                                                    onClick={() =>
                                                                        openDetailsModal(
                                                                            department.id,
                                                                            "settings",
                                                                            "view"
                                                                        )
                                                                    }
                                                                >
                                                                    <span className="material-symbols-outlined">
                                                                        {department.is_active
                                                                            ? "block"
                                                                            : "check_circle"}
                                                                    </span>

                                                                    {department.is_active
                                                                        ? "Deactivate Department"
                                                                        : "Activate Department"}
                                                                </button>
                                                            )}

                                                        </div>
                                                    )}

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

            {isCreateModalOpen && canCreateDepartment && (
                <CreateDepartmentModal
                    eligibleLeads={eligibleLeads}
                    onClose={closeCreateModal}
                    onSuccess={handleCreateSuccess}
                />
            )}

            {detailsModal !== null &&
                detailsModal.mode === "view" && (

                <DepartmentDetailsModal
                    key={detailsModal.department.id}
                    department={detailsModal.department}
                    statistics={
                        departmentStats[detailsModal.department.id]
                    }
                    showStatistics={
                        canViewDepartmentStats(
                            currentUser,
                            detailsModal.department
                        )
                    }
                    canManageStaff={
                        canManageDepartment(
                            currentUser,
                            detailsModal.department
                        )
                    }
                    canChangeDepartmentStatus={isSuperuser}
                    onSettingsSaved={handleEditSuccess}
                    membershipVersion={refreshVersion}
                    onMembershipChanged={handleMembershipChanged}
                    initialTab={detailsModal.initialTab}
                    onClose={closeDetailsModal}
                />
            )}

            {detailsModal !== null &&
                detailsModal.mode === "edit" &&
                canEditDepartment(
                    currentUser,
                    detailsModal.department
                ) && (

                <EditDepartmentModal
                    key={detailsModal.department.id}
                    department={detailsModal.department}
                    onClose={closeDetailsModal}
                    onSuccess={handleEditSuccess}
                />
            )}

            {detailsModal !== null &&
                detailsModal.mode === "transfer" &&
                canManageDepartment(
                    currentUser,
                    detailsModal.department
                ) && (

                <TransferDepartmentAdministratorModal
                    key={detailsModal.department.id}
                    department={detailsModal.department}
                    onClose={closeDetailsModal}
                    onSuccess={handleEditSuccess}
                />
            )}

        </div>
    );
}

export default Departments;