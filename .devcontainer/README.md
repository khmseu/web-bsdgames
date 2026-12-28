# Development container

Open `bsdgames.code-workspace` in VS Code and select **Dev Containers: Reopen in
Container**. Docker and the VS Code Dev Containers extension are required.

The container uses Debian Bookworm with Node.js 24 and npm. It includes the
standard compiler and Debian packaging tools, including `debuild`, `dpkg-buildpackage`,
`debhelper`, `dh_make`, `lintian`, `quilt`, and `equivs`, plus the GitHub CLI
(`gh`). Rebuild the container to install changes to the image. The `node` user has
passwordless sudo for installing additional development dependencies.

The host user's `~/.gitconfig` is mounted read-only as `/home/node/.gitconfig`,
so Git settings, including credential-helper configuration, are available in
the container. The host config file must exist, and its settings are visible to
processes running in the container.

The host's `~/.ssh/id_rsa` and `~/.ssh/id_rsa.pub` are mounted read-only in
`/home/node/.ssh`. Both files must exist on the host. The private key must be
readable by the container's `node` user and have permissions accepted by SSH
(typically `0600`). Container processes with access to the key can use or copy
it, despite the read-only mount. Known hosts are stored separately in the
container. Rebuild the container after changing the mounts or image.

The Vue - Official and ESLint extensions are installed in the container. Add
TypeScript, Vue, and other JavaScript tools to each application's own
`package.json`; they are not installed globally. Port 5173 is forwarded for
the default Vite development server.
