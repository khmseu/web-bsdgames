FROM node:24-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        build-essential \
        ca-certificates \
        curl \
        debhelper \
        devscripts \
        dh-make \
        equivs \
        fakeroot \
        file \
        gh \
        git \
        lintian \
        openssh-client \
        patch \
        pkg-config \
        quilt \
        sudo \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -m 0700 -o node -g node /home/node/.ssh \
    && git config --file /home/node/.gitconfig --add include.path /home/node/.host-gitconfig \
    && chown node:node /home/node/.gitconfig \
    && echo "node ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/node \
    && chmod 0440 /etc/sudoers.d/node
