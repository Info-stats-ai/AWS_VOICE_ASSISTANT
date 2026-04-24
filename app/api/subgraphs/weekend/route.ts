import { NextRequest } from "next/server";
import { weekendSubgraphPost } from "@/lib/subgraphs/weekendSubgraph";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  return weekendSubgraphPost(req);
}
