export async function getDepartmentDetails(departmentId) {
    const response = await fetch(
        `/api/auth/departments/${departmentId}/`,
        {
            method: "GET",
            credentials: "include",
        }
    );

    if (!response.ok) {
        throw new Error(
            `Failed to retrieve department details (${response.status}).`
        );
    }

    const data = await response.json();

    if (
        !data ||
        data.id !== departmentId ||
        typeof data.name !== "string" ||
        typeof data.is_active !== "boolean"
    ) {
        throw new Error("Invalid department details response.");
    }

    return data;
}

export async function getDepartmentMemberships(
    departmentId,
    signal
) {
    const response = await fetch(
        `/api/auth/memberships/?department_id=${departmentId}`,
        {
            method: "GET",
            credentials: "include",
            signal,
        }
    );

    if (!response.ok) {
        throw new Error(
            `Failed to retrieve department members (${response.status}).`
        );
    }

    const data = await response.json();

    if (
        !Array.isArray(data) ||
        !data.every((member) =>
            Number.isInteger(member.id) &&
            member.department === departmentId &&
            typeof member.user_name === "string" &&
            typeof member.role_name === "string" &&
            typeof member.is_active === "boolean"
        )
    ) {
        throw new Error(
            "Invalid department memberships response."
        );
    }

    return data;
}
