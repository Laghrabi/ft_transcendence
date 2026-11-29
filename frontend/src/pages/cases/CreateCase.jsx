import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";
import { getDepartments, getDepartmentMemberships } from "../../api/auth";
import "../../styles/Dashboard.css";
import "../../styles/CreateCase.css";

const workflowRoles = ["Doctor", "Nurse", "Administrator"];

export default function CreateCase() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("loading");
  const [notificationRetry, setNotificationRetry] = useState(0);
  const [readStatus, setReadStatus] = useState({});
  const notificationButton = useRef(null);
  const [caseTitle, setCaseTitle] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientIdCardNumber, setPatientIdCardNumber] = useState("");
  const [patientGender, setPatientGender] = useState("");

  const [profile, setProfile] = useState();
  const [taskDepartments, setTaskDepartments] = useState();
  const [memberships, setMemberships] = useState();
  const [taskDepartmentId, setTaskDepartmentId] = useState("");
  const [role, setRole] = useState("");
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
    (membership) => membership.is_active && membership.role_name === role
  ) ?? [];

  const selectedStaff = staffMembers.find(
    (membership) => String(membership.user) === staffId
  );
  const creatorName = profile?.name ?? (profile === null ? "Profile unavailable" : "Loading profile…");

  let leadDepartmentMessage = "No eligible lead department";
  if (profile === undefined) leadDepartmentMessage = "Loading lead department…";
  else if (profile === null) leadDepartmentMessage = "Lead department unavailable";
  else if (leadDepartments.length === 1) leadDepartmentMessage = leadDepartments[0].department_name;
  else if (leadDepartments.length > 1) leadDepartmentMessage = "Multiple eligible departments; lead department undetermined";

  let taskDepartmentMessage = "Select task department";
  if (taskDepartments === undefined) taskDepartmentMessage = "Loading task departments…";
  else if (taskDepartments === null) taskDepartmentMessage = "Task departments unavailable";
  else if (!taskDepartments.length) taskDepartmentMessage = "No departments accepting tasks";

  let staffMessage = "Select staff member";
  if (!taskDepartmentId || !role) staffMessage = "Select a task department and role";
  else if (memberships === undefined) staffMessage = "Loading staff members…";
  else if (memberships === null) staffMessage = "Staff members unavailable";
  else if (!staffMembers.length) staffMessage = "No active staff for this role";

  function changeTaskDepartment(event) {
    setTaskDepartmentId(event.target.value);
    setMemberships(undefined);
    setStaffId("");
  }

  function changeRole(event) {
    setRole(event.target.value);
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

              <div className="create-protocol">
                <span className="material-symbols-outlined">
                  health_and_safety
                </span>
                <div>
                  <span>Standard Care Protocol</span>
                  <small>v4.8</small>
                </div>
              </div>
            </div>
          </header>

          <form
            className="create-layout"
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="create-left">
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
                      value={patientName}
                      onChange={(event) => setPatientName(event.target.value)}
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
                      value={patientIdCardNumber}
                      onChange={(event) => setPatientIdCardNumber(event.target.value)}
                      required
                    />
                  </label>

                  <label className="create-field">
                    <span>
                      Gender <b>*</b>
                    </span>
                    <select
                      value={patientGender}
                      onChange={(event) => setPatientGender(event.target.value)}
                      required
                    >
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
                      value={caseTitle}
                      onChange={(event) => setCaseTitle(event.target.value)}
                      required
                    />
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
                      Assign To <b>*</b>
                    </span>
                    <select value={role} onChange={changeRole} required>
                      <option value="" disabled>
                        Select role
                      </option>
                      {workflowRoles.map((roleName) => (
                        <option key={roleName} value={roleName}>{roleName}</option>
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
                          {membership.user_name}
                        </option>
                      ))}
                    </select>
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
                      maxLength={500}
                      rows={4}
                    />
                    <small className="create-character-limit">
                      Maximum 500 characters
                    </small>
                  </label>
                </div>
              </section>

              <section className="create-section">
                <div className="create-section-heading">
                  <h2>
                    <span className="create-number">3</span>
                    Workflow Timeline
                  </h2>
                </div>

                <p className="create-description">
                  Additional tasks will be added here as the case progresses.
                </p>

                <div className="create-timeline">
                  <div className="create-timeline-number">1</div>

                  <div className="create-timeline-task">
                    <div className="create-timeline-icon">
                      <span className="material-symbols-outlined">
                        person
                      </span>
                    </div>

                    <div className="create-timeline-content">
                      <h3>Initial Task</h3>
                      <p>{selectedStaff?.user_name ?? "Staff member not selected"}</p>
                    </div>

                    <span className="create-pending">
                      Pending
                    </span>
                  </div>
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
            </div>

            <aside className="create-right">
              <section className="create-blueprint">
                <div className="create-section-heading">
                  <h2>
                    <span className="material-symbols-outlined">
                      account_tree
                    </span>
                    Execution Blueprint
                  </h2>

                  <span className="create-tag">
                    Manual Entry
                  </span>
                </div>

                <div className="create-blueprint-info">
                  <span className="material-symbols-outlined">
                    schema
                  </span>

                  <div>
                    <h3>1 initial task</h3>
                    <p>
                      You can add more tasks as the case progresses.
                    </p>
                  </div>
                </div>
              </section>

              <section className="create-preview">
                <h2 className="create-preview-title">
                  Case Preview
                </h2>

                <div className="create-preview-list">
                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        person
                      </span>
                    </div>

                    <div>
                      <h3>Patient</h3>
                      <p>{patientName.trim() || "Not entered"}</p>
                      <small>Patient ID Card Number: {patientIdCardNumber.trim() || "—"}</small>
                      <small>Gender: {patientGender || "—"}</small>
                    </div>
                  </div>

                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        description
                      </span>
                    </div>

                    <div>
                      <h3>Case Title</h3>
                      <p>{caseTitle.trim() || "Not entered"}</p>
                    </div>
                  </div>

                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        domain
                      </span>
                    </div>

                    <div>
                      <h3>Lead Department</h3>
                      <p aria-live="polite">{leadDepartmentMessage}</p>
                    </div>
                  </div>

                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        person
                      </span>
                    </div>

                    <div>
                      <h3>Created By</h3>
                      <p aria-live="polite">{creatorName}</p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="create-pdf-preview">
                <div className="create-pdf-heading">
                  <h2 className="create-preview-title">
                    PDF Preview
                  </h2>

                  <span className="create-preview-badge">
                    <span className="material-symbols-outlined">
                      visibility
                    </span>
                    Preview
                  </span>
                </div>

                <div className="create-pdf-paper">
                  <div className="create-pdf-brand">
                    <div className="create-pdf-logo">
                      <span className="material-symbols-outlined">
                        medical_services
                      </span>
                    </div>

                    <strong>CareFlow</strong>
                  </div>

                  <h3>Patient Case Summary</h3>

                  <div className="create-pdf-details">
                    <p>Case Title: {caseTitle.trim() || "—"}</p>
                    <p>Patient: {patientName.trim() || "—"}</p>
                    <p>Patient ID Card Number: {patientIdCardNumber.trim() || "—"}</p>
                    <p>Gender: {patientGender || "—"}</p>
                    <p>Created: —</p>
                    <p>Created By: {creatorName}</p>
                  </div>

                  <table className="create-pdf-table">
                    <thead>
                      <tr>
                        <th>Initial Task</th>
                        <th>Assigned To</th>
                      </tr>
                    </thead>

                    <tbody>
                      <tr>
                        <td>Not entered</td>
                        <td>
                          {selectedStaff?.user_name ?? "Not assigned"}
                          <small>Due: —</small>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </aside>
          </form>
        </main>
      </div>
    </div>
  );
}