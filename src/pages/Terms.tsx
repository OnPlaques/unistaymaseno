import { LegalPage, LEGAL_EMAIL } from "@/components/LegalPage";

const Terms = () => (
  <LegalPage title="Terms of Service">
    <section>
      <p>These terms govern your use of UniStay, a platform that helps Maseno University students find accommodation and roommates and helps landlords list properties. By creating an account or using the site you agree to them.</p>
    </section>
    <section>
      <h2>Your account</h2>
      <ul>
        <li>You must be 18 or older and give accurate information.</li>
        <li>You are responsible for activity on your account and for keeping your password safe.</li>
        <li>We may suspend or remove accounts that break these terms or harm others.</li>
      </ul>
    </section>
    <section>
      <h2>Students</h2>
      <ul>
        <li>Listing details, prices and availability are provided by landlords. Please visit a property and confirm details before paying anyone.</li>
        <li>Be honest and respectful when messaging landlords or other students, including potential roommates.</li>
      </ul>
    </section>
    <section>
      <h2>Landlords</h2>
      <ul>
        <li>You must own the property or have authority to list it, and listings must be accurate and current, including photos, rent and availability.</li>
        <li>Listings are reviewed and may be approved, rejected or removed by UniStay.</li>
        <li>Some features, such as publishing beyond the free listing allowance, may require a fee. Fees are shown before you pay and are paid through M-Pesa.</li>
        <li>You must mark a property as full when it has no vacancies.</li>
      </ul>
    </section>
    <section>
      <h2>Payments</h2>
      <p>Payments to UniStay are confirmed by an administrator after you submit your M-Pesa transaction code. Fees already approved are generally non-refundable unless we made an error. Rent, deposits and other payments between students and landlords are agreed directly between them and are not handled by UniStay.</p>
    </section>
    <section>
      <h2>Acceptable use</h2>
      <p>Do not post false, misleading, illegal or offensive content, impersonate others, scrape the site, attempt to access data that is not yours, or interfere with the platform.</p>
    </section>
    <section>
      <h2>Our role</h2>
      <p>UniStay is an introduction platform. We are not a party to tenancy agreements and do not guarantee any listing, landlord, student or roommate. To the fullest extent allowed by law, UniStay is not liable for losses arising from dealings between users. Nothing here limits rights you have under Kenyan law.</p>
    </section>
    <section>
      <h2>Content you post</h2>
      <p>You keep ownership of your content, and you give UniStay permission to display it on the platform so the service can work.</p>
    </section>
    <section>
      <h2>Changes and contact</h2>
      <p>We may update these terms and will change the date above when we do. Continued use means you accept the changes. These terms are governed by the laws of Kenya. Contact <a className="underline" href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>.</p>
    </section>
  </LegalPage>
);

export default Terms;
