# Development container

Open `bsdgames.code-workspace` in VS Code and select **Dev Containers: Reopen in
Container**. Docker and the VS Code Dev Containers extension are required.

The container uses Debian Bookworm with Node.js 24 and npm. It includes the
standard compiler and Debian packaging tools, including `debuild`, `dpkg-buildpackage`,
`debhelper`, `dh_make`, `lintian`, `quilt`, and `equivs`, plus the GitHub CLI
(`gh`). Rebuild the container to install changes to the image. The `node` user has
passwordless sudo for installing additional development dependencies.

Git reads the host's `~/.gitconfig` through a read-only mount at
`/home/node/.host-gitconfig`; the host file must exist. The container's own
`~/.gitconfig` includes that file and remains writable so VS Code Dev Containers
can configure its HTTPS credential-forwarding helper. SSH keys are not mounted;
VS Code can forward a running host SSH agent. Host-specific paths and credential helpers
referenced by the Git configuration may need additional setup in the container.
Rebuild the container after changing the image or mounts.

Check local and remote read access inside the container with `git status` and
`git ls-remote origin HEAD`. Authenticated fetches and pushes also require a
working forwarded credential or SSH agent and appropriate remote permissions.

The Vue - Official and ESLint extensions are installed in the container. Add
TypeScript, Vue, and other JavaScript tools to each application's own
`package.json`; they are not installed globally. Port 5173 is forwarded for
the default Vite development server.
