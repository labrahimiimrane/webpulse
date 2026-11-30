"use client";

import { Plus } from "lucide-react";
import { createProject } from "@/app/projects/actions";
import { PROJECT_NAME_MAX } from "@/lib/workspace/project-view";
import { TextActionForm } from "./TextActionForm";

export function CreateProjectForm() {
  return (
    <TextActionForm
      action={createProject}
      id="project-name"
      name="name"
      label="New project name"
      placeholder="For example, Acme client"
      // A little over the limit so a too-long name reaches the server and gets a clear message.
      maxLength={PROJECT_NAME_MAX + 20}
      submitLabel={
        <>
          <Plus aria-hidden="true" />
          Create project
        </>
      }
      pendingLabel="Creating"
    />
  );
}
