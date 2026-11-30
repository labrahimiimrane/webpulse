"use client";

import { Plus } from "lucide-react";
import { addProjectSite } from "@/app/projects/actions";
import { TextActionForm } from "./TextActionForm";

export function AddSiteForm({ projectId }: { projectId: string }) {
  return (
    <TextActionForm
      action={addProjectSite.bind(null, projectId)}
      id="project-site-url"
      name="url"
      label="Add a website"
      inputMode="url"
      placeholder="https://client-website.com"
      submitLabel={
        <>
          <Plus aria-hidden="true" />
          Add website
        </>
      }
      pendingLabel="Adding"
    />
  );
}
