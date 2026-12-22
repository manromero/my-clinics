# Git workflow

## Branches

- `main` is the primary release branch.
- `develop` is the integration branch for development.
- Create each feature branch from an up-to-date `develop`, and merge it back into `develop` when complete.
- Merge `develop` into `main` to release, then create a tag on the resulting commit on `main`.

Use `feature/<short-description>` for feature branches, for example `feature/clinic-management`.

If `develop` does not exist yet, establish it from the agreed baseline before starting the first feature; do not silently start features from `main` when `develop` is missing.

## Feature delivery

1. Check the working tree and preserve unrelated work.
2. Update `develop` from its remote, if configured, and create the feature branch from it.
3. Follow the [handoff contract](development-workflow.md#handoff-contract) for implementation, checks, evidence and any required independent review.
4. Publish the feature branch and open or update its PR targeting `develop` under [Git and PR delivery](development-workflow.md#git-and-pr-delivery).
5. Follow [records and task status](development-workflow.md#records-and-task-status) for final tracking and human acceptance. The user manually merges into `develop`.

## Releases and tags

1. Validate the release on `develop`.
2. Merge `develop` into `main`.
3. Create an annotated release tag on the resulting commit on `main`.
4. When publishing the release, push `main` and the specific release tag.

Recommended tag format: `v<major>.<minor>.<patch>`, for example `v0.1.0`. The versioning policy and first release number remain to be agreed; do not infer a release version from the example.

Create the tag after the merge so that it identifies the released state of `main`. Tags should not be moved or reused for different commits.

The merge strategy (merge commit, squash, or rebase) and branch protection settings remain to be agreed. This document defines the workflow; it does not configure repository hosting or automation.
