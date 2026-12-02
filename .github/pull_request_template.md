## What

<!-- What does this change and why? Link the issue it closes, e.g. "Closes #12". -->

## How to test

<!-- Steps a reviewer can follow to see it working. -->

## Screenshots

<!-- For UI changes. Delete this section otherwise. -->

## Checklist

- [ ] `bun run lint`, `bunx tsc --noEmit` and `bun run build` pass
- [ ] Commits follow `type(scope): message`
- [ ] New migration added if `prisma/schema.prisma` changed, existing migrations untouched
- [ ] `.env.example`, README and CHANGELOG (`Unreleased`) updated if needed
- [ ] No secrets, real hostnames or IPs in code, screenshots or fixtures
