import { NextRequest } from "next/server";
import { channelSubgraphPost } from "@/lib/subgraphs/channelSubgraph";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return channelSubgraphPost("facebook", req);
}
