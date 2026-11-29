import LegalPage from "./LegalPage";

export default function PrivacyPolicy() {
  return (
    <LegalPage title="Privacy Policy">
      <section>
        <h2>Staff accounts and sessions</h2>
        <p>
          CareFlow uses your name and email to identify your staff account.
          Registration includes a requested role and department for account review.
          A session cookie keeps you signed in as you open pages that need staff access.
        </p>
      </section>
      <section>
        <h2>Profile and workflow information</h2>
        <p>
          CareFlow can show your name and avatar in the workspace. Your profile
          includes a preference for sharing your phone number. Staff use the
          workspace to coordinate hospital cases, tasks, and handoffs. Access to
          dashboard statistics depends on your account permissions.
        </p>
      </section>
      <section>
        <h2>Questions about your information</h2>
        <p>
          Ask your hospital administrator which information belongs in CareFlow
          or whom to contact about your staff account or profile information.
        </p>
      </section>
    </LegalPage>
  );
}
