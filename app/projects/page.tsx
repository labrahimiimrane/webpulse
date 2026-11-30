import { Suspense } from "react";
import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { FolderKanban } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { CreateProjectForm } from "@/components/projects/CreateProjectForm";
import { ProjectRow } from "@/components/projects/ProjectRow";
import { Card } from "@/components/ui/card";
import { PROJECT_LIMIT } from "@/lib/workspace/project-view";
import { listProjects, type ProjectSummary } from "@/lib/workspace/projects";

export const metadata: Metadata = { title: "Projects", robots: { index: false, follow: false } };

/** The signed-in user's projects. proxy.ts protects /projects; this is defense in depth. */
async function ProjectsList() {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();

  let projects: ProjectSummary[] | null;
  try {
    projects = await listProjects(userId);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Projects failed to load (code: ${code}).`);
    projects = null;
  }

  if (projects === null) {
    return (
      <p role="alert" className="text-sm text-poor">
        Your projects couldn&apos;t be loaded. Try again in a moment.
      </p>
    );
  }

  return (
    <div className="grid gap-6">
      {projects.length === 0 ? (
        <Card className="flex-row items-start gap-3 border border-dashed border-border bg-na-soft p-5 ring-0">
          <FolderKanban className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="font-medium">No projects yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Group the websites you look after, for example one project per client.
            </p>
          </div>
        </Card>
      ) : (
        <ul className="grid gap-3">
          {projects.map((project) => (
            <ProjectRow key={project.id} id={project.id} name={project.name} siteCount={project.siteCount} />
          ))}
        </ul>
      )}
      <Card className="gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          {projects.length} of {PROJECT_LIMIT} projects
        </p>
        <CreateProjectForm />
      </Card>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Container className="max-w-3xl py-8 sm:py-12">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Projects</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Organize the websites you care about and see their latest scores at a glance.
      </p>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading projects</p>}>
        <ProjectsList />
      </Suspense>
    </Container>
  );
}
