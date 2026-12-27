# Code signing policy

**Status: not signed yet.** We plan to ask SignPath Foundation for a free certificate. Until then, releases are unsigned and Windows may warn about them or block them.

Once the project is accepted, this page will say: free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## Team

- Committers and reviewers: the owner of this repository
- Approvers: the owner of this repository

Every release has to be approved by hand before it is signed. Everyone on the team uses two-factor authentication.

## What is signed

Only the installer and the program built from this repository by GitHub Actions. The Amethia mod is a separate, closed-source download: it is not part of the installer and is never signed with this certificate.

## Privacy

See the [privacy policy](README.md#privacy-policy).
