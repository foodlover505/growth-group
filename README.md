# Growth Group page

A private people-work, study and event tracker. This repository holds only the page's code.
All records live in a Firestore database that only approved Google accounts can open.

- `index.html`: the page
- `cloud.js`: Google sign-in and saving
- `config.js`: which Firebase project to use (not a secret)
- `firestore.rules`: who may read and write. Replace `OWNER_EMAIL` with the owner's address in the Firebase console, not here.

Never commit a backup file or any real records.
