"use client";

import { useCallback, useEffect, useState } from "react";

type Contact = {
  id: string;
  displayName: string;
  email?: string;
  phone?: string;
};

type Invite = {
  id: string;
  contactId: string;
  status: "pending" | "accepted" | "declined" | "expired";
};

type Props = {
  planId: string | null;
  userId: string;
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-500",
  accepted: "bg-emerald-500",
  declined: "bg-rose-500",
  expired: "bg-neutral-500",
};

export default function InviteFlow({ planId, userId }: Props) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [invites, setInvites] = useState<Invite[]>([]);
  const [sending, setSending] = useState(false);

  const fetchContacts = useCallback(async () => {
    try {
      const res = await fetch(`/api/friends?userId=${userId}`);
      const data = await res.json();
      if (data.ok) setContacts(data.contacts ?? []);
    } catch {
      // ignore
    }
  }, [userId]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  function toggleContact(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function sendInvites() {
    if (!planId || selected.size === 0) return;
    setSending(true);
    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "create",
          userId,
          planId,
          contactIds: Array.from(selected),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setInvites(data.invites ?? []);
        setSelected(new Set());
      }
    } catch {
      // ignore
    } finally {
      setSending(false);
    }
  }

  if (!planId) {
    return (
      <div className="text-xs text-neutral-500 py-4 text-center">
        Generate a plan first to send invites.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-neutral-300">Invite friends</h3>

      {contacts.length === 0 ? (
        <div className="text-xs text-neutral-500 py-2">
          No contacts. Add friends first.
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {contacts.map((c) => {
            const invite = invites.find((i) => i.contactId === c.id);
            return (
              <li
                key={c.id}
                className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-2.5 flex items-center gap-3"
              >
                {!invite && (
                  <input
                    type="checkbox"
                    checked={selected.has(c.id)}
                    onChange={() => toggleContact(c.id)}
                    className="accent-indigo-500"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-neutral-100 truncate">
                    {c.displayName}
                  </div>
                </div>
                {invite && (
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`size-2 rounded-full ${STATUS_STYLE[invite.status] ?? "bg-neutral-500"}`}
                    />
                    <span className="text-[10px] text-neutral-400">
                      {invite.status}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {contacts.length > 0 && invites.length === 0 && (
        <button
          onClick={sendInvites}
          disabled={selected.size === 0 || sending}
          className="text-sm font-medium px-3 py-1.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {sending ? "Sending…" : `Send invites (${selected.size})`}
        </button>
      )}
    </div>
  );
}
