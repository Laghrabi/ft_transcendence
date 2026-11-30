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
