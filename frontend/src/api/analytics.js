export async function getStaffAnalytics() {
    const response = await fetch("/api/analytics/staff/", {
        method: "GET",
        credentials: "include",
    });

    if (response.status === 403) {
        return null;
    }

    if (!response.ok) {
        throw new Error(
            `Failed to retrieve staff analytics (${response.status}).`
        );
    }

    const data = await response.json();

    if (
        !Number.isInteger(data.active_approved_staff) ||
        data.active_approved_staff < 0
    ) {
        throw new Error("Invalid staff analytics response.");
    }

    return data;
}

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

async function fetchDepartmentAnalytics(endpoint) {
    const response = await fetch(endpoint, {
        method: "GET",
        credentials: "include",
    });

    if (response.status === 403) {
        return null;
    }

    if (!response.ok) {
        throw new Error(
            `Failed to retrieve department analytics (${response.status}).`
        );
    }

    return response.json();
}

export async function getDepartmentsAnalytics() {
    const data = await fetchDepartmentAnalytics(
        "/api/analytics/departments/"
    );

    if (data === null) {
        return null;
    }

    if (
        !Number.isInteger(data.total_departments) ||
        data.total_departments < 0 ||
        !Number.isInteger(data.active_departments) ||
        data.active_departments < 0 ||
        !Number.isFinite(data.active_percentage) ||
        data.active_percentage < 0 ||
        data.active_percentage > 100 ||
        !Number.isInteger(data.unassigned_staff) ||
        data.unassigned_staff < 0
    ) {
        throw new Error("Invalid departments analytics response.");
    }

    return data;
}

export async function getDepartmentAnalytics(departmentId) {
    const data = await fetchDepartmentAnalytics(
        `/api/analytics/departments/${departmentId}/`
    );

    if (data === null) {
        return null;
    }

    if (
        data.department_id !== departmentId ||
        !Number.isInteger(data.assigned_staff) ||
        data.assigned_staff < 0 ||
        !Number.isInteger(data.active_tasks) ||
        data.active_tasks < 0 ||
        !Number.isInteger(data.open_cases) ||
        data.open_cases < 0
    ) {
        throw new Error("Invalid department analytics response.");
    }

    return data;
}

export async function getAnalyticsSummary(startDate = "", endDate = "") {

    const params = new URLSearchParams();
    // Add the start date if it is not empty
    if (startDate) {
        params.append("start_date", startDate);
    }
    // Add the end date if it is not empty
    if (endDate) {
        params.append("end_date", endDate);
    }
    const response = await fetch(`/api/analytics/summary/?${params.toString()}`,{credentials: "include"});

    if (!response.ok) {
        throw new Error("Unable to load analytics");
    }

    return response.json();
}
