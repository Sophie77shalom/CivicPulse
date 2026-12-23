"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

export function TrackForm({ initialRef = "" }: { initialRef?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialRef);

  useEffect(() => {
    setValue(initialRef);
  }, [initialRef]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = value.trim();
    if (!clean) return;
    router.push(`/track?ref=${encodeURIComponent(clean)}`);
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
      <div className="min-w-0 flex-1">
        <label htmlFor="track-ref" className="sr-only">
          Ticket reference, for example CP-2201
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            id="track-ref"
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="CP-2201"
            className="input pl-9 font-semibold uppercase tracking-wide placeholder:normal-case placeholder:tracking-normal"
          />
        </div>
      </div>
      <button type="submit" className="btn btn-primary text-sm">
        <Search aria-hidden="true" className="h-4 w-4" />
        Find my ticket
      </button>
    </form>
  );
}
