import { useState, useRef } from "react";

import Sidebar from "../../components/common/Sidebar";
import Topbar from "../../components/common/Topbar";
import Notifications from "../../components/common/Notifications";

import "../../styles/Common.css";
import "../../styles/Dashboard.css";

function Departments() {
    const [showNotifications, setShowNotifications] = useState(false);

    const [notificationStatus, setNotificationStatus] =
        useState("loading");

    const [notificationRetry, setNotificationRetry] = useState(0);

    const [readStatus, setReadStatus] = useState({});

    const notificationButton = useRef(null);

    function retryNotifications() {
        setNotificationStatus("loading");
        setNotificationRetry((attempt) => attempt + 1);
    }

    return (
        <div className="cf-dashboard">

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

                <main className="cf-main departments-page">

                    <section className="cf-hero departments-hero">

                        <div className="cf-hero-copy">
                            <h1>Departments Management</h1>

                            <p>
                                Manage hospital departments, department leads,
                                staff assignments, and organizational information.
                            </p>
                        </div>

                    </section>

                </main>

            </div>

        </div>
    );
}

export default Departments;