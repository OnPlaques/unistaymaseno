import { LegalPage, LEGAL_EMAIL } from "@/components/LegalPage";

const Privacy = () => (
  <LegalPage title="Privacy Policy">
    <section>
      <p>UniStay ("we", "us") is a student housing platform serving Maseno University students and landlords in Kenya. This policy explains what personal data we collect, why, and the choices you have. We handle your data in line with the Kenya Data Protection Act, 2019.</p>
    </section>
    <section>
      <h2>What we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, email address and phone number. If you sign in with Google, we receive your name, email address and profile picture from Google. We never see your Google password.</li>
        <li><b>Student profile:</b> roommate preferences and details you choose to add to find a roommate.</li>
        <li><b>Landlord details:</b> property listings, photos, rent and location, WhatsApp number, and identity or verification documents you upload so we can verify you.</li>
        <li><b>Activity:</b> favourites, bookings, reservations, waiting-list entries, reviews and notifications.</li>
        <li><b>Payments:</b> M-Pesa transaction codes you submit when paying for a listing or subscription. We do not receive or store your M-Pesa PIN or card details.</li>
        <li><b>Technical data:</b> basic device and log information needed to keep the site secure and working.</li>
      </ul>
    </section>
    <section>
      <h2>How we use it</h2>
      <ul>
        <li>To create and secure your account and sign you in.</li>
        <li>To show listings, connect students with landlords and roommates, and process bookings.</li>
        <li>To verify landlords and approve listings and payments.</li>
        <li>To send service notifications about your bookings, listings and account.</li>
        <li>To prevent fraud and abuse, and to improve the platform.</li>
      </ul>
      <p className="mt-2">We do not sell your personal data.</p>
    </section>
    <section>
      <h2>Who can see your information</h2>
      <ul>
        <li>Landlord phone and WhatsApp numbers are shown to signed-in students only as the platform allows.</li>
        <li>Roommate profiles are visible to other signed-in students; your phone number is shared only as the platform allows.</li>
        <li>Identity documents are visible only to you and UniStay administrators.</li>
        <li>Administrators can access account and payment information to run and protect the service.</li>
      </ul>
    </section>
    <section>
      <h2>Service providers</h2>
      <p>We use trusted providers to run UniStay: Supabase (database, authentication and file storage), Cloudflare (hosting and delivery) and Google (sign-in). They process data on our behalf and only to provide their services.</p>
    </section>
    <section>
      <h2>How long we keep it</h2>
      <p>We keep your data while your account is active and as long as needed for the purposes above or to meet legal obligations. You can ask us to delete your account and data at any time.</p>
    </section>
    <section>
      <h2>Your rights</h2>
      <p>You may ask to access, correct or delete your personal data, object to certain uses, or withdraw consent. Email us at <a className="underline" href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a> and we will respond promptly. You may also complain to the Office of the Data Protection Commissioner of Kenya.</p>
    </section>
    <section>
      <h2>Security</h2>
      <p>We use access controls, encrypted connections and restricted storage to protect your data. No online service can be completely secure, so please use a strong password and keep it private.</p>
    </section>
    <section>
      <h2>Children</h2>
      <p>UniStay is for university students and landlords aged 18 and over. We do not knowingly collect data from children.</p>
    </section>
    <section>
      <h2>Changes and contact</h2>
      <p>We may update this policy and will change the date above when we do. Questions? Contact <a className="underline" href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>.</p>
    </section>
  </LegalPage>
);

export default Privacy;
