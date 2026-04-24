import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { GraphQLSchema } from "graphql";
import { buildSubgraphSchema } from "@apollo/subgraph";
import { NextRequest, NextResponse } from "next/server";
import { generateFacebookProfiles } from "@/lib/channelSynthetic/facebook";
import { generateWhatsappContacts } from "@/lib/channelSynthetic/whatsapp";
import { generateSmsContacts } from "@/lib/channelSynthetic/sms";

/** Resolve a single `graphql` instance (avoids Vitest/SSR duplicate-module "realm" errors with @apollo/subgraph). */
const requireGraphql = createRequire(import.meta.url);
const { graphql, parse } = requireGraphql("graphql") as typeof import("graphql");
export type ChannelSubgraphName = "facebook" | "whatsapp" | "sms";

const schemaCache = new Map<ChannelSubgraphName, GraphQLSchema>();

function subgraphSdlPath(channel: ChannelSubgraphName): string {
  return join(process.cwd(), "wundergraph", "subgraphs", `${channel}.graphql`);
}

function resolversFor(channel: ChannelSubgraphName) {
  switch (channel) {
    case "facebook":
      return {
        Query: {
          facebookSyntheticProfiles: (
            _: unknown,
            args: { seed?: string | null; limit?: number | null },
          ) => generateFacebookProfiles(args.seed ?? "demo", args.limit ?? undefined),
        },
      };
    case "whatsapp":
      return {
        Query: {
          whatsappSyntheticContacts: (
            _: unknown,
            args: { seed?: string | null; limit?: number | null },
          ) => generateWhatsappContacts(args.seed ?? "demo", args.limit ?? undefined),
        },
      };
    case "sms":
      return {
        Query: {
          smsSyntheticContacts: (
            _: unknown,
            args: { seed?: string | null; limit?: number | null },
          ) => generateSmsContacts(args.seed ?? "demo", args.limit ?? undefined),
        },
      };
    default: {
      const _exhaustive: never = channel;
      return _exhaustive;
    }
  }
}

export function getChannelSubgraphSchema(channel: ChannelSubgraphName): GraphQLSchema {
  const hit = schemaCache.get(channel);
  if (hit) return hit;
  const typeDefs = parse(readFileSync(subgraphSdlPath(channel), "utf8"));
  const schema = buildSubgraphSchema({
    typeDefs,
    resolvers: resolversFor(channel) as never,
  });
  schemaCache.set(channel, schema);
  return schema;
}

type GraphQLBody = {
  query?: string;
  variables?: Record<string, unknown> | null;
  operationName?: string | null;
};

/** For tests and tooling — runs a GraphQL operation against the cached subgraph schema. */
export async function executeChannelSubgraph(
  channel: ChannelSubgraphName,
  source: string,
  variableValues?: Record<string, unknown> | null,
  operationName?: string | null,
) {
  return graphql({
    schema: getChannelSubgraphSchema(channel),
    source,
    variableValues: variableValues ?? undefined,
    operationName: operationName ?? undefined,
  });
}

export async function channelSubgraphPost(
  channel: ChannelSubgraphName,
  req: NextRequest,
): Promise<NextResponse> {
  let body: GraphQLBody;
  try {
    body = (await req.json()) as GraphQLBody;
  } catch {
    return NextResponse.json(
      { errors: [{ message: "Invalid JSON body" }] },
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }
  const query = body.query;
  if (!query || typeof query !== "string") {
    return NextResponse.json(
      { errors: [{ message: "Missing query" }] },
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }
  const result = await graphql({
    schema: getChannelSubgraphSchema(channel),
    source: query,
    variableValues: body.variables ?? undefined,
    operationName: body.operationName ?? undefined,
  });
  return NextResponse.json(result, { headers: { "content-type": "application/json" } });
}
