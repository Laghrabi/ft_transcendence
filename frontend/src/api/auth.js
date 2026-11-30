async function readResponse(response) {
  const data = await response.json().catch(() => null);

  if (response.ok && (!data || typeof data !== "object")) {
    throw new Error("The server returned an unexpected response. Please try again.");
  }

  if (!response.ok) {
    const message =
      (response.status >= 500
        ? "The authentication service is unavailable. Please try again later."
        : data?.error || data?.message || data?.detail ||
          (data && Object.values(data).flat().join(" "))) ||
      `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data;
}

async function authFetch(url, options) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error("Unable to reach the authentication service. Please try again later.");
  }
}

async function getCsrfToken() {
  const response = await authFetch("/api/auth/csrf/", {
    credentials: "include",
  });

  const data = await readResponse(response);

  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith("csrftoken="));

  const token =
    data.csrfToken ||
    data.csrf_token ||
    (cookie ? decodeURIComponent(cookie.split("=")[1]) : null);

  if (!token) {
    throw new Error("Could not retrieve CSRF token.");
  }

  return token;
}

async function writeAuth(endpoint, body, method) {
  const csrfToken = await getCsrfToken();

  let response;

  try {
      response = await authFetch(endpoint, {
          method: method,
          credentials: "include",
          headers: {
              "Content-Type": "application/json",
              "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify(body),
      });

  } catch {
      throw new Error(
          "The connection was interrupted. The operation may have succeeded. Please refresh and verify before retrying."
      );
  }

  return readResponse(response);
}

function postAuth(endpoint, body) {
  return writeAuth(endpoint, body, "POST");
}

export function registerUser(name, email, password, roleId, departmentId) {
  return postAuth("/api/auth/register/", {
    name,
    email,
    password,
    requested_role: roleId,
    requested_department: departmentId,
  });
}

export function loginUser(email, password) {
  return postAuth("/api/auth/login/", {
    email,
    password,
  });
}

export async function getCurrentUser() {
  const response = await authFetch("/api/auth/me/", {
    credentials: "include",
  });

  return readResponse(response);
}

export async function getDepartments() {
  const response = await authFetch("/api/auth/departments/", {
    credentials: "include",
  });

  return readResponse(response);
}

export function createDepartment(name, description, administratorId) {
    return postAuth("/api/auth/departments/", {
        name,
        description,
        administrator: administratorId,
    });
}

export async function getRoles() {
  const response = await authFetch("/api/auth/roles/", {
    credentials: "include",
  });

  return readResponse(response);
}

export function logoutUser() {
    return postAuth("/api/auth/logout/", {});
}

export function updateDepartment(
    departmentId,
    name,
    description
) {
    return writeAuth(
        `/api/auth/departments/${departmentId}/`,
        {
            name,
            description,
        },
        "PATCH"
    );
}

export function addDepartmentMember(departmentId, userId) {
  return postAuth("/api/auth/memberships/", {
      user: userId,
      department: departmentId,
  });
}

export async function removeDepartmentMember(membershipId) {
  const csrfToken = await getCsrfToken();

  let response;

  try {
      response = await authFetch(
          `/api/auth/memberships/${membershipId}/`,
          {
              method: "DELETE",
              credentials: "include",
              headers: {
                  "X-CSRFToken": csrfToken,
              },
          }
      );

  } catch {
      throw new Error(
          "The connection was interrupted. The staff member may have been removed. Please refresh and verify before retrying."
      );
  }

  if (response.status === 204) {
      return null;
  }

  return readResponse(response);
}

export function activateDepartment(departmentId) {
  return postAuth(
      `/api/auth/departments/${departmentId}/activate/`,
      {}
  );
}

export function deactivateDepartment(departmentId) {
  return postAuth(
      `/api/auth/departments/${departmentId}/deactivate/`,
      {}
  );
}

export function updateDepartmentTaskAcceptance(
  departmentId,
  acceptsNewTasks
) {
  return writeAuth(
      `/api/auth/departments/${departmentId}/task-acceptance/`,
      {
          accepts_new_tasks: acceptsNewTasks,
      },
      "PATCH"
  );
}

export function transferDepartmentAdministrator(
  departmentId,
  newAdministratorId
) {
  return postAuth(
      `/api/auth/departments/${departmentId}/transfer-administrator/`,
      {
          new_administrator: newAdministratorId,
      }
  );
}
