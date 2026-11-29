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
