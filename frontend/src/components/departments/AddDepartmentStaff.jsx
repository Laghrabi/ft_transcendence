import { useState, useEffect, useRef } from "react";

import { getStaffMembers } from "../../api/users";
import { addDepartmentMember } from "../../api/auth";

import StaffSelector from "../common/StaffSelector";

function AddDepartmentStaff({
    departmentId,
    members,
    onCancel,
    onAssigned,
    onBusyChange,
}) {
    const [staffMembers, setStaffMembers] = useState([]);
    const [selectedId, setSelectedId] = useState("");

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const submittingRef = useRef(false);

    useEffect(() => {
        let ignore = false;

        async function loadStaff() {
            try {
                const data = await getStaffMembers();

                if (!Array.isArray(data)) {
                    throw new Error("Invalid staff members response.");
                }

                if (!ignore) {
                    setStaffMembers(data);
                }

            } catch (err) {
                if (!ignore) {
                    setError(err.message);
                }

            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        loadStaff();

        return () => {
            ignore = true;
        };
    }, []);

    const assignedUserIds = new Set(
        members.map((member) => member.user)
    );

    const eligibleStaff = staffMembers.filter(
        (staff) =>
            staff.is_active === true &&
            ["Doctor", "Nurse"].includes(staff.profession) &&
            !assignedUserIds.has(staff.id)
    );

    const selectedStaff = eligibleStaff.find(
        (staff) => String(staff.id) === selectedId
    );

    async function handleAssign() {
        if (submittingRef.current || !selectedStaff) {
            return;
        }

        submittingRef.current = true;
        onBusyChange(true);

        setSubmitting(true);
        setError(null);

        try {
            await addDepartmentMember(
                departmentId,
                selectedStaff.id
            );

        } catch (err) {
            setError(
                err.message || "Failed to assign staff member."
            );

            return;

        } finally {
            submittingRef.current = false;
            setSubmitting(false);
            onBusyChange(false);
        }

        onAssigned(
            `${selectedStaff.name} assigned successfully.`
        );
    }

    return (
        <div className="department-add-staff-panel">

            <div className="department-add-staff-header">

                <h4>Add Staff Member</h4>

                <button
                    type="button"
                    className="department-details-close"
                    aria-label="Close staff selector"
                    onClick={onCancel}
                    disabled={submitting}
                >
                    <span className="material-symbols-outlined">
                        close
                    </span>
                </button>

            </div>

            {error && (
                <div
                    className="department-edit-error"
                    role="alert"
                >
                    {error}
                </div>
            )}

            {loading ? (
                <p>Loading eligible staff members...</p>
            ) : eligibleStaff.length === 0 ? (
                <p>
                    No eligible staff members available.
                </p>
            ) : (
                <StaffSelector
                    staffMembers={eligibleStaff}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    inputId="department-add-staff-search"
                    disabled={submitting}
                />
            )}

            <div className="department-add-staff-actions">

                <button
                    type="button"
                    className="department-edit-cancel"
                    onClick={onCancel}
                    disabled={submitting}
                >
                    Cancel
                </button>

                <button
                    type="button"
                    className="department-edit-submit"
                    onClick={handleAssign}
                    disabled={
                        loading ||
                        submitting ||
                        !selectedStaff
                    }
                >
                    <span className="material-symbols-outlined">
                        person_add
                    </span>

                    {submitting ? "Assigning..." : "Assign"}

                </button>

            </div>

        </div>
    );
}

export default AddDepartmentStaff;
