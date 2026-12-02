import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";
import { getDepartments, getDepartmentMemberships } from "../../api/auth";
import "../../styles/Dashboard.css";
import "../../styles/CreateCase.css";

const workflowRoles = ["Doctor", "Nurse", "Administrator"];

const casePriorities = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export default function CreateCase() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("loading");
  const [notificationRetry, setNotificationRetry] = useState(0);
  const [readStatus, setReadStatus] = useState({});
  const notificationButton = useRef(null);
  const [profile, setProfile] = useState();
  const [taskDepartments, setTaskDepartments] = useState();
  const [memberships, setMemberships] = useState();
  const [taskDepartmentId, setTaskDepartmentId] = useState("");
  const [staffId, setStaffId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTaskDepartments() {
      try {
        const departments = await getDepartments();
        const eligibleDepartments = departments.filter(
          (department) => department.is_active && department.accepts_new_tasks
        );

        if (active) setTaskDepartments(eligibleDepartments);
      } catch {
        if (active) setTaskDepartments(null);
      }
    }

    loadTaskDepartments();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!taskDepartmentId) return;

    let active = true;

    async function loadMemberships() {
      try {
        const members = await getDepartmentMemberships(taskDepartmentId);
        if (!Array.isArray(members)) throw new Error("Invalid membership list");

        if (active) setMemberships(members);
      } catch {
        if (active) setMemberships(null);
      }
    }

    loadMemberships();
    return () => {
      active = false;
    };
  }, [taskDepartmentId]);

  const leadDepartments = profile?.department_memberships?.filter(
    (membership) => membership.department_is_active && workflowRoles.includes(membership.role_name)
  ) ?? [];
  const staffMembers = memberships?.filter(
    (membership) => membership.is_active && workflowRoles.includes(membership.role_name)
  ) ?? [];

  let taskDepartmentMessage = "Select task department";
  if (taskDepartments === undefined) taskDepartmentMessage = "Loading task departments…";
  else if (taskDepartments === null) taskDepartmentMessage = "Task departments unavailable";
  else if (!taskDepartments.length) taskDepartmentMessage = "No departments accepting tasks";

  let staffMessage = "Select staff member";
  if (!taskDepartmentId) staffMessage = "Select a task department first";
  else if (memberships === undefined) staffMessage = "Loading staff members…";
  else if (memberships === null) staffMessage = "Staff members unavailable";
  else if (!staffMembers.length) staffMessage = "No eligible staff in this department";

  function changeTaskDepartment(event) {
    setTaskDepartmentId(event.target.value);
    setMemberships(undefined);
    setStaffId("");
  }

  function retryNotifications() {
    setNotificationStatus("loading");
    setNotificationRetry((attempt) => attempt + 1);
  }

  return (
    <div className="cf-dashboard cf-create-case">
      <Sidebar />

      <div className="cf-page">
        <Topbar onProfileLoaded={setProfile}>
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

        <main className="cf-main create-main">
          <header className="create-header">
            <nav className="create-breadcrumb">
              <Link to="/cases">
                <span className="material-symbols-outlined">
                  folder_managed
                </span>
                Cases
              </Link>
              <span>/</span>
              <span>Create New Case</span>
            </nav>

            <h1>Initiate Operational Case</h1>

            <div className="create-header-bottom">
              <p>
                Create a new case manually by entering the initial
                information and assigning the first task.
              </p>
            </div>
          </header>

          <form
            className="create-layout"
            onSubmit={(event) => event.preventDefault()}
          >
            <section className="create-section">
              <div className="create-section-heading">
                <h2>
                  <span className="create-number">1</span>
                  Case Information
                </h2>
              </div>

              <p className="create-description">
                Enter the patient and case details.
              </p>

              <div className="create-fields">
                <label className="create-field">
                  <span>
                    Patient Full Name <b>*</b>
                  </span>
                  <input
                    type="text"
                    placeholder="Enter patient full name"
                    name="patient_full_name"
                    required
                  />
                </label>

                <label className="create-field">
                  <span>
                    Patient ID Card Number <b>*</b>
                  </span>
                  <input
                    type="text"
                    placeholder="Enter patient ID card number"
                    name="cni"
                    required
                  />
                </label>

                <label className="create-field">
                  <span>
                    Gender <b>*</b>
                  </span>
                  <select name="gender" defaultValue="" required>
                    <option value="" disabled>
                      Select gender
                    </option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </label>

                <label className="create-field">
                  <span>
                    Case Title <b>*</b>
                  </span>
                  <input
                    type="text"
                    name="title"
                    placeholder="Enter case title"
                    maxLength={200}
                    required
                  />
                </label>

                <label className="create-field create-full-width">
                  <span>
                    Priority <b>*</b>
                  </span>
                  <select
                    name="priority"
                    defaultValue="medium"
                    required
                  >
                    {Object.entries(casePriorities).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section className="create-section">
              <div className="create-section-heading">
                <h2>
                  <span className="create-number">2</span>
                  Create First Task
                </h2>
              </div>

              <p className="create-description">
                Assign the first task to the appropriate staff member.
                Additional tasks can be added later.
              </p>

              <div className="create-fields">
                <label className="create-field">
                  <span>
                    Task Title <b>*</b>
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Initial Assessment"
                    maxLength={200}
                    required
                  />
                </label>

                <label className="create-field">
                  <span>
                    Task Department <b>*</b>
                  </span>
                  <select
                    name="assigned_department"
                    value={taskDepartmentId}
                    onChange={changeTaskDepartment}
                    required
                    disabled={!taskDepartments?.length}
                  >
                    <option value="" disabled>{taskDepartmentMessage}</option>
                    {taskDepartments?.map((department) => (
                      <option key={department.id} value={department.id}>{department.name}</option>
                    ))}
                  </select>
                </label>

                <label className="create-field create-full-width">
                  <span>
                    Select Staff Member <b>*</b>
                  </span>
                  <select
                    name="current_assignee"
                    value={staffId}
                    onChange={(event) => setStaffId(event.target.value)}
                    required
                    disabled={!staffMembers.length}
                  >
                    <option value="" disabled>{staffMessage}</option>
                    {staffMembers.map((membership) => (
                      <option key={membership.user} value={membership.user}>
                        {membership.user_name} · {membership.role_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="create-field">
                  <span>
                    Expected Completion <b>*</b>
                  </span>
                  <input type="datetime-local" required />
                </label>

                <label className="create-field create-full-width">
                  <span>Task Instructions</span>
                  <textarea
                    placeholder="Enter instructions for the assigned staff member..."
                    rows={4}
                  />
                </label>
              </div>
            </section>

            <div className="create-actions">
              <Link className="create-cancel" to="/cases">
                Cancel
              </Link>

              <button
                className="create-submit"
                type="submit"
                disabled
              >
                Create & Launch Case
                <span className="material-symbols-outlined">
                  arrow_forward
                </span>
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
