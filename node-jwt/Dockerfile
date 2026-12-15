FROM node:22

# Create app directory
RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates && \
    rm -rf /var/lib/apt/lists/* 

WORKDIR /usr/src/app

# Install app dependencies from the committed lockfile
COPY package.json package-lock.json ./

RUN npm ci

ADD https://keployenterprise.blob.core.windows.net/releases/latest/assets/freeze_time_arm64.so /lib/keploy/freeze_time_arm64.so
RUN chmod +x /lib/keploy/freeze_time_arm64.so
# Run app.py when the container launches
ENV LD_PRELOAD=/lib/keploy/freeze_time_arm64.so

# Bundle app source
COPY . .

EXPOSE 8080
CMD [ "node", "app.js" ]