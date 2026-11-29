import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";
import "../../styles/Dashboard.css";
import "../../styles/CreateCase.css";

export default function CreateCase() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("loading");
  const [notificationRetry, setNotificationRetry] = useState(0);
  const [readStatus, setReadStatus] = useState({});
  const notificationButton = useRef(null);

  const [priority, setPriority] = useState("Medium");

  function retryNotifications() {
    setNotificationStatus("loading");
    setNotificationRetry((attempt) => attempt + 1);
  }

  return (
    <div className="cf-dashboard cf-create-case">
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
                  Enter the basic information about the patient
                  and the reason for this case.
                </p>

                <div className="create-fields">
                  <label className="create-field">
                    <span>
                      Patient Full Name <b>*</b>
                    </span>
                    <input
                      type="text"
                      placeholder="Enter patient full name"
                      required
                    />
                  </label>

                  <label className="create-field">
                    <span>
                      Date of Birth <b>*</b>
                    </span>
                    <input type="date" required />
                  </label>

                  <label className="create-field">
                    <span>
                      Patient ID (Hospital MRN) <b>*</b>
                    </span>
                    <input
                      type="text"
                      placeholder="Enter hospital MRN"
                      required
                    />
                  </label>

                  <label className="create-field">
                    <span>
                      Gender <b>*</b>
                    </span>
                    <select defaultValue="" required>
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
                      Reason for Visit / Case Type <b>*</b>
                    </span>
                    <select defaultValue="" required>
                      <option value="" disabled>
                        Select case type
                      </option>
                      <option>Emergency Admission</option>
                      <option>Elective Admission</option>
                      <option>Patient Transfer</option>
                      <option>Imaging Request</option>
                      <option>Pharmacy Request</option>
                      <option>Discharge</option>
                      <option>Other</option>
                    </select>
                  </label>

                  <label className="create-field">
                    <span>
                      Priority <b>*</b>
                    </span>
                    <select
                      value={priority}
                      onChange={(event) =>
                        setPriority(event.target.value)
                      }
                    >
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                      <option>Urgent</option>
                    </select>
                  </label>

                  <label className="create-field create-full-width">
                    <span>
                      Initial Notes <b>*</b>
                    </span>
                    <textarea
                      placeholder="Enter initial case notes..."
                      maxLength={500}
                      rows={4}
                      required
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
                    <select defaultValue="" required>
                      <option value="" disabled>
                        Select role
                      </option>
                      <option>Doctor</option>
                      <option>Nurse</option>
                      <option>Pharmacist</option>
                      <option>Operational Staff</option>
                    </select>
                  </label>

                  <label className="create-field create-full-width">
                    <span>
                      Select Staff Member <b>*</b>
                    </span>
                    <select disabled>
                      <option>Select staff member</option>
                    </select>
                  </label>

                  <div className="create-task-fields create-full-width">
                    <label className="create-field">
                      <span>
                        Department <b>*</b>
                      </span>
                      <select disabled>
                        <option>Select department</option>
                      </select>
                    </label>

                    <label className="create-field">
                      <span>
                        Priority <b>*</b>
                      </span>
                      <select defaultValue="Medium">
                        <option>Low</option>
                        <option>Medium</option>
                        <option>High</option>
                        <option>Urgent</option>
                      </select>
                    </label>

                    <label className="create-field">
                      <span>
                        Expected Completion <b>*</b>
                      </span>
                      <input type="datetime-local" required />
                    </label>
                  </div>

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
                      <p>Staff member not selected</p>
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
                  className="create-pdf-button"
                  type="button"
                  disabled
                >
                  <span className="material-symbols-outlined">
                    description
                  </span>
                  Generate PDF
                </button>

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
                      <p>Not entered</p>
                      <small>MRN — Gender — Age</small>
                    </div>
                  </div>

                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        folder_managed
                      </span>
                    </div>

                    <div>
                      <h3>Case Type</h3>
                      <p>Not selected</p>
                    </div>
                  </div>

                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        flag
                      </span>
                    </div>

                    <div>
                      <h3>Priority</h3>

                      <p className="create-preview-priority">
                        <span
                          className={`priority-dot ${priority.toLowerCase()}`}
                        ></span>
                        {priority}
                      </p>
                    </div>
                  </div>

                  <div className="create-preview-item">
                    <div className="create-preview-icon">
                      <span className="material-symbols-outlined">
                        domain
                      </span>
                    </div>

                    <div>
                      <h3>Department</h3>
                      <p>Not selected</p>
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
                      <p>Current user</p>
                      <small>Creation date</small>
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
                    <p>Patient: —</p>
                    <p>MRN: —</p>
                    <p>Case Type: —</p>
                    <p>Priority: {priority}</p>
                    <p>Created: —</p>
                    <p>Created By: —</p>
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
                          Not assigned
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