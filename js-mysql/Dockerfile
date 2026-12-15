# Use the official Node.js 22  image as a parent image
FROM node:22

# Set the working directory in the container
WORKDIR /usr/src/app

# Copy dependency manifests and install pinned dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy the rest of the application source
COPY . .

# Make port 3000 available to the world outside this container
EXPOSE 3000

# Run the app when the container launches
CMD ["node", "server.js"]
