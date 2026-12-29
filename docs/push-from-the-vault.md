# Pushing from this sandbox

The sandbox has no stored git credential, and `git push` fails with
`could not read Username for 'https://github.com'`. Do not ask for a password.

The GitHub token lives in the user's vault as the login item **"GitHub token"** (site
github.com, sandbox access allowed). Get it as a private file, use it for one push, delete it:

```sh
tools vault write-file --key password --name "GitHub token" --return-channel app_chat --json
# -> {"path": "/home/sandbox/.vault/github-token-XXXXXX/password"}
git -c credential.helper='!f() { echo username=x-access-token; \
  echo "password=$(cat /home/sandbox/.vault/github-token-XXXXXX/password)"; }; f' \
  push origin <branch>
rm -f /home/sandbox/.vault/github-token-XXXXXX/password
git ls-remote origin refs/heads/<branch>   # confirm the remote hash, not the exit code
```

`tools vault fill` is the wrong tool here: it types a secret into a browser page and never
returns a value, so it cannot hand anything to git. Never print the token, never put it in a
remote URL or a commit, and delete the file as soon as the push returns.

## A stale `.next` will make a good build look broken

After switching branches, `npm run build` can reuse the other branch's compiled chunks. Two runs
were lost to this: the app rendered the equipment props and no body at all, twice, and the prop was
blamed for it. If a branch switch is followed by a catastrophically broken render, run
`rm -rf .next out` and build again before believing it.
