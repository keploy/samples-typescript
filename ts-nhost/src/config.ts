import dotenv from "dotenv";

dotenv.config();

export class MissingConfigError extends Error {
  constructor(name: string) {
    super(
      `${name} is not set. Copy .env.sample to .env and fill in your nhost/Hasura values (see README).`
    );
    this.name = "MissingConfigError";
  }
}

// Read lazily so the server can boot without nhost credentials; only the
// routes that actually call Hasura fail, with a clear message.
export const getGraphqlEndpoint = (): string => {
  const url = process.env.GRAPHQL_ENDPOINT;
  if (!url) {
    throw new MissingConfigError("GRAPHQL_ENDPOINT");
  }
  return url;
};

// Hasura's metadata/SQL API lives next to the GraphQL endpoint.
export const getQueryEndpoint = (): string =>
  getGraphqlEndpoint().replace("/graphql", "/query");

export const getHeaders = () => ({
  "content-type": "application/json",
  "x-hasura-admin-secret": process.env.HASURA_ADMIN_SECRET || "",
});

export const warnIfUnconfigured = (): void => {
  if (!process.env.GRAPHQL_ENDPOINT) {
    console.warn(
      "WARNING: GRAPHQL_ENDPOINT is not set; /todos and /users will return 503 until configured. See .env.sample."
    );
  }
  if (!process.env.HASURA_ADMIN_SECRET) {
    console.warn(
      "WARNING: HASURA_ADMIN_SECRET is not set; Hasura will reject admin queries. See .env.sample."
    );
  }
};
