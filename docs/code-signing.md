# Code signing policy

**ModelJam v0.1.0 is unsigned.** Both [Windows downloads](https://github.com/ZivvyYan/ModelJam/releases/tag/v0.1.0) were built locally. The release includes SHA-256 checksums so you can check the files you downloaded. A checksum alone cannot identify a publisher.

ModelJam is seeking code signing through the [SignPath Foundation program](https://signpath.org/). The project has not yet received approval. The following credit applies only to future releases explicitly marked as signed through that program.

> Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/)

## Who can approve a release

| Role | Maintainer | Responsibility |
| --- | --- | --- |
| Author and committer | [ZivvyYan](https://github.com/ZivvyYan) | Maintain the source, dependencies and Windows build scripts. |
| Reviewer | [ZivvyYan](https://github.com/ZivvyYan) | Review external contributions, including changes to the build and release process, before merging. |
| Signing approver | [ZivvyYan](https://github.com/ZivvyYan) | Review each signing request against its source revision and build results, then approve or reject it manually. |

## What qualifies for signing

1. Maintainers must use multi-factor authentication for both repository and signing access. Only reviewed ModelJam source and build scripts are eligible.
2. The [Windows workflow](../.github/workflows/build-windows.yml) must build the specified revision on a GitHub-hosted runner. Its tests and packaged application checks must pass.
3. The signing request must be traceable to that run. It must cover only ModelJam release artifacts with matching product names and versions. Third-party binaries included in a package are outside the scope of the project's signing requests.
4. The approver checks the revision, build and requested files. Once signed, the release files must pass Windows signature verification before their final checksums are generated and published.

See the [privacy policy](../SECURITY.md#privacy-policy) for data storage, provider connections and links to the services' policies.
