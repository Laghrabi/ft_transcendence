import { useState, useRef } from "react";
import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";
import StatCard from "../../components/common/StatCard";
import "../../styles/Dashboard.css";
import "../../styles/MyTasks.css";

export default function MyTasks() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("loading");
  const [notificationRetry, setNotificationRetry] = useState(0);
  const [readStatus, setReadStatus] = useState({});

  const notificationButton = useRef(null);

  function retryNotifications() {
    setNotificationStatus("loading");
    setNotificationRetry((attempt) => attempt + 1);
  }

  // TODO: Get my tasks and statistics from the backend.
  // TODO: Connect filters and task actions when APIs are ready.

  return (
    <div className="cf-dashboard cf-my-tasks">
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

        <main className="cf-main my-tasks-main">

          <section className="my-tasks-hero">
            <div>
              <div className="my-tasks-eyebrow">
                <span className="material-symbols-outlined">
                  assignment_turned_in
                </span>
                Individual Workstream
              </div>

              <h1>My Operational Tasks</h1>

              <p>
                Personal assignment queue sorted by operational
                urgency and handoff deadlines.
              </p>
            </div>

            <div className="my-tasks-hero-actions">
              <div className="my-tasks-account">
                <span className="material-symbols-outlined">
                  person
                </span>

                <div>
                  <strong>My assignments</strong>
                  <small>Task data unavailable</small>
                </div>
              </div>

              <button
                type="button"
                className="cf-button cf-button-primary"
                disabled
              >
                <span className="material-symbols-outlined">
                  checklist
                </span>
                Batch Triage
              </button>
            </div>
          </section>

          <section className="my-tasks-stats">
            <StatCard
              label="DUE TODAY"
              icon="schedule"
              color="green"
              value="—"
              description="Tasks scheduled"
            />

            <StatCard
              label="URGENT / FAST TRACK"
              icon="priority_high"
              color="amber"
              value="—"
              description="Critical handoffs"
              warning
            />

            <StatCard
              label="IN PROGRESS"
              icon="autorenew"
              color="beige"
              value="—"
              description="Actively executing"
            />

            <StatCard
              label="BLOCKED"
              icon="pause_circle"
              color="amber"
              value="—"
              description="Dependency pause"
            />

            <StatCard
              label="RESOLVED TODAY"
              icon="task_alt"
              color="green"
              value="—"
              description="Handoffs finalized"
            />
          </section>

          <section className="my-tasks-cadence">
            <span className="material-symbols-outlined">
              swap_calls
            </span>

            <div>
              <h2>Dispatch Cadence</h2>
              <p>Average queue handoff turnaround unavailable.</p>
            </div>
          </section>

          <section
            className="my-tasks-filters"
            aria-label="Task filters"
          >
            <div className="my-tasks-search">
              <span className="material-symbols-outlined">
                search
              </span>

              <input
                type="search"
                placeholder="Filter by task name or case ID..."
                aria-label="Search tasks"
                disabled
              />
            </div>

            <select aria-label="Sort tasks" disabled>
              <option>Sort: Deadline</option>
            </select>

            <select aria-label="Filter by department" disabled>
              <option>All Departments</option>
            </select>

            <select aria-label="Filter by status" disabled>
              <option>All Active Tasks</option>
            </select>

            <button
              type="button"
              aria-label="Reset filters"
              disabled
            >
              <span className="material-symbols-outlined">
                restart_alt
              </span>
            </button>
          </section>

          <section
            className="my-tasks-queue"
            aria-label="Assigned tasks"
          >
            <span className="material-symbols-outlined">
              assignment
            </span>

            <h2>Task Queue Unavailable</h2>

            <p>
              Assigned tasks will appear here when task data
              becomes available.
            </p>
          </section>

          <div className="my-tasks-pagination">
            <p>Task data unavailable</p>

            <div>
              <button type="button" disabled>
                Previous
              </button>

              <button type="button" disabled>
                Next
              </button>
            </div>
          </div>

          <section className="my-tasks-safety">
            <span className="material-symbols-outlined">
              verified_user
            </span>

            <div>
              <h2>Operational Safety &amp; Protocol Notice</h2>

              <p>
                Never mark physical transfers ready without
                physical confirmation. Verify task requirements
                before marking a task as complete.
              </p>
            </div>
          </section>

        </main>
      </div>
    </div>
  );
}