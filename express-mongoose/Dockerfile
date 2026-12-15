FROM node:22

# Create app directory
RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates dumb-init && \
    rm -rf /var/lib/apt/lists/* 

WORKDIR /usr/src/app

# Install app dependencies from the committed lockfile
COPY package.json package-lock.json ./

RUN npm ci
ENTRYPOINT ["dumb-init", "--"]

# Bundle app source
COPY . .

EXPOSE 8000
CMD [ "node", "src/app.js" ]