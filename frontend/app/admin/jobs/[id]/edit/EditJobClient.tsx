"use client";

import JobForm from "../../components/JobForm";
import { DocsError } from "../../components/JobUi";
import { useJob } from "../../hooks/useJobs";

export default function EditJobClient({ id }: { id: number }) {
  const { data: job, isLoading, error } = useJob(id);

  if (isLoading) {
    return (
      <p
        role="status"
        className="py-12 text-center text-sm text-foreground-muted"
      >
        Loading job...
      </p>
    );
  }

  if (error || !job) {
    return <DocsError error={error} fallback="Could not load this job." />;
  }

  return <JobForm key={job.id} mode="edit" initialJob={job} />;
}
