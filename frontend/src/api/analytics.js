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

  return data;
}
