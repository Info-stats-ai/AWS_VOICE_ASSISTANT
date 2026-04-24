"use client";

import { useCallback, useEffect, useState } from "react";

type Contact = {
  id: string;
  userId: string;
  displayName: string;
  email?: string;
  phone?: string;
  createdAt: string;
};

type Props = {
  userId: string;
};

export default function FriendsList({ userId }: Props) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Add form state
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const fetchContacts = useCallback(async () => {
    try {
      const res = await fetch(`/api/friends?userId=${userId}`);
      const data = await res.json();
      if (data.ok) setContacts(data.contacts ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    if (!displayName.trim()) {
      setAddError("Name is required");
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setAddError("Email or phone is required");
      return;
    }
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId,
          displayName: displayName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setDisplayName("");
        setEmail("");
        setPhone("");
        fetchContacts();
      } else {
        setAddError(data.error ?? "Failed to add contact");
      }
    } catch {
      setAddError("Network error");
    }
  }

  async function handleRemove(contactId: string) {
    try {
      await fetch("/api/friends", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId,
          _method: "DELETE",
          contactId,
        }),
      });
      setConfirmRemoveId(null);
      fetchContacts();
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-300">Friends</h2>
        <span className="text-[10px] text-neutral-500">
          {contacts.length} contact{contacts.length !== 1 ? "s" : ""}
        </span>
      </div>

      {loading ? (
        <div className="text-xs text-neutral-500 py-4 text-center">Loading…</div>
      ) : contacts.length === 0 ? (
        <div className="text-xs text-neutral-500 py-4 text-center">
          No contacts yet. Add a friend below.
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {contacts.map((c) => (
            <li
              key={c.id}
              className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-neutral-100 truncate">
                  {c.displayName}
                </div>
                <div className="text-[10px] text-neutral-500 truncate">
                  {c.email ?? c.phone ?? ""}
                </div>
              </div>
              {confirmRemoveId === c.id ? (
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="text-neutral-400">Remove?</span>
                  <button
                    onClick={() => handleRemove(c.id)}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => setConfirmRemoveId(null)}
                    className="text-neutral-500 hover:text-neutral-300"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmRemoveId(c.id)}
                  className="text-[10px] text-neutral-500 hover:text-rose-400 transition-colors"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Add contact form */}
      <form onSubmit={handleAdd} className="flex flex-col gap-2 pt-2 border-t border-neutral-800">
        <div className="text-[10px] uppercase tracking-wider text-neutral-500">
          Add contact
        </div>
        <input
          type="text"
          placeholder="Name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-sm text-neutral-100 placeholder:text-neutral-600 outline-none focus:border-neutral-700"
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-sm text-neutral-100 placeholder:text-neutral-600 outline-none focus:border-neutral-700"
        />
        <input
          type="tel"
          placeholder="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-sm text-neutral-100 placeholder:text-neutral-600 outline-none focus:border-neutral-700"
        />
        {addError && (
          <div className="text-[10px] text-rose-400">{addError}</div>
        )}
        <button
          type="submit"
          className="text-sm font-medium px-3 py-1.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 hover:bg-indigo-500/25 transition-colors"
        >
          Add
        </button>
      </form>
    </div>
  );
}
