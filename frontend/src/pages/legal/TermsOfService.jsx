import LegalPage from "./LegalPage";

export default function TermsOfService() {
  return (
    <LegalPage title="Terms of Service">
      <section>
        <h2>Staff access</h2>
        <p>
          CareFlow is a staff workspace for hospital operations. New registrations
          require administrator approval. Use your own account and keep your
          credentials private.
        </p>
      </section>
      <section>
        <h2>Using the workspace</h2>
        <p>
          Use CareFlow to coordinate cases, task assignments, and departmental
          handoffs within your responsibilities. Follow your hospital’s guidance
          on which information to enter or share. Confirm urgent handoffs through
          your hospital’s established procedures.
        </p>
      </section>
      <section>
        <h2>Access and service issues</h2>
        <p>
          Contact your hospital administrator if you need access for a workflow
          or notice missing information that affects your work.
        </p>
      </section>
    </LegalPage>
  );
}
