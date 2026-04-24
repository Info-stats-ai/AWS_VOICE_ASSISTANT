import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { GraphQLSchema } from "graphql";
import { buildSubgraphSchema } from "@apollo/subgraph";
import { NextRequest, NextResponse } from "next/server";
import { runFriendRecommendations } from "@/lib/recommendations";

const requireGraphql = createRequire(import.meta.url);
const { graphql, parse } = requireGraphql("graphql") as typeof import("graphql");

let schemaCache: GraphQLSchema | null = null;

function weekendSchema(): GraphQLSchema {
  if (schemaCache) return schemaCache;
  const sdlPath = join(process.cwd(), "wundergraph", "subgraphs", "weekend.graphql");
  const typeDefs = parse(readFileSync(sdlPath, "utf8"));
  const schema = buildSubgraphSchema({
    typeDefs,
    resolvers: {
      Query: {
        weekendHealth: () => "ok",
        friendRecommendations: async (
          _: unknown,
          args: {
            userId: string;
            transcript: string;
            timeZone?: string | null;
            languageCode?: string | null;
            blendImported?: boolean | null;
          },
        ) => {
          const tz =
            args.timeZone?.trim() ||
            process.env.CALENDAR_DEFAULT_TIMEZONE ||
            "America/Los_Angeles";
          const payload = await runFriendRecommendations({
            ownerUserId: args.userId,
            transcript: args.transcript,
            timeZone: tz,
            languageCode: args.languageCode?.trim() || "en",
            blendImported: Boolean(args.blendImported),
          });
          return {
            spoken: payload.spoken,
            screen: payload.screen,
            highlights: payload.highlights,
            dataMode: payload.dataMode,
            calendarMode: payload.metadata.calendarMode,
            recommendations: payload.recommendations.map((r) => ({
              contactId: r.contactId,
              displayName: r.displayName,
              score: r.score,
              summaryLine: r.summaryLine,
              availabilityNote: r.availabilityNote,
              channelNote: r.channelNote,
              activityFitNote: r.activityFitNote,
            })),
          };
        },
      },
    } as never,
  });
  schemaCache = schema;
  return schema;
}

type GraphQLBody = {
  query?: string;
  variables?: Record<string, unknown> | null;
  operationName?: string | null;
};

export async function weekendSubgraphPost(req: NextRequest): Promise<NextResponse> {
  let body: GraphQLBody;
  try {
    body = (await req.json()) as GraphQLBody;
  } catch {
    return NextResponse.json(
      { errors: [{ message: "Invalid JSON body" }] },
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }
  if (!body.query || typeof body.query !== "string") {
    return NextResponse.json(
      { errors: [{ message: "Missing query" }] },
      { status: 400, headers: { "content-type": "application/json" } },
    );
  }
  const result = await graphql({
    schema: weekendSchema(),
    source: body.query,
    variableValues: body.variables ?? undefined,
    operationName: body.operationName ?? undefined,
  });
  return NextResponse.json(result, { headers: { "content-type": "application/json" } });
}
