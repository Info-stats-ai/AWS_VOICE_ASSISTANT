"use client";

import { useState } from "react";

type FeedItem = {
  id: string;
  type: "plan" | "invite_sent" | "invite_accepted" | "invite_declined";
  title: string;
  detail: string;
  ts: string;
};

type Props = {
  userId: string;
};

// Placeholder feed items — will be replaced with real data when a feed endpoint exists
const PLACEHOLDER_ITEMS: FeedItem[] = [
  {
    id: "ph-1",
    type: "plan",
    title: "Plan generated",
    detail: "Weekend recovery plan created",
    ts: new Date().toISOString(),
  },
];

const TYPE_ICON: Record<FeedItem["type"], string> = {
  plan: "◆",
  invite_sent: "→",
  invite_accepted: "✓",
  invite_declined: "✗",
};

const TYPE_TONE: Record<FeedItem["type"], string> = {
  plan: "text-indigo-400",
  invite_sent: "text-amber-400",
  invite_accepted: "text-emerald-400",
  invite_declined: "text-rose-400",
};

function relativeTime(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function ActivityFeed({ userId: _userId }: Props) {
  const [items] = useState<FeedItem[]>(PLACEHOLDER_ITEMS);

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-neutral-300">Activity</h2>

      {items.length === 0 ? (
        <div className="text-xs text-neutral-500 py-4 text-center">
          No recent activity.
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-neutral-900/60"
            >
              <span className={`text-xs mt-0.5 ${TYPE_TONE[item.type]}`}>
                {TYPE_ICON[item.type]}
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-neutral-200">{item.title}</div>
                <div className="text-[10px] text-neutral-500">{item.detail}</div>
              </div>
              <span className="text-[10px] text-neutral-600 shrink-0">
                {relativeTime(item.ts)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
