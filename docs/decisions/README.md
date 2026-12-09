# Decision records

Short records of decisions that shape the code. Add a new numbered file when a decision changes; mark the old one *superseded*.

- [0001](0001-single-lambda-single-table.md) — One Lambda and one DynamoDB table
- [0002](0002-own-discount-codes.md) — Our own discount codes instead of Stripe promotion codes
- [0003](0003-twelve-month-premium-three-devices.md) — Premium is a one-time 12-month pass on up to 3 devices
- [0004](0004-data-in-canada-no-trackers.md) — Data in Canada, no trackers, no third parties on the website
- [0005](0005-static-website-generator.md) — A Node script generates the website
- [0006](0006-separate-admin-pool.md) — A separate Cognito pool for admins with required TOTP
- [0007](0007-separate-accounts-and-gated-pipeline.md) — Dev and prod accounts; GitHub Actions deploys, a person approves prod
- [0008](0008-payment-secrets-imported-not-created.md) — `PaymentSecrets` is imported by ARN, not created, by the CDK stack

Template: `# ADR NNNN: Title` → Status → Context → Decision → Consequences.
