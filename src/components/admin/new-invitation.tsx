"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { InviteForm } from "@/components/admin/invite-form";
import { Button } from "@/components/ui/button";
import type { SiteInfo } from "@/lib/site";

export function NewInvitation({ site }: { site: SiteInfo }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {!open && (
        <Button className="h-11 px-4 text-base" onClick={() => setOpen(true)}>
          <Plus /> New invitation
        </Button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="rounded-xl border bg-background p-4 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold">New invitation</h2>
              <InviteForm site={site} onDone={() => setOpen(false)} />
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
