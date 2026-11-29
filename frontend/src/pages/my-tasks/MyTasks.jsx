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
          <section
            className="my-tasks-stats"
            aria-label="Task statistics"
          >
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
              icon="error_outline"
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

          <section
            className="my-tasks-filters"
            aria-label="Task filters"
          >
            <div className="my-tasks-search">
              <span
                className="material-symbols-outlined"
                aria-hidden="true"
              >
                search
              </span>

              <input
                type="search"
                placeholder="Search by task name, case ID, or keyword..."
                aria-label="Search tasks"
                disabled
              />
            </div>

            <select aria-label="Sort tasks" disabled>
              <option>Sort: Deadline (Most Urgent First)</option>
            </select>

            <select aria-label="Filter by status" disabled>
              <option>All Active Tasks</option>
            </select>

            <button
              type="button"
              aria-label="Refresh tasks"
              disabled
            >
              <span
                className="material-symbols-outlined"
                aria-hidden="true"
              >
                refresh
              </span>
            </button>
          </section>

          <section
            className="my-tasks-list"
            aria-label="Assigned tasks"
          >
            <div className="my-tasks-queue">
              <span
                className="material-symbols-outlined"
                aria-hidden="true"
              >
                assignment
              </span>

              <h2>Task Queue Unavailable</h2>

              <p>
                Assigned tasks will appear here when task data
                becomes available.
              </p>
            </div>
          </section>

          <div className="my-tasks-pagination">
            <p>Task data unavailable</p>

            <div className="my-tasks-pagination-buttons">
              <button type="button" disabled>
                Previous
              </button>

              <button
                type="button"
                className="my-tasks-page-active"
                aria-current="page"
                disabled
              >
                1
              </button>

              <button type="button" disabled>
                Next
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}