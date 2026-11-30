import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import "../../styles/Dashboard.css";
import "../../styles/Analytics.css";
import StatCard from "../../components/common/StatCard";
import { useState, useEffect } from "react";
import { getAnalyticsSummary } from "../../api/analytics";

export default function Analytics() {

    const [analytics, setAnalytics] = useState(null);

    useEffect(() => {

        async function loadAnalytics() {
                try {
                const data = await getAnalyticsSummary();
                setAnalytics(data);
            } catch (error) {
                console.error(error);
            }
        }

        loadAnalytics();

    }, []);

    return (
        <div className="cf-dashboard cf-analytics">

            <Sidebar />

            <div className="cf-page">

                <Topbar />

                <main className="cf-main">

                    <h1>CareFlow Analytics</h1>

                    <p>
                        Monitor hospital workflow performance.
                    </p>
                    <section className="cf-stats">
                        <StatCard
                            label="TOTAL CASES"
                            icon="folder_open"
                            color="green"
                            value={analytics?.total_cases ?? "—"}
                            description="Total registered cases"
                        />
                        <StatCard
                              label="CLOSED CASES"
                              icon="check_circle"
                              color="green"
                              value={analytics?.closed_cases ?? "—"}
                              description="Successfully closed cases"
                        />

                        <StatCard
                              label="ACTIVE TASKS"
                              icon="assignment"
                              color="green"
                              value={analytics?.active_tasks ?? "—"}
                              description="Currently active tasks"
                        />

                        <StatCard
                              label="OPEN BLOCKERS"
                              icon="warning"
                              color="red"
                              value={analytics?.open_blockers ?? "—"}
                              description="Unresolved blockers"
                              warning={true}
                        />
                    </section>

                </main>

            </div>

        </div>
    );
}