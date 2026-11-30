"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";
import { deleteProject, renameProject } from "@/app/projects/actions";
import { Button } from "@/components/ui/button";
import { PROJECT_NAME_MAX, PROJECT_SITE_LIMIT } from "@/lib/workspace/project-view";
import { TextActionForm } from "./TextActionForm";

/** One project on /projects: open, rename inline, delete (after confirming). */
export function ProjectRow({ id, name, siteCount }: { id: string; name: string; siteCount: number }) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteFailed, setDeleteFailed] = useState(false);
  const stopRenaming = useCallback(() => setRenaming(false), []);

  function onDelete() {
    if (!window.confirm(`Delete the project "${name}"? Its website list is removed; your saved analyses and monitors stay.`)) return;
    setDeleteFailed(false);
    startDelete(async () => {
      const result = await deleteProject(id).catch(() => ({ ok: false }));
      if (!result.ok) setDeleteFailed(true);
    });
  }

  return (
    <li className="rounded-lg border p-4">
      {renaming ? (
        <TextActionForm
          action={renameProject.bind(null, id)}
          id={`rename-${id}`}
          name="name"
          label={`New name for ${name}`}
          defaultValue={name}
          maxLength={PROJECT_NAME_MAX + 20}
          submitLabel="Save"
          pendingLabel="Saving"
          onDone={stopRenaming}
          extra={
            <Button type="button" variant="ghost" onClick={stopRenaming}>
              Cancel
            </Button>
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/projects/${id}`} className="font-medium break-words text-foreground underline-offset-4 hover:underline">
              {name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {siteCount} of {PROJECT_SITE_LIMIT} websites
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href={`/projects/${id}`}>
                Open
                <ArrowRight aria-hidden="true" />
                <span className="sr-only"> {name}</span>
              </Link>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setRenaming(true)}>
              <Pencil aria-hidden="true" />
              Rename
              <span className="sr-only"> {name}</span>
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={deleting} onClick={onDelete}>
              <Trash2 aria-hidden="true" />
              {deleting ? "Deleting" : "Delete"}
              <span className="sr-only"> {name}</span>
            </Button>
          </div>
        </div>
      )}
      {deleteFailed && (
        <p role="alert" className="mt-2 text-xs text-poor">
          Couldn&apos;t delete it. Try again.
        </p>
      )}
    </li>
  );
}
