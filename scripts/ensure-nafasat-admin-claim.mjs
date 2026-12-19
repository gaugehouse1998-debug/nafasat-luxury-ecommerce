import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const projectId = 'gen-lang-client-0377346088';
const adminUid = 'dTbz2YCJyuVKfvQ7qCoYsjZLPDi2';
const adminEmail = 'parusahsan1@gmail.com';

async function main() {
  try {
    const app = initializeApp({
      credential: applicationDefault(),
      projectId,
    });
    const auth = getAuth(app);
    const user = await auth.getUser(adminUid);

    if ((user.email || '').toLowerCase() !== adminEmail) {
      console.warn('::warning::Nafasat admin claim was not changed: configured UID does not match the expected administrator email.');
      return;
    }

    if (!user.emailVerified) {
      console.warn('::warning::Nafasat admin claim was not granted because parusahsan1@gmail.com is not verified yet. Verify the mailbox, then rerun this workflow.');
      return;
    }

    console.log('Nafasat administrator mailbox is verified. Checking the current custom claim.');
    const currentClaims = user.customClaims || {};
    if (currentClaims.admin === true) {
      console.log('Nafasat administrator custom claim is already present.');
      return;
    }

    await auth.setCustomUserClaims(adminUid, { ...currentClaims, admin: true });
    console.log('Nafasat administrator custom claim granted to the verified, allow-listed account.');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('::warning::Could not verify or grant the Nafasat administrator custom claim. Confirm the GitHub deployment service account has Firebase Authentication Admin permissions. Details: ' + message);
  }
}

main();
