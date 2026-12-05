function isTask(task) {
  return Number.isInteger(task?.id) &&
    typeof task.title === "string" && task.title.trim() !== "" &&
    typeof task.status === "string" && task.status.trim() !== "";
}

function validateList(items, isValid) {
  return Array.isArray(items) && items.every(isValid) ? items : null;
}

export async function getDashboardStats({ signal } = {}) {
  let response;
  try {
    response = await fetch("/api/analytics/dashboard/", {
      credentials: "include",
      signal,
    });
  } catch {
    throw new Error("Unable to reach the statistics service.");
  }

  if (response.status === 401) {
    throw new Error("Sign in to view statistics.");
  }

  if (response.status === 403) {
    const error = await response.json().catch(() => null);
    if (error?.detail === "Authentication credentials were not provided.") {
      throw new Error("Sign in to view statistics.");
    }
    throw new Error("You don’t have permission to view statistics.");
  }

  if (!response.ok) {
    throw new Error("Statistics unavailable.");
  }

  const data = await response.json().catch(() => null);
  const fields = [
    "active_cases",
    "pending_tasks",
    "completed_today",
    "blocked_or_overdue",
  ];

  if (!fields.every((field) => Number.isInteger(data?.[field]) && data[field] >= 0)) {
    throw new Error("Unexpected statistics response.");
  }

  return {
    ...data,
    attention_tasks: validateList(data.attention_tasks, (task) =>
      isTask(task) &&
      typeof task.case__priority === "string" && task.case__priority.trim() !== ""
    ),
    assigned_tasks: validateList(data.assigned_tasks, isTask),
    department_workload: validateList(data.department_workload, (department) =>
      Number.isInteger(department?.department_id) &&
      typeof department.name === "string" && department.name.trim() !== "" &&
      Number.isInteger(department.active_tasks) && department.active_tasks >= 0
    ),
  };
}

export async function getCasesOverview({ signal } = {}) {
  let response;
  try {
    response = await fetch("/api/analytics/cases-overview/", {
      credentials: "include",
      signal,
    });
  } catch {
    throw new Error("Unable to reach the statistics service.");
  }

  if (response.status === 401) {
    throw new Error("Sign in to view statistics.");
  }

  if (response.status === 403) {
    const error = await response.json().catch(() => null);
    if (error?.detail === "Authentication credentials were not provided.") {
      throw new Error("Sign in to view statistics.");
    }
    throw new Error("You don’t have permission to view statistics.");
  }

  if (!response.ok) {
    throw new Error("Statistics unavailable.");
  }

  const data = await response.json().catch(() => null);
  const fields = [
    "cases_created_today",
    "open_cases",
    "blocked_cases",
    "closed_cases",
  ];

  if (!fields.every((field) => Number.isInteger(data?.[field]) && data[field] >= 0)) {
    throw new Error("Unexpected statistics response.");
  }

  return data;
}

export async function getMyTasksOverview({ signal } = {}) {
  let response;
  try {
    response = await fetch("/api/analytics/my-tasks-overview/", {
      credentials: "include",
      signal,
    });
  } catch {
    throw new Error("Unable to reach the statistics service.");
  }

  if (response.status === 401) {
    throw new Error("Sign in to view statistics.");
  }

  if (response.status === 403) {
    const error = await response.json().catch(() => null);
    if (error?.detail === "Authentication credentials were not provided.") {
      throw new Error("Sign in to view statistics.");
    }
    throw new Error("You don’t have permission to view statistics.");
  }

  if (!response.ok) {
    throw new Error("Statistics unavailable.");
  }

  const data = await response.json().catch(() => null);
  const fields = [
    "due_today",
    "in_progress",
    "blocked_tasks",
    "completed_today",
  ];

  if (!fields.every((field) => Number.isInteger(data?.[field]) && data[field] >= 0)) {
    throw new Error("Unexpected statistics response.");
  }

  return data;
}
